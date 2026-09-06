/**
 * 꼼런치 앱 라우터 & 초기화
 */
const App = (() => {
  let currentPage = 'login';
  let schoolYear = new Date().getFullYear();
  let dataCache = {};

  async function init() {
    // 데이터 로드 테스트
    try {
      const settingsResult = await window.api.loadData('settings', schoolYear);
      if (settingsResult.success && settingsResult.data?.schoolYear) {
        schoolYear = settingsResult.data.schoolYear;
      }
    } catch (e) {
      console.log('Initial settings load skipped');
    }

    // 로딩 화면 페이드아웃
    setTimeout(() => {
      const loading = document.getElementById('loading-screen');
      if (loading) {
        loading.classList.add('fade-out');
        setTimeout(() => {
          if (!Auth.isLoggedIn()) {
            renderPage('login');
          }
        }, 400);
      }
    }, 800);
  }

  async function navigate(page) {
    currentPage = page;
    dataCache = {}; // 캐시 초기화
    await renderPage(page);
  }

  async function renderPage(page) {
    try {
      const app = document.getElementById('app');
      
      if (page === 'login') {
        app.innerHTML = LoginPage.render();
        return;
      }

      const user = Auth.getUser();
      let pageContent = '';

      switch (page) {
        case 'dashboard':
          pageContent = await DashboardPage.render();
          break;
        case 'calendar':
          pageContent = await CalendarPage.render();
          break;
        case 'teachers':
          pageContent = await TeachersPage.render();
          break;
        case 'assignments':
          pageContent = await AssignmentsPage.render();
          break;
        case 'settings':
          pageContent = await SettingsPage.render();
          break;
        case 'help':
          pageContent = HelpPage.render();
          break;
        default:
          pageContent = await DashboardPage.render();
      }

      const settings = await loadData('settings');
      const schoolName = settings?.schoolName || '';

      app.innerHTML = `
        <div class="app-layout">
          ${Header.render(page, user, schoolYear, schoolName)}
          <div class="app-body">
            ${Header.renderSidebar(page)}
            <div class="app-content">
              ${pageContent}
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      console.error('Error rendering page ' + page + ':', err);
      Toast.show('화면 로딩 중 오류가 발생했습니다: ' + err.message, 'error');
    }
  }

  function onLoginSuccess() {
    Toast.show('로그인 성공!', 'success');
    navigate('dashboard');
  }

  function logout() {
    Auth.logout();
    dataCache = {};
    navigate('login');
    Toast.show('로그아웃 되었습니다.', 'info');
  }

  async function loadData(type) {
    if (dataCache[type] !== undefined) {
      return dataCache[type];
    }
    const result = await window.api.loadData(type, schoolYear);
    if (result.success) {
      dataCache[type] = result.data;
      return result.data;
    }
    return null;
  }

  async function saveData(type, data) {
    dataCache[type] = data;
    return await window.api.saveData(type, schoolYear, data);
  }

  function getSchoolYear() {
    return schoolYear;
  }

  function setSchoolYear(year) {
    schoolYear = year;
    dataCache = {};
  }

  function getCurrentPage() {
    return currentPage;
  }

  // 앱 시작
  document.addEventListener('DOMContentLoaded', init);

  return {
    init, navigate, onLoginSuccess, logout,
    loadData, saveData, getSchoolYear, setSchoolYear,
    getCurrentPage
  };
})();
