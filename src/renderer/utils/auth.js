/**
 * 인증 유틸리티 모듈
 * 기본 계정: admin/admin, teacher/teacher
 */
const Auth = (() => {
  let currentUser = null;
  let accounts = null;

  async function loadAccounts() {
    try {
      if (window.api && typeof window.api.loadData === 'function') {
        const result = await window.api.loadData('accounts');
        if (result && result.success && Array.isArray(result.data) && result.data.length > 0) {
          accounts = result.data;
          return accounts;
        }
      }
    } catch (e) {
      console.warn('Failed to load accounts from disk, using defaults:', e);
    }
    // 기본 계정 fallback (admin/admin, teacher/teacher)
    accounts = [
      { id: 'admin', password: 'admin', role: 'admin', name: '관리자' },
      { id: 'teacher', password: 'teacher', role: 'admin', name: '담당교사' }
    ];
    return accounts;
  }

  async function login(id, password) {
    if (!accounts || !Array.isArray(accounts)) {
      await loadAccounts();
    }
    const user = accounts.find(a => a && a.id === id && a.password === password);
    if (user) {
      currentUser = { ...user };
      delete currentUser.password;
      return { success: true, user: currentUser };
    }
    return { success: false, error: '아이디 또는 비밀번호가 올바르지 않습니다.' };
  }

  function logout() {
    currentUser = null;
  }

  function getUser() {
    return currentUser;
  }

  function isLoggedIn() {
    return currentUser !== null;
  }

  function hasPermission(action) {
    if (!currentUser) return false;
    // admin과 teacher 모두 동일한 권한
    return currentUser.role === 'admin';
  }

  async function changePassword(userId, oldPassword, newPassword) {
    if (!accounts) await loadAccounts();
    const account = accounts.find(a => a.id === userId);
    if (!account) return { success: false, error: '계정을 찾을 수 없습니다.' };
    if (account.password !== oldPassword) return { success: false, error: '현재 비밀번호가 올바르지 않습니다.' };
    
    account.password = newPassword;
    const result = await window.api.saveData('accounts', null, accounts);
    return result;
  }

  return {
    login,
    logout,
    getUser,
    isLoggedIn,
    hasPermission,
    changePassword,
    loadAccounts
  };
})();
