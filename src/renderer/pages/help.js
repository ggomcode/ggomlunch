/**
 * 도움말 페이지
 */
const HelpPage = (() => {
  function render() {
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">도움말</h1>
          <p class="page-description">꼼런치 사용 안내</p>
        </div>
      </div>

      <div class="help-notice">
        <p>
          <span class="notice-icon">📢</span>
          <strong>안내문:</strong> 개인 사정(출장, 연가 등)으로 지도일정 변경 시 
          개인적으로 1:1 변경 후, 변경사항을 담당교사에게 안내 부탁드립니다.
        </p>
      </div>

      <div class="help-card">
        <h3>🚀 시작하기</h3>
        <ul>
          <li><strong>환경설정</strong>에서 학년도, 학기 기간, 감독 장소를 먼저 설정합니다.</li>
          <li><strong>교사 관리</strong>에서 엑셀 파일을 가져오거나 직접 교사를 등록합니다.</li>
          <li><strong>배정 관리</strong>에서 "자동 배정 실행" 버튼을 클릭합니다.</li>
          <li><strong>캘린더</strong>에서 배정 결과를 확인하고 인쇄할 수 있습니다.</li>
        </ul>
      </div>

      <div class="help-card">
        <h3>📥 엑셀 파일 형식</h3>
        <p>교사 명단 엑셀 파일은 다음 컬럼 구조를 따릅니다:</p>
        <ul>
          <li><strong>A열 (순번)</strong>: 순번 또는 재직상태</li>
          <li><strong>B열 (성명)</strong>: 교사 이름</li>
          <li><strong>C열 (생년월일)</strong>: YYYY.MM.DD 형식</li>
          <li><strong>D열 (1학기재직)</strong>: 재직 여부 (재직/휴직)</li>
          <li><strong>E열 (2학기재직)</strong>: 재직 여부</li>
          <li><strong>F열 (희망요일)</strong>: 월, 화, 수, 목, 금 중 택1</li>
          <li><strong>G~K열 (요일별 불가)</strong>: 빈 칸이 아니면 해당 요일 불가</li>
          <li><strong>L열 (중식지도비희망)</strong>: 빈 칸이 아니면 배정 제외</li>
        </ul>
        <p style="margin-top: var(--space-3);">
          ※ 기존 6개 컬럼 형식(순번, 성명, 생년월일, 재직상태, 희망요일, 중식비희망)도 자동 인식됩니다.
        </p>
      </div>

      <div class="help-card">
        <h3>⚖️ 공평한 배정 원칙</h3>
        <ul>
          <li>모든 대상 교사에게 <strong>동일한 횟수</strong>로 배정됩니다.</li>
          <li>나누어 떨어지지 않을 경우, 최대-최소 차이는 <strong>0~1회</strong>입니다.</li>
          <li>차이가 발생할 경우, <strong>연장자(생년월일이 빠른 교사)</strong>에게 1회 적게 배정합니다.</li>
          <li><strong>희망 요일</strong>이 최우선으로 반영됩니다.</li>
          <li><strong>불가 요일</strong>은 절대 배정하지 않습니다.</li>
          <li>2학기 배정 시, 1학기에 적게 배정된 교사에게 <strong>+1회 보정</strong>합니다.</li>
        </ul>
      </div>

      <div class="help-card">
        <h3>🔄 수동 수정</h3>
        <ul>
          <li><strong>교사 교체</strong>: 두 교사의 배정 날짜를 서로 맞바꿉니다.</li>
          <li><strong>1회 추가</strong>: 특정 날짜에 교사를 추가 배정합니다.</li>
          <li><strong>1회 삭제</strong>: 특정 날짜의 배정을 제거합니다 (대체 불필수).</li>
          <li><strong>캘린더</strong>에서 날짜를 클릭하여 개별 수정도 가능합니다.</li>
        </ul>
      </div>

      <div class="help-card">
        <h3>🚫 제외 교사 유형</h3>
        <ul>
          <li><strong>영양교사</strong>: 급식실 및 학생식당 총괄지도업무로 지도순번 제외</li>
          <li><strong>보건교사</strong>: 학생들 안전사고를 대비 보건실 근무를 위해 지도순번 제외</li>
          <li><strong>특수교사</strong>: 개별반 학생 인솔 및 식사지도로 지도순번 제외</li>
          <li><strong>급식질서 담당교사</strong>: 매일 급식실 질서지도로 지도순번 제외</li>
          <li><strong>체육안전부 부장</strong>: 목,금 급식실 질서지도 지원</li>
          <li><strong>체육안전부 기획</strong>: 월,화,수 급식실 질서지도 지원</li>
        </ul>
      </div>

      <div class="help-card">
        <h3>🖨️ 인쇄</h3>
        <ul>
          <li>캘린더 페이지에서 "인쇄" 버튼을 클릭하면 현재 월의 캘린더를 인쇄할 수 있습니다.</li>
          <li>A4 가로 방향으로 자동 최적화됩니다.</li>
        </ul>
      </div>

      <div style="text-align: center; padding: var(--space-8); color: var(--text-tertiary); font-size: var(--text-xs);">
        꼼런치 v1.0.0 | © 2026 ggomcode
      </div>
    `;
  }

  return { render };
})();
