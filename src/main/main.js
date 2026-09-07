const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const { registerIpcHandlers } = require('./ipc-handlers');

// Chromium 내부 프로토콜/DevTools 콘솔 노이즈 로그 억제
app.commandLine.appendSwitch('log-level', '3');

// 포터블 무설치 실행 시 Windows AppData(Roaming)에 브라우저 엔진 캐시가 남지 않도록 임시 폴더(%TEMP%)로 재지정
try {
  const tempUserData = path.join(app.getPath('temp'), 'ggomlunch-session');
  app.setPath('userData', tempUserData);
} catch (e) {
  console.error('Failed to redirect userData path:', e);
}

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    backgroundColor: '#0a0e1a',
    titleBarStyle: 'default',
    icon: path.join(__dirname, '../../assets/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // F12로 개발자 도구 열기/닫기
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' && input.type === 'keyDown') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createMenu(dataManager) {
  const template = [
    {
      label: '파일',
      submenu: [
        {
          label: '데이터 백업',
          click: () => {
            mainWindow.webContents.send('menu-action', 'backup');
          }
        },
        {
          label: '데이터 폴더 열기',
          click: () => {
            if (dataManager) {
              shell.openPath(dataManager.getBasePath());
            }
          }
        },
        { type: 'separator' },
        {
          label: '종료',
          accelerator: 'Alt+F4',
          click: () => app.quit()
        }
      ]
    },
    {
      label: '보기',
      submenu: [
        { role: 'reload', label: '새로고침' },
        { role: 'toggleDevTools', label: '개발자 도구' },
        { type: 'separator' },
        { role: 'zoomIn', label: '확대' },
        { role: 'zoomOut', label: '축소' },
        { role: 'resetZoom', label: '원래 크기' }
      ]
    },
    {
      label: '도움말',
      submenu: [
        {
          label: '꼼런치 정보',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '꼼런치 정보',
              message: '꼼런치 v1.0.0',
              detail: '학교 급식시간 질서지도교사 배정 프로그램\n© 2026 ggomcode'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(() => {
  const dataManager = registerIpcHandlers();
  createMenu(dataManager);
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
