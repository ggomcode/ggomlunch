/**
 * 인쇄 뷰 컴포넌트
 */
const PrintView = (() => {

  let _signSheetState = null;

  /**
   * 전용 인쇄 영역을 통한 A4 인쇄 실행
   */
  function executePrintArea(html) {
    let printArea = document.getElementById('print-area');
    if (!printArea) {
      printArea = document.createElement('div');
      printArea.id = 'print-area';
      document.body.appendChild(printArea);
    }
    printArea.innerHTML = html;
    document.documentElement.classList.add('printing-portrait');
    document.body.classList.add('printing-portrait');
    document.body.style.backgroundColor = '#ffffff';
    document.documentElement.style.backgroundColor = '#ffffff';

    setTimeout(() => {
      window.api.print({ landscape: false });
      setTimeout(() => {
        document.documentElement.classList.remove('printing-portrait', 'printing-landscape');
        document.body.classList.remove('printing-portrait', 'printing-landscape');
        document.body.style.backgroundColor = '';
        document.documentElement.style.backgroundColor = '';
        if (printArea) printArea.innerHTML = '';
      }, 1500);
    }, 150);
  }

  /**
   * 캘린더 인쇄 실행 (A4 세로 15mm 여백 전용 규격 생성 후 인쇄)
   */
  async function printCalendar(options = {}) {
    let { year, month, semester, assignments, settings, excludedDates } = options;
    if (year === undefined || month === undefined) {
      const today = new Date();
      year = year !== undefined ? year : today.getFullYear();
      month = month !== undefined ? month : today.getMonth();
      settings = settings || await App.loadData('settings');
      excludedDates = excludedDates || await App.loadData('excludedDates') || [];
      const allAssignments = await App.loadData('assignments');
      semester = semester || 1;
      const semKey = semester === 1 ? 'semester1' : 'semester2';
      assignments = assignments || allAssignments?.[semKey] || {};
    }

    const html = generateCalendarPrintHtml(year, month, semester, assignments, settings, excludedDates);
    executePrintArea(html);
  }

  /**
   * 캘린더 A4 세로 인쇄용 HTML 문서 생성 (상하좌우 15mm 여백 준수)
   */
  function generateCalendarPrintHtml(year, month, semester, assignments, settings, excludedDates) {
    const monthNum = month + 1;
    const schoolName = settings?.schoolName || '학교';
    const schoolYear = App.getSchoolYear();

    const semKey = semester === 1 ? 'semester1' : 'semester2';
    const semStart = settings?.[semKey]?.startDate;
    const semEnd = settings?.[semKey]?.endDate;
    const semStartDate = semStart ? DateUtils.parseDate(semStart) : null;
    const semEndDate = semEnd ? DateUtils.parseDate(semEnd) : null;

    const excludedMap = new Map();
    (excludedDates || []).forEach(d => {
      excludedMap.set(d.date, d.reason);
    });

    const weeks = DateUtils.getMonthWeeks(year, month);
    const weekCount = Math.max(weeks.length, 1);
    // A4 세로 인쇄 가능 높이(267mm = 297 - 30mm 여백) 중 헤더/여백을 제외하고 1페이지에 딱 맞게 주차별 행 높이 자동 배분
    const cellHeightMm = Math.max(34, Math.floor(226 / weekCount));

    let tableRowsHtml = '';
    for (const week of weeks) {
      tableRowsHtml += `<tr style="height: ${cellHeightMm}mm; max-height: ${cellHeightMm}mm;">`;
      for (const day of week) {
        if (!day) {
          tableRowsHtml += `<td style="border: 1px solid #94a3b8; background: #f8fafc; height: ${cellHeightMm}mm; vertical-align: top; padding: 2px;"></td>`;
          continue;
        }

        const dateStr = DateUtils.formatDate(day);
        const isOutOfSemester = (semStartDate && day < semStartDate) || (semEndDate && day > semEndDate);
        const isExcluded = excludedMap.has(dateStr);
        const dayDuties = assignments ? (assignments[dateStr] || []) : [];

        let cellBg = 'white';
        let contentHtml = '';

        if (isOutOfSemester) {
          cellBg = '#f1f5f9';
          contentHtml = `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 1px; margin-bottom: 2px;">
              <span style="font-weight: 800; font-size: 9pt; color: #94a3b8;">${day.getDate()}</span>
            </div>
            <div style="font-size: 7pt; color: #94a3b8; text-align: center; margin-top: 4px;">(학기 외)</div>
          `;
        } else if (isExcluded) {
          cellBg = '#fff1f2';
          contentHtml = `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #fecdd3; padding-bottom: 1px; margin-bottom: 2px;">
              <span style="font-weight: 800; font-size: 9pt; color: #e11d48;">${day.getDate()}</span>
            </div>
            <div style="font-size: 7.2pt; font-weight: 700; color: #e11d48; background: #ffe4e6; border: 1px solid #fecdd3; border-radius: 2px; padding: 2px 3px; text-align: center; margin-top: 4px;">
              ${escapeHtml(excludedMap.get(dateStr) || '휴업일')}
            </div>
          `;
        } else {
          contentHtml = `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 1px; margin-bottom: 2px;">
              <span style="font-weight: 800; font-size: 9pt; color: #0f172a;">${day.getDate()}</span>
              ${dayDuties.length > 0 ? `<span style="font-size: 6.5pt; color: #475569; font-weight: 600;">${dayDuties.length}명</span>` : ''}
            </div>
            <div style="display: flex; flex-direction: column; gap: 2px; overflow: hidden;">
              ${dayDuties.map(a => `
                <div style="display: flex; justify-content: space-between; align-items: center; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 2px; padding: 1px 3px; font-size: 7.2pt; line-height: 1.15; white-space: nowrap; overflow: hidden;">
                  <span style="color: #334155; font-weight: 600; font-size: 6.8pt; overflow: hidden; text-overflow: ellipsis; max-width: 58%;" title="${escapeHtml(a.locationName)}">[${escapeHtml(a.locationName)}]</span>
                  <span style="color: #0f172a; font-weight: 800; font-size: 7.5pt; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(a.teacherName)}</span>
                </div>
              `).join('')}
            </div>
          `;
        }

        tableRowsHtml += `
          <td style="border: 1px solid #64748b; background: ${cellBg}; height: ${cellHeightMm}mm; max-height: ${cellHeightMm}mm; vertical-align: top; padding: 3px; box-sizing: border-box; overflow: hidden;">
            ${contentHtml}
          </td>
        `;
      }
      tableRowsHtml += `</tr>`;
    }

    return `
      <div id="calendar-print-document" style="background: white; color: #111; font-family: 'Noto Sans KR', '맑은 고딕', sans-serif; width: 100%; box-sizing: border-box;">
        <!-- 상단 헤더 -->
        <div style="text-align: center; margin-bottom: 6px;">
          <h2 style="font-size: 14pt; font-weight: 800; margin: 0; color: #111; letter-spacing: -0.5px; line-height: 1.2;">
            ${escapeHtml(schoolName)} ${schoolYear}학년도 ${semester}학기 질서지도 일정표
          </h2>
          <div style="font-size: 11pt; font-weight: 800; color: #1e3a8a; margin-top: 2px; line-height: 1.2;">
            ${year}년 ${monthNum}월
          </div>
          <div style="font-size: 7.2pt; color: #475569; margin-top: 3px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #334155; padding-bottom: 3px;">
            <span>※ 배정된 일정을 확인하시고 교내 학생 안전 및 질서지도에 적극 협조해 주시기 바랍니다.</span>
            <span>출력일시: ${new Date().toLocaleDateString('ko-KR')}</span>
          </div>
        </div>

        <!-- 5일제 달력 그리드 테이블 -->
        <table style="width: 100%; border-collapse: collapse; table-layout: fixed; border: 1.5px solid #1e293b;">
          <thead>
            <tr style="background: #f1f5f9; height: 6mm; text-align: center; font-size: 8.5pt; font-weight: 700; color: #0f172a;">
              <th style="border: 1px solid #475569; width: 20%; padding: 2px;">월 (Mon)</th>
              <th style="border: 1px solid #475569; width: 20%; padding: 2px;">화 (Tue)</th>
              <th style="border: 1px solid #475569; width: 20%; padding: 2px;">수 (Wed)</th>
              <th style="border: 1px solid #475569; width: 20%; padding: 2px;">목 (Thu)</th>
              <th style="border: 1px solid #475569; width: 20%; padding: 2px;">금 (Fri)</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <!-- 하단 안내문 -->
        <div style="margin-top: 4px; font-size: 6.5pt; color: #64748b; display: flex; justify-content: space-between; align-items: center; line-height: 1.2;">
          <span>* 부득이한 사정으로 담당일 근무가 어려운 경우 사전에 동료 교사와 맞교체 후 관리자에게 통보 바랍니다.</span>
          <span style="font-weight: 600;">${escapeHtml(schoolName)}</span>
        </div>
      </div>
    `;
  }

  /**
   * 단일 주차 서명부 HTML 생성
   * - 주당 최대 20명 기준 10.8mm 행 높이 적용 (세로폭 충분 활용)
   * - 인원이 적은 주(예: 1~5명)도 10.8mm 셀 높이를 그대로 유지
   * - 줄바꿈 원천 차단 (white-space: nowrap !important)
   */
  function renderWeeklySignSheet(weekObj, year, monthNum, semester, schoolYear, schoolName, isLastWeek = true) {
    const duties = weekObj.duties || [];
    const weekPeriodStr = weekObj.periodStr;
    const weekTitle = `${monthNum}월 ${weekObj.index + 1}주차`;

    return `
      <div class="weekly-sign-sheet" style="background: white; color: #111; font-family: 'Noto Sans KR', '맑은 고딕', sans-serif; width: 100%; box-sizing: border-box; ${isLastWeek ? '' : 'page-break-after: always;'}">
        <!-- 상단 헤더 (결재란 제거) -->
        <div style="margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid #000;">
          <h2 style="margin: 0; font-size: 15pt; font-weight: 800; color: #000; letter-spacing: -0.5px; line-height: 1.2;">
            ${year}년 ${monthNum}월 급식 질서지도 활동 확인 대장 <span style="color: #1e3a8a; font-size: 13.5pt;">(${weekTitle})</span>
          </h2>
          <div style="margin-top: 6px; font-size: 9pt; color: #111; line-height: 1.3;">
            <strong>기간:</strong> ${weekPeriodStr} &nbsp;|&nbsp;
            <strong>학교명:</strong> ${escapeHtml(schoolName)} &nbsp;|&nbsp; 
            <strong>학년도:</strong> ${schoolYear}학년도 ${semester}학기 &nbsp;|&nbsp;
            <strong>확인 인원:</strong> 총 ${duties.length}명
          </div>
        </div>

        <!-- 활동 서명 목록 테이블 (최대 20인 기준 10.8mm 높이, 인원 적어도 10.8mm 고정 유지, 줄바꿈 없음) -->
        ${duties.length > 0 ? `
          <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 9pt; line-height: 1.2; border: 1.5px solid #000; table-layout: fixed; margin-top: 4px;">
            <thead>
              <tr style="background: #e2e8f0; font-weight: 700; height: 9mm;">
                <th style="border: 1px solid #333; padding: 2px; width: 38px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">순번</th>
                <th style="border: 1px solid #333; padding: 2px; width: 100px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">지도 일자</th>
                <th style="border: 1px solid #333; padding: 2px; width: 44px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">요일</th>
                <th style="border: 1px solid #333; padding: 2px; width: 200px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">지도 장소</th>
                <th style="border: 1px solid #333; padding: 2px; width: 120px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">지도 교사</th>
                <th style="border: 1px solid #333; padding: 2px; width: 95px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">확인 서명</th>
                <th style="border: 1px solid #333; padding: 2px; width: 75px; text-align: center !important; vertical-align: middle !important; background: #e2e8f0 !important; color: #000 !important; white-space: nowrap !important;">비고</th>
              </tr>
            </thead>
            <tbody>
              ${duties.map((d, i) => `
                <tr style="height: 10.8mm; max-height: 10.8mm; ${i % 2 === 1 ? 'background: #f8fafc;' : ''}">
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-weight: 600; white-space: nowrap !important; overflow: hidden; text-align: center; vertical-align: middle;">${i + 1}</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-weight: 600; white-space: nowrap !important; overflow: hidden; text-align: center; vertical-align: middle;">${d.dateStr}</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-weight: 600; white-space: nowrap !important; overflow: hidden; text-align: center; vertical-align: middle;">${d.dayName}</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-weight: 700; white-space: nowrap !important; overflow: hidden; text-overflow: ellipsis; text-align: center; vertical-align: middle;">${escapeHtml(d.locationName)}</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-weight: 800; font-size: 10pt; white-space: nowrap !important; overflow: hidden; text-overflow: ellipsis; text-align: center; vertical-align: middle;">${escapeHtml(d.teacherName)}</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; font-size: 8.5pt; white-space: nowrap !important; overflow: hidden; text-align: center; vertical-align: middle;">( 서명 )</td>
                  <td style="border: 1px solid #444; padding: 2px 4px; color: #000000 !important; white-space: nowrap !important; overflow: hidden; text-align: center; vertical-align: middle;"></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : `
          <div style="border: 1px solid #ccc; padding: 40px; text-align: center; color: #666; font-size: 9.5pt; margin-top: 10px;">
            해당 주차(${weekPeriodStr})에는 배정된 급식 질서지도 일정이 없습니다.
          </div>
        `}

        <!-- 하단 안내문 -->
        <div style="margin-top: 6px; font-size: 7.2pt; color: #555; display: flex; justify-content: space-between; align-items: center; line-height: 1.3;">
          <span>* 질서지도교사는 담당 장소에서 학생 안전 및 질서지도를 수행한 후 본 대장에 반드시 확인 서명해 주시기 바랍니다.</span>
          <span>출력일시: ${new Date().toLocaleDateString('ko-KR')}</span>
        </div>
      </div>
    `;
  }

  /**
   * 급식실 비치용 '주별 급식 질서지도 확인 대장(서명부)' 모달 & 인쇄
   * - 주별 1페이지 인쇄 규격
   * - A4 상하좌우 15mm 여백 준수
   * - 주당 최대 20인 기준 10.8mm 행 높이로 세로폭 충분 활용
   * - 1일만 근무(예: 5명)가 있는 경우도 10.8mm 셀 높이를 그대로 유지
   */
  async function showDutySignSheet(year, month, semesterAssignments, settings, semester = 1) {
    const monthNum = month + 1;
    const schoolName = settings?.schoolName || '학교';
    const schoolYear = App.getSchoolYear();

    // 월간 주차 배열 생성
    const weeks = DateUtils.getMonthWeeks(year, month);
    const weekOptions = [];

    weeks.forEach((w, idx) => {
      const validDays = w.filter(Boolean);
      if (validDays.length > 0) {
        const firstStr = DateUtils.formatDate(validDays[0]);
        const lastStr = DateUtils.formatDate(validDays[validDays.length - 1]);

        // 해당 주차의 배정 수집
        const duties = [];
        validDays.forEach(d => {
          const dStr = DateUtils.formatDate(d);
          const dayName = DateUtils.getDayName(d);
          const arr = semesterAssignments?.[dStr] || [];
          arr.forEach(a => {
            duties.push({
              dateStr: dStr,
              dayName,
              locationName: a.locationName || '지정 장소',
              teacherName: a.teacherName || ''
            });
          });
        });

        duties.sort((a, b) => {
          if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
          return a.locationName.localeCompare(b.locationName);
        });

        const m1 = validDays[0].getMonth() + 1;
        const d1 = validDays[0].getDate();
        const day1 = DateUtils.getDayName(validDays[0]);
        const m2 = validDays[validDays.length - 1].getMonth() + 1;
        const d2 = validDays[validDays.length - 1].getDate();
        const day2 = DateUtils.getDayName(validDays[validDays.length - 1]);

        weekOptions.push({
          index: idx,
          label: `${monthNum}월 ${idx + 1}주차 (${m1}/${d1} ~ ${m2}/${d2}) - ${duties.length}명`,
          periodStr: `${m1}월 ${d1}일(${day1}) ~ ${m2}월 ${d2}일(${day2})`,
          duties
        });
      }
    });

    if (weekOptions.length === 0) {
      Toast.show('해당 월에 배정 가능한 주차 일정이 없습니다.', 'info');
      return;
    }

    // 기본 선택 주차: 오늘 날짜가 속한 주차 또는 1주차
    const todayStr = DateUtils.formatDate(new Date());
    let defaultWeekIndex = 0;
    const foundIdx = weekOptions.findIndex(w => {
      return w.duties.some(d => d.dateStr === todayStr);
    });
    if (foundIdx !== -1) {
      defaultWeekIndex = foundIdx;
    }

    _signSheetState = {
      year,
      monthNum,
      semester,
      schoolYear,
      schoolName,
      weekOptions,
      selectedWeek: String(defaultWeekIndex)
    };

    const initialContentHtml = getPreviewHtmlForSelection(String(defaultWeekIndex));

    Modal.show({
      title: `📋 ${year}년 ${monthNum}월 주별 급식 질서지도 확인 대장 (서명부)`,
      content: `
        <!-- 상단 주차 선택 컨트롤 -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; background: var(--bg-secondary); padding: 8px 14px; border-radius: var(--radius-sm); border: 1px solid var(--border-secondary); flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-weight: 600; font-size: var(--text-sm); color: var(--text-primary);">📅 출력 주차 선택:</span>
            <select id="sign-sheet-week-select" class="form-select form-select-sm" style="width: auto; min-width: 260px;" onchange="PrintView.onSignSheetWeekChange(this.value)">
              <option value="all">전체 주차 일괄 인쇄 (주별 1페이지씩 출력)</option>
              ${weekOptions.map(w => `
                <option value="${w.index}" ${w.index === defaultWeekIndex ? 'selected' : ''}>${w.label}</option>
              `).join('')}
            </select>
          </div>
          <span style="font-size: var(--text-xs); color: var(--text-secondary);">
            ※ A4 세로 15mm 여백 & 1주당 1페이지 규격
          </span>
        </div>

        <!-- 서명부 미리보기 영역 -->
        <div id="sign-sheet-preview-container" style="max-height: 65vh; overflow-y: auto; border: 1px solid var(--border-secondary); border-radius: var(--radius-sm); padding: 14px; background: white;">
          ${initialContentHtml}
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">닫기</button>
        <button class="btn btn-primary" onclick="PrintView.printCurrentSignSheet()">🖨️ 서명부 A4 인쇄</button>
      `
    });
  }

  function getPreviewHtmlForSelection(val) {
    if (!_signSheetState) return '';
    const { year, monthNum, semester, schoolYear, schoolName, weekOptions } = _signSheetState;

    if (val === 'all') {
      return weekOptions.map((w, i) => {
        const isLast = i === weekOptions.length - 1;
        const sheet = renderWeeklySignSheet(w, year, monthNum, semester, schoolYear, schoolName, isLast);
        return sheet + (isLast ? '' : `<div style="height: 20px; border-bottom: 2px dashed #94a3b8; margin: 20px 0;" class="no-print"></div>`);
      }).join('');
    } else {
      const idx = parseInt(val, 10);
      const targetWeek = weekOptions.find(w => w.index === idx) || weekOptions[0];
      return renderWeeklySignSheet(targetWeek, year, monthNum, semester, schoolYear, schoolName, true);
    }
  }

  function onSignSheetWeekChange(weekVal) {
    if (!_signSheetState) return;
    _signSheetState.selectedWeek = weekVal;
    const container = document.getElementById('sign-sheet-preview-container');
    if (container) {
      container.innerHTML = getPreviewHtmlForSelection(weekVal);
    }
  }

  function printCurrentSignSheet() {
    const container = document.getElementById('sign-sheet-preview-container');
    if (!container) return;
    executePrintArea(container.innerHTML);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  return {
    printCalendar,
    generateCalendarPrintHtml,
    executePrintArea,
    showDutySignSheet,
    onSignSheetWeekChange,
    printCurrentSignSheet
  };
})();
