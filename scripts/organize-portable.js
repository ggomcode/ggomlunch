const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const winUnpackedDir = path.join(distDir, 'win-unpacked');
const subDirName = 'app'; // Industry standard for portable apps (e.g., PortableApps, Discord)
const appSubDir = path.join(winUnpackedDir, subDirName);
const iconPath = path.join(rootDir, 'assets', 'icon.ico');
const launcherCsPath = path.join(__dirname, 'launcher.cs');
const launcherBinTemp = path.join(__dirname, 'launcher.exe');

// 1. Check if win-unpacked exists
if (!fs.existsSync(winUnpackedDir)) {
  console.error(`[organize-portable] Error: Directory not found: ${winUnpackedDir}`);
  process.exit(1);
}

// 2. Compile launcher using Windows built-in csc.exe
console.log('[organize-portable] Compiling launcher executable with icon...');
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';

try {
  execSync(
    `"${cscPath}" /nologo /target:winexe /win32icon:"${iconPath}" /r:System.Windows.Forms.dll /out:"${launcherBinTemp}" "${launcherCsPath}"`,
    { stdio: 'inherit' }
  );
} catch (err) {
  console.error('[organize-portable] Failed to compile launcher:', err);
  process.exit(1);
}

// 3. Create subDir if not exists
if (!fs.existsSync(appSubDir)) {
  fs.mkdirSync(appSubDir, { recursive: true });
}

// 4. Move all files in winUnpackedDir (except subDir and temp launcher) into appSubDir
const items = fs.readdirSync(winUnpackedDir);
console.log(`[organize-portable] Moving dependency files into '${subDirName}' folder...`);

for (const item of items) {
  if (item === subDirName) continue;
  const src = path.join(winUnpackedDir, item);
  const dest = path.join(appSubDir, item);

  // If destination already exists, remove it first
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
  }

  fs.renameSync(src, dest);
  console.log(`  Moved: ${item} -> ${subDirName}/${item}`);
}

// 5. Copy launcher executable to win-unpacked/꼼런치.exe
const finalLauncherPath = path.join(winUnpackedDir, '꼼런치.exe');
fs.copyFileSync(launcherBinTemp, finalLauncherPath);
console.log(`[organize-portable] Created root launcher: ${finalLauncherPath}`);

// 6. Ensure data directory exists in portable root
const finalDataDir = path.join(winUnpackedDir, 'data');
if (!fs.existsSync(finalDataDir)) {
  fs.mkdirSync(finalDataDir, { recursive: true });
  console.log(`[organize-portable] Created data directory: ${finalDataDir}`);
}

// 7. Clean up temp launcher
if (fs.existsSync(launcherBinTemp)) {
  fs.unlinkSync(launcherBinTemp);
}

console.log('\n[organize-portable] Successfully organized portable directory!');
console.log(`Main Folder: ${winUnpackedDir}`);
console.log(`  ├── 꼼런치.exe (메인 실행 파일)`);
console.log(`  ├── data/ (데이터 및 환경설정 저장 폴더)`);
console.log(`  └── ${subDirName}/ (내부 종속성 및 바이너리 폴더)`);
