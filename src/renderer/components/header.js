/**
 * 헤더 & 사이드바 네비게이션 컴포넌트
 */
const Header = (() => {
  function render(currentPage, user, schoolYear, schoolName) {
    return `
      <div class="app-header">
        <div class="header-left">
          <div class="header-logo" onclick="App.navigate('dashboard')">
            <span class="logo-icon">🍱</span>
            <span class="logo-text">꼼런치</span>
          </div>
          ${schoolName ? `<span class="tag tag-blue" style="font-size: var(--text-xs);">${schoolName}</span>` : ''}
          <span class="header-year-badge">${schoolYear || new Date().getFullYear()}학년도</span>
        </div>
        <div class="header-right">
          <div class="header-user">
            <div class="header-user-icon">${(user?.name || 'U')[0]}</div>
            <span>${user?.name || '사용자'}</span>
          </div>
          <button class="btn btn-outline btn-sm" onclick="App.logout()">로그아웃</button>
        </div>
      </div>
    `;
  }

  function renderSidebar(currentPage) {
    const navItems = [
      { id: 'dashboard', icon: '📊', label: '대시보드' },
      { id: 'calendar', icon: '📅', label: '캘린더' },
      { id: 'assignments', icon: '📋', label: '배정 관리' },
      { id: 'teachers', icon: '👩‍🏫', label: '교사 관리' },
      { id: 'settings', icon: '⚙️', label: '환경설정' },
      { id: 'help', icon: '❓', label: '도움말' }
    ];

    return `
      <div class="app-sidebar">
        <div class="nav-section">
          <div class="nav-section-title">메뉴</div>
          ${navItems.map(item => `
            <div class="nav-item ${currentPage === item.id ? 'active' : ''}" 
                 onclick="App.navigate('${item.id}')">
              <span class="nav-icon">${item.icon}</span>
              <span>${item.label}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  return { render, renderSidebar };
})();
