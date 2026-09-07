const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');

// ─── AES-256-CBC 암호화 (SHA256 수준 보안) ──────────
const ENCRYPTION_KEY_SOURCE = 'ggomlunch-secure-key-2026';
const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

function deriveKey(source) {
  return crypto.createHash('sha256').update(source).digest();
}

function encrypt(text) {
  if (!text || typeof text !== 'string') return text;
  const key = deriveKey(ENCRYPTION_KEY_SOURCE);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(encryptedText) {
  if (!encryptedText || typeof encryptedText !== 'string' || !encryptedText.includes(':')) return encryptedText;
  try {
    const key = deriveKey(ENCRYPTION_KEY_SOURCE);
    const parts = encryptedText.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (e) {
    // 암호화되지 않은 기존 데이터 호환
    return encryptedText;
  }
}

// 개인정보 필드 암호화/복호화
const PERSONAL_FIELDS = ['name', 'birthDate'];

function encryptTeacher(teacher) {
  const encrypted = { ...teacher };
  for (const field of PERSONAL_FIELDS) {
    if (encrypted[field]) {
      encrypted[`_enc_${field}`] = encrypt(encrypted[field]);
      encrypted[field] = undefined; // 평문 제거
    }
  }
  return encrypted;
}

function decryptTeacher(teacher) {
  const decrypted = { ...teacher };
  for (const field of PERSONAL_FIELDS) {
    const encField = `_enc_${field}`;
    if (decrypted[encField]) {
      decrypted[field] = decrypt(decrypted[encField]);
      delete decrypted[encField];
    }
  }
  return decrypted;
}

function encryptTeachers(teachers) {
  return (teachers || []).map(t => encryptTeacher(t));
}

function decryptTeachers(teachers) {
  return (teachers || []).map(t => decryptTeacher(t));
}

// ─── DataManager 클래스 ──────────────────────────────
class DataManager {
  constructor() {
    this.baseDir = this._resolveStorageDir();
    this._ensureDir(this.baseDir);
    this._migrateFromAppDataIfNeeded();
    this._initDefaultAccounts();
  }

  _resolveStorageDir() {
    // 1. GGOMLUNCH_PORTABLE_DIR 환경변수 (런처에서 지정한 루트 폴더)
    if (process.env.GGOMLUNCH_PORTABLE_DIR) {
      return path.join(process.env.GGOMLUNCH_PORTABLE_DIR, 'data');
    }

    // 2. electron-builder 포터블 환경변수 (PORTABLE_EXECUTABLE_DIR)
    if (process.env.PORTABLE_EXECUTABLE_DIR) {
      return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'data');
    }

    // 3. 패키징된 실행 환경 (win-unpacked 등 무설치/포터블 실행)
    if (app.isPackaged) {
      const exeDir = path.dirname(app.getPath('exe'));

      // 'app', 'core', 'tools' 하위 폴더에 바이너리가 있는 경우 상위 루트 폴더 기준 data 폴더
      const parentName = path.basename(exeDir).toLowerCase();
      if (['app', 'core', 'tools'].includes(parentName)) {
        return path.join(path.dirname(exeDir), 'data');
      }

      // Program Files에 설치된 경우가 아니라면(바탕화면, USB, 임의 폴더 등) 실행 파일 폴더 하위 data 폴더
      const isProgramFiles = /^[a-zA-Z]:\\(Program Files|Program Files \(x86\))/i.test(exeDir);
      if (!isProgramFiles) {
        return path.join(exeDir, 'data');
      }

      // Program Files 설치본의 경우 일반 사용자 쓰기 권한을 위해 AppData 사용
      return path.join(app.getPath('appData'), 'ggomlunch', 'ggomlunch-data');
    }

    // 4. 개발 환경 (npm start, electron .)
    return path.join(app.getAppPath(), 'data');
  }

  _migrateFromAppDataIfNeeded() {
    try {
      const legacyDir = path.join(app.getPath('appData'), 'ggomlunch', 'ggomlunch-data');
      if (path.resolve(this.baseDir) === path.resolve(legacyDir)) return;
      if (!fs.existsSync(legacyDir)) return;

      // 현재 data 폴더에 파일/폴더가 전혀 없는 경우에만 기존 AppData 데이터 자동 복사 마이그레이션
      const currentItems = fs.existsSync(this.baseDir) ? fs.readdirSync(this.baseDir) : [];
      if (currentItems.length > 0) return;

      this._copyDirRecursive(legacyDir, this.baseDir);
      console.log(`[DataManager] 기존 AppData 데이터를 현재 포터블 폴더로 복사했습니다: ${this.baseDir}`);
    } catch (err) {
      console.error('[DataManager] AppData 데이터 마이그레이션 중 오류:', err);
    }
  }

  _copyDirRecursive(src, dest) {
    this._ensureDir(dest);
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        this._copyDirRecursive(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }

  _ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  _getYearDir(year) {
    const yearDir = path.join(this.baseDir, String(year));
    this._ensureDir(yearDir);
    return yearDir;
  }

  _getFilePath(type, year) {
    const yearDir = this._getYearDir(year);
    return path.join(yearDir, `${type}.json`);
  }

  _initDefaultAccounts() {
    const accountsPath = path.join(this.baseDir, 'accounts.json');
    if (!fs.existsSync(accountsPath)) {
      const defaultAccounts = [
        { id: 'admin', password: 'admin', role: 'admin', name: '관리자' },
        { id: 'teacher', password: 'teacher', role: 'admin', name: '담당교사' }
      ];
      fs.writeFileSync(accountsPath, JSON.stringify(defaultAccounts, null, 2), 'utf8');
    }
  }

  // ─── CRUD ──────────────────────────────────────────
  load(type, year) {
    if (type === 'accounts') {
      const accountsPath = path.join(this.baseDir, 'accounts.json');
      if (fs.existsSync(accountsPath)) {
        return JSON.parse(fs.readFileSync(accountsPath, 'utf8'));
      }
      return [];
    }

    const filePath = this._getFilePath(type, year);
    if (fs.existsSync(filePath)) {
      let data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      // 교사 데이터 복호화
      if (type === 'teachers') {
        data = decryptTeachers(data);
      }
      if (type === 'excludedTeachers') {
        data = decryptTeachers(data);
      }
      return data;
    }

    return this._getDefault(type);
  }

  save(type, year, data) {
    if (type === 'accounts') {
      const accountsPath = path.join(this.baseDir, 'accounts.json');
      this._backup(accountsPath);
      fs.writeFileSync(accountsPath, JSON.stringify(data, null, 2), 'utf8');
      return true;
    }

    const filePath = this._getFilePath(type, year);
    this._backup(filePath);

    let dataToSave = data;
    // 교사 데이터 암호화
    if (type === 'teachers') {
      dataToSave = encryptTeachers(data);
    }
    if (type === 'excludedTeachers') {
      dataToSave = encryptTeachers(data);
    }

    fs.writeFileSync(filePath, JSON.stringify(dataToSave, null, 2), 'utf8');
    return true;
  }

  _backup(filePath) {
    if (fs.existsSync(filePath)) {
      const backupPath = filePath + '.bak';
      fs.copyFileSync(filePath, backupPath);
    }
  }

  listYears() {
    if (!fs.existsSync(this.baseDir)) return [];
    return fs.readdirSync(this.baseDir)
      .filter(name => /^\d{4}$/.test(name))
      .sort((a, b) => Number(b) - Number(a));
  }

  // ─── 데이터 내보내기/가져오기 ─────────────────────
  exportData(year) {
    const yearDir = this._getYearDir(year);
    const exportData = { 
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      schoolYear: year,
      data: {} 
    };

    const types = ['settings', 'teachers', 'assignments', 'excludedDates', 'excludedTeachers'];
    for (const type of types) {
      const filePath = path.join(yearDir, `${type}.json`);
      if (fs.existsSync(filePath)) {
        // 암호화된 상태 그대로 내보내기 (보안 유지)
        exportData.data[type] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      }
    }

    return JSON.stringify(exportData, null, 2);
  }

  importData(jsonString, targetYear) {
    try {
      const importData = JSON.parse(jsonString);
      if (!importData.data) {
        throw new Error('유효하지 않은 데이터 파일입니다.');
      }

      const yearDir = this._getYearDir(targetYear);
      
      for (const [type, data] of Object.entries(importData.data)) {
        const filePath = path.join(yearDir, `${type}.json`);
        this._backup(filePath);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
      }

      return { success: true, year: importData.schoolYear };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  _getDefault(type) {
    const defaults = {
      settings: {
        schoolYear: new Date().getFullYear(),
        schoolName: '',
        semester1: { startDate: '', endDate: '' },
        semester2: { startDate: '', endDate: '' },
        locations: []
      },
      teachers: [],
      assignments: { semester1: {}, semester2: {} },
      excludedDates: [],
      excludedTeachers: []
    };
    return defaults[type] || null;
  }

  getBasePath() {
    return this.baseDir;
  }
}

module.exports = DataManager;
