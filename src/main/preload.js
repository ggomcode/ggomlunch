const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // ─── 데이터 관리 ─────────────────────────────
  loadData: (type, year) => ipcRenderer.invoke('load-data', type, year),
  saveData: (type, year, data) => ipcRenderer.invoke('save-data', type, year, data),
  listYears: () => ipcRenderer.invoke('list-years'),
  
  // ─── 파일 관리 ─────────────────────────────
  importXlsx: () => ipcRenderer.invoke('import-xlsx'),
  exportXlsx: (data, defaultName) => ipcRenderer.invoke('export-xlsx', data, defaultName),
  
  // ─── 데이터 내보내기/가져오기 ──────────────
  exportData: (year) => ipcRenderer.invoke('export-data', year),
  importData: (targetYear) => ipcRenderer.invoke('import-data', targetYear),
  
  // ─── 인쇄 ─────────────────────────────────
  print: (options) => ipcRenderer.invoke('print', options),
  
  // ─── 메뉴 이벤트 ──────────────────────────
  onMenuAction: (callback) => {
    ipcRenderer.on('menu-action', (event, action) => callback(action));
  },
  
  // ─── 다이얼로그 ────────────────────────────
  showMessage: (options) => ipcRenderer.invoke('show-message', options),
  showConfirm: (options) => ipcRenderer.invoke('show-confirm', options),
  
  // ─── 앱 정보 ──────────────────────────────
  getAppPath: () => ipcRenderer.invoke('get-app-path'),
  openDataDir: () => ipcRenderer.invoke('open-data-dir'),
  getVersion: () => ipcRenderer.invoke('get-version')
});
