/**
 * 로그인 페이지
 */
const LoginPage = (() => {
  function render() {
    return `
      <div class="login-page">
        <div class="login-card">
          <div class="login-header">
            <span class="logo-icon">🍱</span>
            <h1>꼼런치</h1>
            <p>질서지도교사 배정 프로그램</p>
          </div>
          <form class="login-form" id="login-form" onsubmit="event.preventDefault(); LoginPage.handleLogin(event); return false;">
            <div class="login-error" id="login-error">
              아이디 또는 비밀번호가 올바르지 않습니다.
            </div>
            <div class="form-group">
              <label class="form-label" for="login-id">아이디</label>
              <input type="text" class="form-input" id="login-id" 
                     placeholder="아이디를 입력하세요" autocomplete="off" autofocus>
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">비밀번호</label>
              <input type="password" class="form-input" id="login-password" 
                     placeholder="비밀번호를 입력하세요">
            </div>
            <button type="submit" class="btn btn-primary btn-lg" style="margin-top: var(--space-4); width: 100%;">
              로그인
            </button>
          </form>
          <p style="text-align: center; margin-top: var(--space-6); font-size: var(--text-xs); color: var(--text-tertiary);">
            © 2026 ggomcode | 꼼런치 v1.0.0
          </p>
        </div>
      </div>
    `;
  }

  async function handleLogin(event) {
    if (event && event.preventDefault) {
      event.preventDefault();
    }
    const idInput = document.getElementById('login-id');
    const pwInput = document.getElementById('login-password');
    const id = idInput ? idInput.value.trim() : '';
    const password = pwInput ? pwInput.value : '';

    if (!id || !password) {
      showError('아이디와 비밀번호를 입력해주세요.');
      return false;
    }

    try {
      const result = await Auth.login(id, password);
      if (result && result.success) {
        App.onLoginSuccess();
      } else {
        showError(result?.error || '아이디 또는 비밀번호가 올바르지 않습니다.');
      }
    } catch (err) {
      console.error('Login error:', err);
      showError('로그인 처리 중 오류가 발생했습니다.');
    }
    return false;
  }

  function showError(message) {
    const errorEl = document.getElementById('login-error');
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.classList.add('show');
    setTimeout(() => errorEl.classList.remove('show'), 3000);
  }

  return { render, handleLogin };
})();
