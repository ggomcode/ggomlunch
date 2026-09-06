/**
 * Modal 다이얼로그 컴포넌트
 */
const Modal = (() => {
  let currentResolve = null;

  function show({ title, content, footer, wide, onClose }) {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('hidden');
    
    overlay.innerHTML = `
      <div class="modal${wide ? ' modal-wide' : ''}" style="${wide ? 'max-width: 900px;' : ''}">
        <div class="modal-header">
          <h2 class="modal-title">${title}</h2>
          <button class="modal-close" id="modal-close-btn">×</button>
        </div>
        <div class="modal-body">
          ${typeof content === 'string' ? content : ''}
        </div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div>
    `;

    if (typeof content !== 'string' && content instanceof HTMLElement) {
      overlay.querySelector('.modal-body').innerHTML = '';
      overlay.querySelector('.modal-body').appendChild(content);
    }

    const closeBtn = document.getElementById('modal-close-btn');
    closeBtn.addEventListener('click', () => {
      hide();
      if (onClose) onClose();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        hide();
        if (onClose) onClose();
      }
    });
  }

  function hide() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
    if (currentResolve) {
      currentResolve(null);
      currentResolve = null;
    }
  }

  function confirm(title, message) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('modal-overlay');
      overlay.classList.remove('hidden');
      
      overlay.innerHTML = `
        <div class="modal" style="max-width: 440px;">
          <div class="modal-header">
            <h2 class="modal-title">${title}</h2>
            <button class="modal-close" id="modal-close-btn">×</button>
          </div>
          <div class="modal-body">
            <p style="color: var(--text-secondary); font-size: var(--text-sm);">${message}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" id="modal-cancel-btn">취소</button>
            <button class="btn btn-primary" id="modal-confirm-btn">확인</button>
          </div>
        </div>
      `;

      document.getElementById('modal-close-btn').addEventListener('click', () => {
        hide();
        resolve(false);
      });
      document.getElementById('modal-cancel-btn').addEventListener('click', () => {
        hide();
        resolve(false);
      });
      document.getElementById('modal-confirm-btn').addEventListener('click', () => {
        hide();
        resolve(true);
      });
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          hide();
          resolve(false);
        }
      });
    });
  }

  return { show, hide, confirm };
})();
