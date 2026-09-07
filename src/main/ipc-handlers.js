const { ipcMain, dialog, BrowserWindow, app } = require('electron');
const path = require('path');
const XLSX = require('xlsx');
const DataManager = require('./data-manager');

let dataManager;

function registerIpcHandlers() {
  dataManager = new DataManager();

  // ─── 데이터 로드 ──────────────────────────────
  ipcMain.handle('load-data', async (event, type, year) => {
    try {
      return { success: true, data: dataManager.load(type, year) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── 데이터 저장 ──────────────────────────────
  ipcMain.handle('save-data', async (event, type, year, data) => {
    try {
      dataManager.save(type, year, data);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── 학년도 목록 ──────────────────────────────
  ipcMain.handle('list-years', async () => {
    try {
      return { success: true, data: dataManager.listYears() };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── xlsx 가져오기 ─────────────────────────────
  ipcMain.handle('import-xlsx', async () => {
    try {
      const win = BrowserWindow.getFocusedWindow();
      const result = await dialog.showOpenDialog(win, {
        title: '교사 명단 엑셀 파일 선택',
        filters: [
          { name: 'Excel Files', extensions: ['xlsx', 'xls'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, canceled: true };
      }

      const filePath = result.filePaths[0];
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      return { success: true, data: jsonData, fileName: path.basename(filePath) };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── xlsx 내보내기 ─────────────────────────────
  ipcMain.handle('export-xlsx', async (event, data, defaultName) => {
    try {
      const win = BrowserWindow.getFocusedWindow();
      const result = await dialog.showSaveDialog(win, {
        title: '엑셀 파일 저장',
        defaultPath: defaultName || 'export.xlsx',
        filters: [
          { name: 'Excel Files', extensions: ['xlsx'] }
        ]
      });

      if (result.canceled) {
        return { success: false, canceled: true };
      }

      const workbook = XLSX.utils.book_new();

      if (Array.isArray(data) && data.length > 0 && data[0].name && data[0].data) {
        // 다중 시트 지원
        data.forEach(sheet => {
          const worksheet = XLSX.utils.aoa_to_sheet(sheet.data);
          const safeName = String(sheet.name || 'Sheet').replace(/[:\\/?*\[\]]/g, '').substring(0, 31);
          XLSX.utils.book_append_sheet(workbook, worksheet, safeName);
        });
      } else {
        // 단일 2D 배열 지원
        const worksheet = XLSX.utils.aoa_to_sheet(data);
        XLSX.utils.book_append_sheet(workbook, worksheet, '배정표');
      }

      XLSX.writeFile(workbook, result.filePath);
      return { success: true, filePath: result.filePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── 인쇄 ─────────────────────────────────────
  ipcMain.handle('print', async (event, options = {}) => {
    const win = BrowserWindow.getFocusedWindow();
    try {
      if (win && !win.isDestroyed()) {
        win.setBackgroundColor('#ffffff');
      }
      await win.webContents.print({
        silent: false,
        printBackground: true,
        landscape: false, // ★ 모든 인쇄는 A4 세로(Portrait) 인쇄 강제
        margins: { marginType: 'printableArea' },
        ...options
      });
      setTimeout(() => {
        if (win && !win.isDestroyed()) {
          win.setBackgroundColor('#0a0e1a');
        }
      }, 1500);
      return { success: true };
    } catch (error) {
      if (win && !win.isDestroyed()) {
        win.setBackgroundColor('#0a0e1a');
      }
      return { success: false, error: error.message };
    }
  });

  // ─── 데이터 내보내기/가져오기 ───────────────────
  ipcMain.handle('export-data', async (event, year) => {
    try {
      const win = BrowserWindow.getFocusedWindow();
      const result = await dialog.showSaveDialog(win, {
        title: '데이터 내보내기',
        defaultPath: `ggomlunch_${year}.ggomlunch`,
        filters: [
          { name: '꼼런치 데이터', extensions: ['ggomlunch'] },
          { name: 'JSON Files', extensions: ['json'] }
        ]
      });

      if (result.canceled) return { success: false, canceled: true };

      const exportJson = dataManager.exportData(year);
      const fs = require('fs');
      fs.writeFileSync(result.filePath, exportJson, 'utf8');
      return { success: true, filePath: result.filePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('import-data', async (event, targetYear) => {
    try {
      const win = BrowserWindow.getFocusedWindow();
      const result = await dialog.showOpenDialog(win, {
        title: '데이터 가져오기',
        filters: [
          { name: '꼼런치 데이터', extensions: ['ggomlunch', 'json'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, canceled: true };
      }

      const fs = require('fs');
      const jsonString = fs.readFileSync(result.filePaths[0], 'utf8');
      const importResult = dataManager.importData(jsonString, targetYear);
      return importResult;
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // ─── 메시지 다이얼로그 ─────────────────────────
  ipcMain.handle('show-message', async (event, options) => {
    const win = BrowserWindow.getFocusedWindow();
    return dialog.showMessageBox(win, options);
  });

  ipcMain.handle('show-confirm', async (event, options) => {
    const win = BrowserWindow.getFocusedWindow();
    const result = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['확인', '취소'],
      defaultId: 0,
      cancelId: 1,
      ...options
    });
    return result.response === 0;
  });

  // ─── 앱 정보 ──────────────────────────────────
  ipcMain.handle('get-app-path', async () => {
    return dataManager.getBasePath();
  });

  ipcMain.handle('open-data-dir', async () => {
    const { shell } = require('electron');
    return shell.openPath(dataManager.getBasePath());
  });

  ipcMain.handle('get-version', async () => {
    return app.getVersion();
  });

  return dataManager;
}

module.exports = { registerIpcHandlers };
