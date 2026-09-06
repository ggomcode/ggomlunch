/**
 * 캘린더 페이지
 */
const CalendarPage = (() => {
  let currentYear, currentMonth, currentSemester;
  let highlightTeacherId = '';
  let _currentWeekOptions = [];

  async function render() {
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments');
    const excludedDates = await App.loadData('excludedDates') || [];
    const teachers = await App.loadData('teachers') || [];

    // 현재 학기 판별
    const today = new Date();
    if (!currentYear) currentYear = today.getFullYear();
    if (currentMonth === undefined) currentMonth = today.getMonth();

    // 현재 보고있는 월에 해당하는 학기
    const sem1Start = settings?.semester1?.startDate;
    const sem1End = settings?.semester1?.endDate;
    const sem2Start = settings?.semester2?.startDate;
    const sem2End = settings?.semester2?.endDate;

    let semesterStart = sem1Start, semesterEnd = sem1End;
    let semesterAssignments = assignments?.semester1 || {};
    currentSemester = 1;

    if (sem2Start && sem2End) {
      const s2StartDate = DateUtils.parseDate(sem2Start);
      const currentDate = new Date(currentYear, currentMonth, 15);
      if (s2StartDate && currentDate >= s2StartDate) {
        semesterStart = sem2Start;
        semesterEnd = sem2End;
        semesterAssignments = assignments?.semester2 || {};
        currentSemester = 2;
      }
    }

    const activeTeachers = teachers.filter(t => {
      if (currentSemester === 1) return t.activeSemester1 !== false;
      return t.activeSemester2 !== false;
    });

    const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
    let highlightCount = 0;
    if (highlightTeacherId) {
      Object.entries(semesterAssignments).forEach(([dateStr, arr]) => {
        if (dateStr.startsWith(monthPrefix)) {
          if ((arr || []).some(a => a.teacherId === highlightTeacherId)) {
            highlightCount++;
          }
        }
      });
    }

    const calendarHtml = CalendarGrid.render(
      currentYear, currentMonth, 
      semesterAssignments, excludedDates,
      semesterStart, semesterEnd,
      highlightTeacherId
    );

    return `
      <div class="page-header no-print">
        <div>
          <h1 class="page-title">캘린더</h1>
          <p class="page-description">질서지도 일정을 캘린더로 확인합니다 (${currentSemester}학기)</p>
        </div>
        <div class="page-actions no-print" style="display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;">
          <!-- 교사 강조 필터 -->
          <div style="display: flex; align-items: center; gap: 6px; background: var(--bg-card); padding: 4px 10px; border-radius: var(--radius-sm); border: 1px solid var(--border-secondary);">
            <span style="font-size: var(--text-xs); color: var(--text-secondary); font-weight: 600;">🔍 교사 강조:</span>
            <select class="form-select form-select-sm" style="width: auto; min-width: 130px; font-size: var(--text-xs); padding: 3px 6px;"
                    onchange="CalendarPage.setHighlightTeacher(this.value)">
              <option value="">전체 보기 (강조 없음)</option>
              ${activeTeachers.map(t => `
                <option value="${t.id}" ${t.id === highlightTeacherId ? 'selected' : ''}>
                  ${escapeHtml(t.name)} 선생님
                </option>
              `).join('')}
            </select>
            ${highlightTeacherId ? `<span class="tag tag-gold" style="font-size: var(--text-xs); padding: 2px 6px;">이번 달 ${highlightCount}회</span>` : ''}
          </div>

          <button class="btn btn-secondary btn-sm" onclick="CalendarPage.goToToday()">오늘</button>
          <button class="btn btn-secondary btn-sm" onclick="CalendarPage.toggleSemester()">
            ${currentSemester === 1 ? '2학기 보기' : '1학기 보기'}
          </button>
          <button class="btn btn-outline btn-sm" onclick="CalendarPage.showWeeklyNoticeModal()">
            📢 주간 알림 복사
          </button>
          <button class="btn btn-outline btn-sm" onclick="CalendarPage.openSignSheet()">
            📋 서명부 인쇄
          </button>
          <button class="btn btn-primary btn-sm" onclick="CalendarPage.printCalendar()">🖨️ 캘린더 인쇄</button>
        </div>
      </div>
      <h2 class="print-title">${settings?.schoolName ? escapeHtml(settings.schoolName) + ' ' : ''}${App.getSchoolYear()}학년도 ${currentSemester}학기 질서지도 일정표 (${currentYear}년 ${currentMonth + 1}월)</h2>
      ${calendarHtml}
    `;
  }

  function prevMonth() {
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    App.navigate('calendar');
  }

  function nextMonth() {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    App.navigate('calendar');
  }

  function goToToday() {
    const today = new Date();
    currentYear = today.getFullYear();
    currentMonth = today.getMonth();
    App.navigate('calendar');
  }

  function toggleSemester() {
    // 학기 전환 시 해당 학기의 시작월로 이동
    if (currentSemester === 1) {
      currentMonth = 7; // 8월 (2학기 시작 근처)
    } else {
      currentMonth = 2; // 3월 (1학기 시작)
    }
    App.navigate('calendar');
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

  function onDayClick(dateStr) {
    if (!Auth.hasPermission('edit')) return;
    showDayDetail(dateStr);
  }

  async function showDayDetail(dateStr) {
    const assignments = await App.loadData('assignments');
    const settings = await App.loadData('settings');
    const date = DateUtils.parseDate(dateStr);
    const dayName = DateUtils.getDayName(date);

    // 날짜를 바탕으로 학기 결정
    let semNum = currentSemester;
    const s2Start = settings?.semester2?.startDate;
    if (s2Start && dateStr >= s2Start) {
      semNum = 2;
    } else {
      semNum = 1;
    }

    const semKey = semNum === 1 ? 'semester1' : 'semester2';
    const dayAssignments = assignments?.[semKey]?.[dateStr] || [];

    let content = `
      <div style="margin-bottom: var(--space-4);">
        <p style="color: var(--text-secondary); font-size: var(--text-sm);">
          ${DateUtils.formatDateKR(date)} (${dayName}요일) · ${semNum}학기
        </p>
      </div>
    `;

    if (dayAssignments.length > 0) {
      content += `<div style="display: flex; flex-direction: column; gap: var(--space-2);">`;
      dayAssignments.forEach((a, i) => {
        content += `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: var(--space-3); background: var(--bg-input); border-radius: var(--radius-sm);">
            <div>
              <span style="font-weight: 600;">${escapeHtml(a.teacherName)}</span>
              <span class="tag tag-gold" style="margin-left: var(--space-2);">${escapeHtml(a.locationName)}</span>
            </div>
            <div style="display: flex; gap: var(--space-2);">
              <button class="btn btn-outline btn-sm" onclick="CalendarPage.showQuickSwap('${dateStr}', '${a.teacherId}', '${a.locationId || ''}', ${semNum})">교체</button>
              <button class="btn btn-danger btn-sm" onclick="CalendarPage.removeFromDay('${dateStr}', '${a.teacherId}', ${semNum})">삭제</button>
            </div>
          </div>
        `;
      });
      content += `</div>`;
    } else {
      content += `<p style="color: var(--text-tertiary); text-align: center; padding: var(--space-6);">배정된 교사가 없습니다.</p>`;
    }

    content += `
      <div style="margin-top: var(--space-4); display: flex; justify-content: flex-end;">
        <button class="btn btn-primary btn-sm" onclick="CalendarPage.showQuickAdd('${dateStr}', ${semNum})">➕ 배정 추가</button>
      </div>
    `;

    Modal.show({
      title: `${dateStr} 배정 상세`,
      content: content,
      footer: `<button class="btn btn-outline" onclick="Modal.hide()">닫기</button>`
    });
  }

  async function showQuickSwap(dateStr, oldTeacherId, locationId, semester) {
    let semNum = semester;
    const settings = await App.loadData('settings');
    if (!semNum) {
      const s2Start = settings?.semester2?.startDate;
      semNum = (s2Start && dateStr >= s2Start) ? 2 : 1;
    }

    const semKey = semNum === 1 ? 'semester1' : 'semester2';
    const teachers = await App.loadData('teachers') || [];
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const dayAssignments = assignments[semKey]?.[dateStr] || [];

    const oldTeacher = teachers.find(t => t.id === oldTeacherId);
    const oldAssignment = dayAssignments.find(a => a.teacherId === oldTeacherId && (!locationId || a.locationId === locationId)) || dayAssignments.find(a => a.teacherId === oldTeacherId);

    // 해당 학기 재직 교사 필터링
    const activeTeachers = teachers.filter(t => {
      if (semNum === 1) return t.activeSemester1 !== false;
      return t.activeSemester2 !== false;
    });

    const options = activeTeachers
      .filter(t => t.id !== oldTeacherId)
      .map(t => {
        const unavail = [];
        if (t.unavailableMon) unavail.push('월');
        if (t.unavailableTue) unavail.push('화');
        if (t.unavailableWed) unavail.push('수');
        if (t.unavailableThu) unavail.push('목');
        if (t.unavailableFri) unavail.push('금');
        const unavailStr = unavail.length > 0 ? ` [불가: ${unavail.join(',')}]` : '';
        const prefStr = t.preferredDay ? ` [희망: ${t.preferredDay}]` : '';
        return `<option value="${t.id}">${escapeHtml(t.name)} 선생님${prefStr}${unavailStr}</option>`;
      }).join('');

    Modal.show({
      title: '지도교사 빠른 교체',
      content: `
        <div style="background: var(--bg-tertiary); padding: var(--space-3); border-radius: var(--radius-sm); margin-bottom: var(--space-4);">
          <div style="font-size: var(--text-sm); margin-bottom: var(--space-1);"><strong>일자:</strong> ${dateStr}</div>
          <div style="font-size: var(--text-sm); margin-bottom: var(--space-1);"><strong>감독 장소:</strong> ${escapeHtml(oldAssignment?.locationName || '지정 장소')}</div>
          <div style="font-size: var(--text-sm);"><strong>기존 배정 교사:</strong> ${escapeHtml(oldTeacher?.name || oldAssignment?.teacherName || oldTeacherId)}</div>
        </div>
        <div class="form-group">
          <label class="form-label">대체할 교사 선택 *</label>
          <select class="form-select" id="quick-swap-new-teacher">${options}</select>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="CalendarPage.showDayDetail('${dateStr}')">취소</button>
        <button class="btn btn-primary" onclick="CalendarPage.executeQuickSwap('${dateStr}', '${oldTeacherId}', '${locationId || ''}', ${semNum})">교체 확정</button>
      `
    });
  }

  async function executeQuickSwap(dateStr, oldTeacherId, locationId, semester) {
    const newTeacherSelect = document.getElementById('quick-swap-new-teacher');
    if (!newTeacherSelect) return;
    const newTeacherId = newTeacherSelect.value;
    if (!newTeacherId) {
      Toast.show('대체할 교사를 선택해주세요.', 'warning');
      return;
    }

    const semNum = semester || currentSemester || 1;
    const semKey = semNum === 1 ? 'semester1' : 'semester2';
    const teachers = await App.loadData('teachers') || [];
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const newTeacher = teachers.find(t => t.id === newTeacherId);
    const dayAssignments = assignments[semKey]?.[dateStr] || [];

    // 안전 경고 검사 (불가요일, 동일일자 중복배정, 제외교사)
    const otherDayAssignments = dayAssignments.filter(a => a.teacherId !== oldTeacherId);
    const warnings = AssignmentEngine.checkConflict(newTeacher, dateStr, otherDayAssignments);

    if (warnings.length > 0) {
      const warningMsg = warnings.join('\n') + '\n\n그래도 계속 교체하시겠습니까?';
      const confirmed = await Modal.confirm('배정 교체 주의 경고 ⚠️', warningMsg);
      if (!confirmed) return;
    }

    // 교체 실행
    const targetAssignment = dayAssignments.find(a => a.teacherId === oldTeacherId && (!locationId || a.locationId === locationId)) || dayAssignments.find(a => a.teacherId === oldTeacherId);
    if (targetAssignment) {
      await AssignmentsPage.saveSnapshot(`${newTeacher.name} 교사 빠른 교체 전`);
      targetAssignment.teacherId = newTeacher.id;
      targetAssignment.teacherName = newTeacher.name;
      await App.saveData('assignments', assignments);
      Toast.show(`${newTeacher.name} 선생님으로 교체되었습니다.`, 'success');
      const curPage = App.getCurrentPage ? App.getCurrentPage() : 'calendar';
      await App.navigate(curPage);
      if (curPage === 'calendar') {
        showDayDetail(dateStr);
      } else {
        Modal.hide();
      }
    } else {
      Toast.show('교체 대상 배정을 찾을 수 없습니다.', 'error');
    }
  }

  async function showQuickAdd(dateStr, semester) {
    const semNum = semester || currentSemester || 1;
    const teachers = await App.loadData('teachers') || [];
    const settings = await App.loadData('settings');
    const locations = settings?.locations || [];

    if (locations.length === 0) {
      Toast.show('환경설정에서 감독 장소를 먼저 등록해주세요.', 'warning');
      return;
    }

    const activeTeachers = teachers.filter(t => {
      if (semNum === 1) return t.activeSemester1 !== false;
      return t.activeSemester2 !== false;
    });

    const teacherOptions = activeTeachers.map(t => {
      const unavail = [];
      if (t.unavailableMon) unavail.push('월');
      if (t.unavailableTue) unavail.push('화');
      if (t.unavailableWed) unavail.push('수');
      if (t.unavailableThu) unavail.push('목');
      if (t.unavailableFri) unavail.push('금');
      const unavailStr = unavail.length > 0 ? ` [불가: ${unavail.join(',')}]` : '';
      return `<option value="${t.id}" data-name="${escapeHtml(t.name)}">${escapeHtml(t.name)} 선생님${unavailStr}</option>`;
    }).join('');

    const locationOptions = locations.map(l => 
      `<option value="${l.id || l.name}" data-name="${escapeHtml(l.name || l)}">${escapeHtml(l.name || l)}</option>`
    ).join('');

    Modal.show({
      title: `${dateStr} 지도교사 배정 추가`,
      content: `
        <div class="form-group">
          <label class="form-label">교사 선택 *</label>
          <select class="form-select" id="quick-add-teacher">${teacherOptions}</select>
        </div>
        <div class="form-group" style="margin-top: var(--space-4);">
          <label class="form-label">감독 장소 *</label>
          <select class="form-select" id="quick-add-location">${locationOptions}</select>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="CalendarPage.showDayDetail('${dateStr}')">취소</button>
        <button class="btn btn-primary" onclick="CalendarPage.executeQuickAdd('${dateStr}', ${semNum})">추가</button>
      `
    });
  }

  async function executeQuickAdd(dateStr, semester) {
    const teacherSelect = document.getElementById('quick-add-teacher');
    const locationSelect = document.getElementById('quick-add-location');
    if (!teacherSelect || !locationSelect) return;

    const teacherId = teacherSelect.value;
    const teacherName = teacherSelect.options[teacherSelect.selectedIndex].dataset.name;
    const locationId = locationSelect.value;
    const locationName = locationSelect.options[locationSelect.selectedIndex].dataset.name;

    const semNum = semester || currentSemester || 1;
    const semKey = semNum === 1 ? 'semester1' : 'semester2';
    const teachers = await App.loadData('teachers') || [];
    const teacher = teachers.find(t => t.id === teacherId);
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const dayAssignments = assignments[semKey]?.[dateStr] || [];

    // 안전 경고 확인 (불가요일 및 중복 배정)
    const warnings = AssignmentEngine.checkConflict(teacher, dateStr, dayAssignments);
    const isLocOccupied = dayAssignments.some(a => a.locationId === locationId || a.locationName === locationName);
    if (isLocOccupied) {
      warnings.push(`선택한 장소(${locationName})는 해당 일자에 이미 배정되어 있습니다.`);
    }

    if (warnings.length > 0) {
      const warningMsg = warnings.join('\n') + '\n\n그래도 배정을 계속 추가하시겠습니까?';
      const confirmed = await Modal.confirm('배정 추가 주의 경고 ⚠️', warningMsg);
      if (!confirmed) return;
    }

    if (!assignments[semKey]) assignments[semKey] = {};
    await AssignmentsPage.saveSnapshot(`${teacherName} 선생님 빠른 추가 전`);

    AssignmentEngine.addAssignment(
      assignments[semKey], dateStr, teacherId, teacherName, locationId, locationName
    );

    await App.saveData('assignments', assignments);
    Toast.show(`${teacherName} 선생님의 배정이 추가되었습니다.`, 'success');
    const curPage = App.getCurrentPage ? App.getCurrentPage() : 'calendar';
    await App.navigate(curPage);
    if (curPage === 'calendar') {
      showDayDetail(dateStr);
    } else {
      Modal.hide();
    }
  }

  async function removeFromDay(dateStr, teacherId, semester) {
    const confirmed = await Modal.confirm('배정 삭제', '이 교사의 배정을 삭제하시겠습니까?');
    if (!confirmed) return;

    const assignments = await App.loadData('assignments');
    const sem = semester === 1 ? 'semester1' : 'semester2';
    
    if (assignments?.[sem]?.[dateStr]) {
      await AssignmentsPage.saveSnapshot('캘린더 배정 삭제 전');
      AssignmentEngine.removeAssignment(assignments[sem], dateStr, teacherId);
      await App.saveData('assignments', assignments);
      Toast.show('배정이 삭제되었습니다.', 'success');
      const curPage = App.getCurrentPage ? App.getCurrentPage() : 'calendar';
      await App.navigate(curPage);
      if (curPage === 'calendar') {
        showDayDetail(dateStr);
      } else {
        Modal.hide();
      }
    }
  }

  function setHighlightTeacher(teacherId) {
    highlightTeacherId = teacherId;
    App.navigate('calendar');
  }

  async function openSignSheet() {
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments');
    const sem = currentSemester === 1 ? 'semester1' : 'semester2';
    PrintView.showDutySignSheet(currentYear, currentMonth, assignments?.[sem] || {}, settings, currentSemester);
  }

  async function printCalendar() {
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments');
    const excludedDates = await App.loadData('excludedDates') || [];
    const sem = currentSemester === 1 ? 'semester1' : 'semester2';
    PrintView.printCalendar({
      year: currentYear,
      month: currentMonth,
      semester: currentSemester,
      assignments: assignments?.[sem] || {},
      settings,
      excludedDates
    });
  }

  async function showWeeklyNoticeModal() {
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments');
    const sem = currentSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[sem] || {};
    const schoolName = settings?.schoolName || '학교';

    const weeks = DateUtils.getMonthWeeks(currentYear, currentMonth);
    const weekOptions = [];
    weeks.forEach((w, idx) => {
      const validDays = w.filter(Boolean);
      if (validDays.length > 0) {
        const first = DateUtils.formatDate(validDays[0]);
        const last = DateUtils.formatDate(validDays[validDays.length - 1]);
        const m1 = validDays[0].getMonth() + 1;
        const d1 = validDays[0].getDate();
        const m2 = validDays[validDays.length - 1].getMonth() + 1;
        const d2 = validDays[validDays.length - 1].getDate();
        weekOptions.push({
          index: idx,
          label: `${currentMonth + 1}월 ${idx + 1}주차 (${m1}/${d1} ~ ${m2}/${d2})`,
          first,
          last,
          days: validDays
        });
      }
    });

    if (weekOptions.length === 0) {
      Toast.show('주간 일정이 없습니다.', 'info');
      return;
    }

    let defaultWeekIndex = 0;
    const todayStr = DateUtils.formatDate(new Date());
    const matchedIdx = weekOptions.findIndex(w => w.first <= todayStr && todayStr <= w.last);
    if (matchedIdx !== -1) {
      const todayDay = new Date().getDay();
      if ((todayDay === 4 || todayDay === 5) && matchedIdx + 1 < weekOptions.length) {
        defaultWeekIndex = matchedIdx + 1;
      } else {
        defaultWeekIndex = matchedIdx;
      }
    }

    _currentWeekOptions = weekOptions;

    const initialText = generateNoticeText(weekOptions[defaultWeekIndex], semAssignments, schoolName);

    Modal.show({
      title: '📢 교내 메신저 공지용 텍스트 복사',
      content: `
        <p style="color: var(--text-secondary); font-size: var(--text-sm); margin-bottom: var(--space-3);">
          쿨메신저, K-에듀파인, 교직원 단톡방 등에 바로 붙여넣을 수 있는 주간 공지문입니다.
        </p>
        <div class="form-group" style="margin-bottom: var(--space-3);">
          <label class="form-label">공지할 주차 선택</label>
          <select class="form-select" id="notice-week-select" onchange="CalendarPage.onNoticeWeekChange(this.value)">
            ${weekOptions.map((w, i) => `
              <option value="${i}" ${i === defaultWeekIndex ? 'selected' : ''}>${w.label}</option>
            `).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">공지문 내용 미리보기</label>
          <textarea class="form-input" id="notice-text-content" rows="9" style="font-family: monospace; font-size: var(--text-xs); line-height: 1.6; resize: vertical;">${escapeHtml(initialText)}</textarea>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">닫기</button>
        <button class="btn btn-primary" onclick="CalendarPage.copyNoticeText()">📋 클립보드에 복사</button>
      `
    });
  }

  function generateNoticeText(weekObj, semAssignments, schoolName) {
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    let lines = [];
    lines.push(`📢 [${schoolName}] 급식 질서지도 일정 안내 (${weekObj.first.slice(5)} ~ ${weekObj.last.slice(5)})`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

    weekObj.days.forEach(d => {
      const dateStr = DateUtils.formatDate(d);
      const dayName = dayNames[d.getDay()];
      const dayDuties = semAssignments[dateStr] || [];
      const m = d.getMonth() + 1;
      const dateNum = d.getDate();

      if (dayDuties.length > 0) {
        const dutyStr = dayDuties.map(a => `${a.teacherName}(${a.locationName})`).join(', ');
        lines.push(`• ${m}/${dateNum} (${dayName}): ${dutyStr}`);
      } else {
        lines.push(`• ${m}/${dateNum} (${dayName}): [일정 없음/휴업일]`);
      }
    });

    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`* 부득이한 사정으로 활동이 어려우실 경우 미리 맞교체를 진행해 주시기 바랍니다.`);
    return lines.join('\n');
  }

  async function onNoticeWeekChange(weekIdx) {
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments');
    const sem = currentSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[sem] || {};
    const schoolName = settings?.schoolName || '학교';

    const weekObj = _currentWeekOptions[parseInt(weekIdx)];
    if (!weekObj) return;

    const textarea = document.getElementById('notice-text-content');
    if (textarea) {
      textarea.value = generateNoticeText(weekObj, semAssignments, schoolName);
    }
  }

  async function copyNoticeText() {
    const textarea = document.getElementById('notice-text-content');
    if (!textarea) return;
    try {
      await navigator.clipboard.writeText(textarea.value);
      Toast.show('클립보드에 공지문이 복사되었습니다!', 'success');
      Modal.hide();
    } catch (e) {
      textarea.select();
      document.execCommand('copy');
      Toast.show('클립보드에 공지문이 복사되었습니다!', 'success');
      Modal.hide();
    }
  }

  return {
    render,
    prevMonth,
    nextMonth,
    goToToday,
    toggleSemester,
    onDayClick,
    showDayDetail,
    showQuickSwap,
    executeQuickSwap,
    showQuickAdd,
    executeQuickAdd,
    removeFromDay,
    setHighlightTeacher,
    openSignSheet,
    printCalendar,
    showWeeklyNoticeModal,
    onNoticeWeekChange,
    copyNoticeText
  };
})();
