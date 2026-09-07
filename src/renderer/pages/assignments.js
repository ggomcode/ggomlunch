/**
 * 배정 관리 페이지
 */
const AssignmentsPage = (() => {
  let selectedSemester = 1;
  let selectedPersonalTeacherId = null;
  let showS1ManualMode = false;

  async function render() {
    const teachers = await App.loadData('teachers') || [];
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const excludedDates = await App.loadData('excludedDates') || [];
    const excludedTeachers = await App.loadData('excludedTeachers') || [];

    // '전체 (1·2학기 합산)' 탭 선택 시 전용 종합 뷰 렌더링
    if (selectedSemester === 'all') {
      return renderAllSemestersView(teachers, settings, assignments, excludedDates, excludedTeachers);
    }

    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[semKey] || {};
    const assignmentCount = Object.values(semAssignments).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);

    // 교사별 배정 횟수 집계
    const teacherCounts = AssignmentEngine.countTeacherAssignments(semAssignments);

    const semSettings = selectedSemester === 1 ? settings?.semester1 : settings?.semester2;
    const priorityRule = semSettings?.priority || (selectedSemester === 1 ? 'youngest_first' : 'oldest_first');
    const priorityLabels = {
      'youngest_first': '생년월일 늦은 순 (연소자 우선)',
      'oldest_first': '생년월일 빠른 순 (연장자 우선)',
      'middle_first': '생년월일 중간 순 (중간 연령대 우선)',
      'seq_first': '명단 등록 순 (엑셀 순번 기준)'
    };
    const priorityLabel = priorityLabels[priorityRule] || priorityRule;
    const snapshots = await App.loadData('assignment_snapshots') || [];
    const snapshotCount = Array.isArray(snapshots) ? snapshots.length : 0;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">배정 관리</h1>
          <p class="page-description">질서지도 배정을 자동 또는 수동으로 관리하고 엑셀/인쇄로 출력합니다</p>
        </div>
        <div class="page-actions">
          <div class="btn-group">
            <button class="btn ${selectedSemester === 1 ? 'btn-primary' : 'btn-outline'}" 
                    onclick="AssignmentsPage.selectSemester(1)">1학기</button>
            <button class="btn ${selectedSemester === 2 ? 'btn-primary' : 'btn-outline'}" 
                    onclick="AssignmentsPage.selectSemester(2)">2학기</button>
            <button class="btn ${selectedSemester === 'all' ? 'btn-primary' : 'btn-outline'}" 
                    onclick="AssignmentsPage.selectSemester('all')">전체 (1·2학기 합산)</button>
          </div>
        </div>
      </div>

      <!-- 배정 액션 카드 -->
      <div class="card" style="margin-bottom: var(--space-6);">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
          <div style="display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;">
            <h3 class="card-title">⚡ ${selectedSemester}학기 배정 작업</h3>
            <span class="tag tag-gold" title="환경설정에서 학기별 기준 변경 가능">기준: ${priorityLabel}</span>
          </div>
          <span class="tag tag-blue">${assignmentCount}건 배정됨</span>
        </div>
        <div class="card-body">
          <div style="display: flex; gap: var(--space-3); flex-wrap: wrap; align-items: center;">
            <button class="btn btn-primary" onclick="AssignmentsPage.runAutoAssign()">
              🤖 자동 배정 실행
            </button>
            <button class="btn btn-secondary" onclick="AssignmentsPage.exportToXlsx()">
              📥 엑셀 배정표 내보내기
            </button>
            <button class="btn btn-secondary" onclick="AssignmentsPage.showSwapModal()">
              🔄 교사 교체 (맞바꾸기)
            </button>
            <button class="btn btn-secondary" onclick="AssignmentsPage.showAddModal()">
              ➕ 1회 추가
            </button>
            <button class="btn btn-secondary" onclick="AssignmentsPage.showRemoveModal()">
              ➖ 1회 삭제
            </button>
            ${selectedSemester === 1 ? `
              <button class="btn btn-outline" onclick="AssignmentsPage.toggleS1ManualMode()" title="1학기 지도 횟수를 수동으로 직접 설정/조정합니다">
                ${showS1ManualMode ? '📋 배정 일정 보기' : '📝 1학기 수동 횟수 편집'}
              </button>
            ` : ''}
            ${snapshotCount > 0 ? `
              <button class="btn btn-outline" onclick="AssignmentsPage.undoAssignment()" title="직전 배정 상태로 복원">
                ↩️ 되돌리기 (${snapshotCount})
              </button>
            ` : ''}
            ${assignmentCount > 0 ? `
              <button class="btn btn-danger" onclick="AssignmentsPage.clearAssignments()">
                🗑️ 배정 초기화
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <!-- 1학기 자료가 없거나 수동 모드 활성화 시: 교사별 1학기 지도 횟수 수동 입력 카드 -->
      ${selectedSemester === 1 && (assignmentCount === 0 || showS1ManualMode) ? renderSemester1ManualSection(teachers, assignments, excludedTeachers) : ''}

      <!-- 교사별 배정 현황 및 개인 배정표 조회 -->
      ${assignmentCount > 0 ? renderSummary(teachers, teacherCounts, excludedTeachers, semAssignments, settings) : (
        selectedSemester !== 1 ? `
          <div class="empty-state">
            <div class="empty-icon">📋</div>
            <h3 class="empty-title">${selectedSemester}학기 배정 내역이 없습니다</h3>
            <p class="empty-desc">"자동 배정 실행" 버튼을 클릭하여 공평 자동 배정을 시작하세요.</p>
          </div>
        ` : ''
      )}
    `;
  }

  function renderSummary(teachers, teacherCounts, excludedTeachers, semAssignments, settings) {
    const excludedIds = new Set((excludedTeachers || []).map(t => t.id));
    const activeTeachers = teachers.filter(t => {
      if (excludedIds.has(t.id)) return false;
      if (t.excludeFromDuty) return false;
      if (selectedSemester === 1 && !t.semester1Active) return false;
      if (selectedSemester === 2 && !t.semester2Active) return false;
      if (t.status === 'leave') return false;
      return true;
    });

    const counts = activeTeachers.map(t => teacherCounts[t.id] || 0);
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    const minCount = counts.length > 0 ? Math.min(...counts) : 0;

    // 개인 조회 대상 교사
    if (!selectedPersonalTeacherId && activeTeachers.length > 0) {
      selectedPersonalTeacherId = activeTeachers[0].id;
    }
    const currentTeacher = teachers.find(t => t.id === selectedPersonalTeacherId) || activeTeachers[0];

    // 선택된 교사의 상세 일정
    const personalDuties = [];
    if (currentTeacher) {
      Object.entries(semAssignments).forEach(([dateStr, list]) => {
        const found = list.find(a => a.teacherId === currentTeacher.id);
        if (found) {
          const date = DateUtils.parseDate(dateStr);
          const dayName = date ? DateUtils.getDayName(date) : '';
          personalDuties.push({ dateStr, dayName, locationName: found.locationName });
        }
      });
      personalDuties.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
    }

    const unavailList = currentTeacher && currentTeacher.unavailableDays 
      ? Object.entries(currentTeacher.unavailableDays).filter(([, v]) => v).map(([k]) => k).join(', ')
      : '없음';

    return `
      <!-- 전체 현황 요약 카드 -->
      <div class="card" style="margin-bottom: var(--space-6);">
        <div class="card-header">
          <h3 class="card-title">📊 전체 교사 배정 현황</h3>
          <div>
            <span class="tag tag-green">최소 ${minCount}회</span>
            <span class="tag tag-blue" style="margin-left: 4px;">최대 ${maxCount}회</span>
            <span class="tag ${maxCount - minCount <= 1 ? 'tag-green' : 'tag-red'}" style="margin-left: 4px;">
              편차 ${maxCount - minCount}회
            </span>
          </div>
        </div>
        <div class="card-body">
          <div class="assignment-summary">
            ${activeTeachers
              .sort((a, b) => (teacherCounts[b.id] || 0) - (teacherCounts[a.id] || 0))
              .map(t => {
                const count = teacherCounts[t.id] || 0;
                const isMax = count === maxCount && maxCount > minCount;
                const isMin = count === minCount && maxCount > minCount;
                const isSelected = t.id === selectedPersonalTeacherId;
                return `
                  <div class="assignment-teacher-card" 
                       style="${isSelected ? 'outline: 2px solid var(--accent-gold); cursor: pointer;' : 'cursor: pointer;'}${isMax ? 'border-color: var(--accent-blue);' : isMin ? 'border-color: var(--accent-gold);' : ''}"
                       onclick="AssignmentsPage.selectPersonalTeacher('${t.id}')"
                       title="클릭 시 하단에서 개인 상세 일정 조회">
                    <div>
                      <div class="assignment-teacher-name">${escapeHtml(t.name)}</div>
                      <div style="font-size: var(--text-xs); color: var(--text-tertiary);">
                        ${t.preferredDay ? `희망: ${t.preferredDay}` : ''}
                      </div>
                    </div>
                    <div class="assignment-teacher-count">${count}회</div>
                  </div>
                `;
              }).join('')}
          </div>
        </div>
      </div>

      <!-- 교사별 개인 배정 일정 조회 및 개인표 인쇄 카드 -->
      <div class="card">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
          <div style="display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap;">
            <h3 class="card-title">👤 교사별 개인 일정 조회 & 개인 배정표 인쇄</h3>
            <select class="form-select" style="width: auto; min-width: 160px; font-weight: 600;" 
                    id="personal-select" onchange="AssignmentsPage.selectPersonalTeacher(this.value)">
              ${activeTeachers.map(t => `
                <option value="${t.id}" ${t.id === selectedPersonalTeacherId ? 'selected' : ''}>
                  ${escapeHtml(t.name)} 선생님 (${teacherCounts[t.id] || 0}회)
                </option>
              `).join('')}
            </select>
          </div>
          ${currentTeacher ? `
            <button class="btn btn-primary btn-sm" onclick="AssignmentsPage.printPersonalSlip('${currentTeacher.id}')">
              🖨️ ${escapeHtml(currentTeacher.name)} 선생님 배정표 인쇄
            </button>
          ` : ''}
        </div>
        <div class="card-body">
          ${currentTeacher ? `
            <div style="display: flex; gap: var(--space-4); margin-bottom: var(--space-4); flex-wrap: wrap; background: var(--bg-tertiary); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);">
              <span style="font-size: var(--text-sm);"><strong>교사명:</strong> ${escapeHtml(currentTeacher.name)}</span>
              <span style="font-size: var(--text-sm);"><strong>생년월일:</strong> ${currentTeacher.birthDate || '-'}</span>
              <span style="font-size: var(--text-sm);"><strong>희망요일:</strong> ${currentTeacher.preferredDay || '없음'}</span>
              <span style="font-size: var(--text-sm);"><strong>불가요일:</strong> ${unavailList || '없음'}</span>
              <span style="font-size: var(--text-sm); color: var(--accent-gold);"><strong>${selectedSemester}학기 배정:</strong> 총 ${personalDuties.length}회</span>
            </div>

            ${personalDuties.length > 0 ? `
              <div class="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style="width: 60px;">순번</th>
                      <th>지도 일자</th>
                      <th>요일</th>
                      <th>감독 장소</th>
                      <th style="width: 120px;">관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${personalDuties.map((d, i) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td><strong>${d.dateStr}</strong></td>
                        <td><span class="tag tag-blue">${d.dayName}요일</span></td>
                        <td><span class="tag tag-gold">${escapeHtml(d.locationName)}</span></td>
                        <td>
                          <button class="btn btn-outline btn-sm" onclick="CalendarPage.showQuickSwap('${d.dateStr}', '${currentTeacher.id}', '')">
                            교체
                          </button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : `
              <p style="color: var(--text-tertiary); text-align: center; padding: var(--space-6);">배정된 일정이 없습니다.</p>
            `}
          ` : `
            <p style="color: var(--text-tertiary); text-align: center; padding: var(--space-6);">교사를 선택해주세요.</p>
          `}
        </div>
      </div>
    `;
  }

  /**
   * 1학기 교사별 지도 횟수 수동 입력 섹션
   */
  function renderSemester1ManualSection(teachers, assignments, excludedTeachers) {
    const excludedIds = new Set((excludedTeachers || []).map(t => t.id));
    const manualCounts = assignments?.semester1ManualCounts || {};

    let totalEntered = 0;
    let activeTeachersCount = 0;

    teachers.forEach(t => {
      const val = manualCounts[t.id] !== undefined 
        ? Number(manualCounts[t.id]) 
        : (t.semester1Count !== undefined ? Number(t.semester1Count) : 0);
      if (t.semester1Active) {
        totalEntered += val;
        activeTeachersCount++;
      }
    });

    const avg = activeTeachersCount > 0 ? (totalEntered / activeTeachersCount).toFixed(1) : 0;

    return `
      <div class="card" style="margin-bottom: var(--space-6); border: 2px solid var(--accent-gold);">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-3); background: rgba(245, 158, 11, 0.05);">
          <div>
            <div style="display: flex; align-items: center; gap: var(--space-2);">
              <h3 class="card-title" style="color: var(--accent-gold); margin: 0;">📝 1학기 교사별 지도 횟수 수동 설정</h3>
              <span class="tag tag-gold">총 ${totalEntered}회 (재직 교사 평균 ${avg}회)</span>
            </div>
            <p style="font-size: var(--text-xs); color: var(--text-secondary); margin-top: 4px; margin-bottom: 0;">
              1학기 상세 배정 파일이 없는 경우, 각 교사의 1학기 실제 질서지도 횟수를 입력하시면 <strong>2학기 배정 보정(+1 우선 배정)</strong> 및 <strong>전체(1·2학기 합산) 시수 비교</strong>에 자동 반영됩니다.
            </p>
          </div>
          <button class="btn btn-primary" onclick="AssignmentsPage.saveSemester1ManualCounts()" style="font-weight: 700;">
            💾 1학기 지도 횟수 저장
          </button>
        </div>
        <div class="card-body">
          <div style="display: flex; gap: var(--space-3); margin-bottom: var(--space-4); align-items: center; background: var(--bg-tertiary); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); flex-wrap: wrap;">
            <span style="font-size: var(--text-sm); font-weight: 600;">⚡ 빠른 일괄 설정:</span>
            <input type="number" id="batch-s1-count" class="form-input" style="width: 80px; text-align: center; font-weight: 700;" value="10" min="0" max="100"> 회
            <button class="btn btn-outline btn-sm" onclick="AssignmentsPage.applyBatchS1Count()">1학기 재직자 일괄 적용</button>
            <button class="btn btn-outline btn-sm" onclick="AssignmentsPage.resetS1Count()">0회로 초기화</button>
            <span style="font-size: var(--text-xs); color: var(--text-tertiary); margin-left: auto;">
              * 값을 수정한 뒤 반드시 [💾 1학기 지도 횟수 저장] 버튼을 눌러야 반영됩니다.
            </span>
          </div>

          <div class="table-container" style="max-height: 480px; overflow-y: auto;">
            <table>
              <thead>
                <tr>
                  <th style="width: 50px;">#</th>
                  <th>교사 성명</th>
                  <th>생년월일</th>
                  <th>1학기 재직</th>
                  <th>희망 요일</th>
                  <th>구분</th>
                  <th style="width: 140px; text-align: center;">1학기 지도 횟수</th>
                </tr>
              </thead>
              <tbody>
                ${teachers.map((t, idx) => {
                  const isExcluded = excludedIds.has(t.id) || t.excludeFromDuty;
                  const currentCount = manualCounts[t.id] !== undefined 
                    ? manualCounts[t.id] 
                    : (t.semester1Count !== undefined ? t.semester1Count : 0);
                  return `
                    <tr style="${!t.semester1Active ? 'opacity: 0.55; background: rgba(0,0,0,0.02);' : ''}">
                      <td>${t.seq || (idx + 1)}</td>
                      <td><strong>${escapeHtml(t.name)}</strong></td>
                      <td>${t.birthDate || '-'}</td>
                      <td>${t.semester1Active ? '<span class="tag tag-green">재직</span>' : '<span class="tag tag-gray">미재직</span>'}</td>
                      <td>${t.preferredDay ? `<span class="tag tag-blue">${t.preferredDay}</span>` : '<span style="color: var(--text-tertiary);">-</span>'}</td>
                      <td>
                        ${t.excludeFromDuty ? '<span class="tag tag-red">비희망</span>' : ''}
                        ${excludedIds.has(t.id) ? '<span class="tag tag-purple">제외교사</span>' : ''}
                        ${!t.excludeFromDuty && !excludedIds.has(t.id) ? '<span class="tag tag-gray">일반</span>' : ''}
                      </td>
                      <td style="text-align: center;">
                        <div style="display: flex; align-items: center; justify-content: center; gap: 4px;">
                          <input type="number" min="0" max="150" class="form-input s1-manual-input"
                                 data-id="${t.id}"
                                 data-active="${t.semester1Active !== false}"
                                 data-excluded="${isExcluded}"
                                 value="${currentCount}"
                                 style="width: 75px; text-align: center; font-weight: 700; font-size: var(--text-sm);">
                          <span style="font-size: var(--text-xs); color: var(--text-secondary);">회</span>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 전체 (1·2학기 합산) 종합 뷰 렌더링
   */
  function renderAllSemestersView(teachers, settings, assignments, excludedDates, excludedTeachers) {
    const sem1 = assignments?.semester1 || {};
    const sem2 = assignments?.semester2 || {};
    const s1DetailCount = Object.values(sem1).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s2DetailCount = Object.values(sem2).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s1ManualCounts = assignments?.semester1ManualCounts || {};

    const excludedIds = new Set((excludedTeachers || []).map(t => t.id));

    // 1학기/2학기 교사별 횟수 계산
    const s1DetailedMap = AssignmentEngine.countTeacherAssignments(sem1);
    const s2DetailedMap = AssignmentEngine.countTeacherAssignments(sem2);

    const s1IsManual = s1DetailCount === 0;
    const countsMap = {};
    let totalDutiesAll = 0;
    let s1Total = 0;
    let s2Total = 0;

    teachers.forEach(t => {
      let c1 = 0;
      if (!s1IsManual) {
        c1 = s1DetailedMap[t.id] || 0;
      } else {
        c1 = s1ManualCounts[t.id] !== undefined ? Number(s1ManualCounts[t.id]) : (Number(t.semester1Count) || 0);
      }
      const c2 = s2DetailedMap[t.id] || 0;
      const total = c1 + c2;

      s1Total += c1;
      s2Total += c2;
      totalDutiesAll += total;

      countsMap[t.id] = { c1, c2, total };
    });

    // 전체 비교 대상 교사 (휴직/완전제외 제외, 1학기 또는 2학기 재직자)
    const activeTeachers = teachers.filter(t => {
      if (excludedIds.has(t.id)) return false;
      if (t.excludeFromDuty) return false;
      if (t.status === 'leave') return false;
      return (t.semester1Active || t.semester2Active);
    });

    const activeTotals = activeTeachers.map(t => countsMap[t.id].total);
    const maxTotal = activeTotals.length > 0 ? Math.max(...activeTotals) : 0;
    const minTotal = activeTotals.length > 0 ? Math.min(...activeTotals) : 0;
    const diffTotal = maxTotal - minTotal;
    const avgTotal = activeTotals.length > 0 ? (activeTotals.reduce((s, v) => s + v, 0) / activeTotals.length).toFixed(1) : 0;

    // 개인 조회 대상 교사
    if (!selectedPersonalTeacherId && activeTeachers.length > 0) {
      selectedPersonalTeacherId = activeTeachers[0].id;
    }
    const currentTeacher = teachers.find(t => t.id === selectedPersonalTeacherId) || activeTeachers[0];

    // 선택된 교사의 상세 일정 수집 (1학기 상세 + 2학기 상세)
    const personalDuties = [];
    if (currentTeacher) {
      if (s1DetailCount > 0) {
        Object.entries(sem1).forEach(([dateStr, list]) => {
          const found = list.find(a => a.teacherId === currentTeacher.id);
          if (found) {
            const date = DateUtils.parseDate(dateStr);
            const dayName = date ? DateUtils.getDayName(date) : '';
            personalDuties.push({ dateStr, dayName, locationName: found.locationName, semester: 1 });
          }
        });
      }
      if (s2DetailCount > 0) {
        Object.entries(sem2).forEach(([dateStr, list]) => {
          const found = list.find(a => a.teacherId === currentTeacher.id);
          if (found) {
            const date = DateUtils.parseDate(dateStr);
            const dayName = date ? DateUtils.getDayName(date) : '';
            personalDuties.push({ dateStr, dayName, locationName: found.locationName, semester: 2 });
          }
        });
      }
      personalDuties.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
    }

    const currentTeacherCounts = currentTeacher ? countsMap[currentTeacher.id] : { c1: 0, c2: 0, total: 0 };

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">배정 관리</h1>
          <p class="page-description">질서지도 배정을 자동 또는 수동으로 관리하고 엑셀/인쇄로 출력합니다</p>
        </div>
        <div class="page-actions">
          <div class="btn-group">
            <button class="btn btn-outline" onclick="AssignmentsPage.selectSemester(1)">1학기</button>
            <button class="btn btn-outline" onclick="AssignmentsPage.selectSemester(2)">2학기</button>
            <button class="btn btn-primary" onclick="AssignmentsPage.selectSemester('all')">전체 (1·2학기 합산)</button>
          </div>
        </div>
      </div>

      <!-- 연간 전체 배정 작업 카드 -->
      <div class="card" style="margin-bottom: var(--space-6);">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
          <div style="display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap;">
            <h3 class="card-title">📊 연간 전체(1·2학기 합산) 질서지도 현황</h3>
            <span class="tag ${s1IsManual ? 'tag-gold' : 'tag-blue'}">1학기: ${s1IsManual ? `수동입력 (${s1Total}건)` : `배정 (${s1Total}건)`}</span>
            <span class="tag ${s2DetailCount > 0 ? 'tag-blue' : 'tag-gray'}">2학기: ${s2DetailCount > 0 ? `배정 (${s2Total}건)` : '미배정'}</span>
            <span class="tag tag-green">연간 총 ${totalDutiesAll}건</span>
          </div>
          <div style="display: flex; gap: var(--space-2);">
            <button class="btn btn-primary btn-sm" onclick="AssignmentsPage.exportToXlsx()">
              📥 연간 종합 엑셀 내보내기
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AssignmentsPage.printAllTeachersSummary()">
              🖨️ 연간 통계 A4 인쇄
            </button>
          </div>
        </div>
        <div class="card-body" style="padding-top: var(--space-3); padding-bottom: var(--space-3);">
          <p style="font-size: var(--text-xs); color: var(--text-secondary); margin: 0;">
            ※ 개별 학기 자동 배정 및 교체/추가/삭제 작업은 상단의 [1학기] 또는 [2학기] 탭에서 수행하실 수 있습니다.
            ${s1IsManual ? '<br>※ 현재 1학기 자료는 <strong>교사별 수동 입력 지도 횟수</strong>가 반영되어 있습니다. (1학기 탭에서 수정 가능)' : ''}
          </p>
        </div>
      </div>

      <!-- 연간 교사별 종합 통계 카드 -->
      <div class="card" style="margin-bottom: var(--space-6);">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
          <h3 class="card-title">👥 교사별 연간 시수 집계표</h3>
          <div>
            <span class="tag tag-green">최소 ${minTotal}회</span>
            <span class="tag tag-blue" style="margin-left: 4px;">최대 ${maxTotal}회</span>
            <span class="tag ${diffTotal <= 1 ? 'tag-green' : 'tag-red'}" style="margin-left: 4px;">
              연간 편차 ${diffTotal}회 (${diffTotal <= 1 ? '완벽 균형' : '조정 필요'})
            </span>
            <span class="tag tag-gray" style="margin-left: 4px;">평균 ${avgTotal}회</span>
          </div>
        </div>
        <div class="card-body">
          <div class="table-container" style="max-height: 520px; overflow-y: auto;">
            <table>
              <thead>
                <tr>
                  <th style="width: 50px;">#</th>
                  <th>성명</th>
                  <th>생년월일</th>
                  <th>1학기 재직</th>
                  <th>2학기 재직</th>
                  <th>희망요일</th>
                  <th style="text-align: center; width: 110px;">1학기 지도</th>
                  <th style="text-align: center; width: 110px;">2학기 지도</th>
                  <th style="text-align: center; width: 120px; background-color: var(--bg-tertiary); background-image: linear-gradient(rgba(59, 130, 246, 0.15), rgba(59, 130, 246, 0.15));">연간 총 지도</th>
                  <th style="width: 90px; text-align: center;">상태</th>
                </tr>
              </thead>
              <tbody>
                ${activeTeachers
                  .sort((a, b) => countsMap[b.id].total - countsMap[a.id].total || (a.name || '').localeCompare(b.name || '', 'ko'))
                  .map((t, idx) => {
                    const c = countsMap[t.id];
                    const isMax = c.total === maxTotal && maxTotal > minTotal;
                    const isMin = c.total === minTotal && maxTotal > minTotal;
                    const isSelected = t.id === selectedPersonalTeacherId;
                    return `
                      <tr style="${isSelected ? 'background: var(--bg-hover); outline: 1px solid var(--accent-gold);' : ''}; cursor: pointer;"
                          onclick="AssignmentsPage.selectPersonalTeacher('${t.id}')"
                          title="클릭 시 하단에서 개인 상세 일정 확인">
                        <td>${idx + 1}</td>
                        <td><strong>${escapeHtml(t.name)}</strong></td>
                        <td>${t.birthDate || '-'}</td>
                        <td>${t.semester1Active ? '<span class="tag tag-green">재직</span>' : '<span class="tag tag-gray">미재직</span>'}</td>
                        <td>${t.semester2Active ? '<span class="tag tag-green">재직</span>' : '<span class="tag tag-gray">미재직</span>'}</td>
                        <td>${t.preferredDay ? `<span class="tag tag-blue">${t.preferredDay}</span>` : '<span style="color: var(--text-tertiary);">-</span>'}</td>
                        <td style="text-align: center;">
                          ${c.c1}회 ${s1IsManual ? '<span class="tag tag-gold tag-xs" style="font-size: 10px; padding: 1px 4px;">수동</span>' : ''}
                        </td>
                        <td style="text-align: center;">${c.c2}회</td>
                        <td style="text-align: center; font-weight: 700; font-size: 1.05rem; background: rgba(59, 130, 246, 0.05); color: var(--accent-gold);">
                          ${c.total}회
                        </td>
                        <td style="text-align: center;">
                          ${isMax ? '<span class="tag tag-blue">최다</span>' : (isMin ? '<span class="tag tag-gold">최소</span>' : '<span class="tag tag-green">균형</span>')}
                        </td>
                      </tr>
                    `;
                  }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 개인별 연간 배정 일정 조회 및 개인표 인쇄 카드 -->
      <div class="card">
        <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
          <div style="display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap;">
            <h3 class="card-title">👤 교사별 연간 개인 일정 조회 & 개인 배정표 인쇄</h3>
            <select class="form-select" style="width: auto; min-width: 180px; font-weight: 600;" 
                    id="personal-select-all" onchange="AssignmentsPage.selectPersonalTeacher(this.value)">
              ${activeTeachers.map(t => `
                <option value="${t.id}" ${t.id === selectedPersonalTeacherId ? 'selected' : ''}>
                  ${escapeHtml(t.name)} 선생님 (연간 ${countsMap[t.id]?.total || 0}회)
                </option>
              `).join('')}
            </select>
          </div>
          ${currentTeacher ? `
            <button class="btn btn-primary btn-sm" onclick="AssignmentsPage.printPersonalSlip('${currentTeacher.id}')">
              🖨️ ${escapeHtml(currentTeacher.name)} 선생님 연간 배정표 인쇄
            </button>
          ` : ''}
        </div>
        <div class="card-body">
          ${currentTeacher ? `
            <div style="display: flex; gap: var(--space-4); margin-bottom: var(--space-4); flex-wrap: wrap; background: var(--bg-tertiary); padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);">
              <span style="font-size: var(--text-sm);"><strong>교사명:</strong> ${escapeHtml(currentTeacher.name)}</span>
              <span style="font-size: var(--text-sm);"><strong>생년월일:</strong> ${currentTeacher.birthDate || '-'}</span>
              <span style="font-size: var(--text-sm);"><strong>1학기 지도:</strong> ${currentTeacherCounts.c1}회 ${s1IsManual ? '(수동 입력)' : ''}</span>
              <span style="font-size: var(--text-sm);"><strong>2학기 지도:</strong> ${currentTeacherCounts.c2}회</span>
              <span style="font-size: var(--text-sm); color: var(--accent-gold); font-weight: 700;"><strong>연간 총 지도:</strong> ${currentTeacherCounts.total}회</span>
            </div>

            ${s1IsManual ? `
              <div style="margin-bottom: var(--space-3); font-size: var(--text-xs); padding: 8px 12px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius-sm); color: #d97706;">
                ℹ️ 1학기는 상세 일자표 없이 <strong>수동 입력 횟수(${currentTeacherCounts.c1}회)</strong>로 통계에 합산되었습니다. 아래 표에는 2학기 상세 일정이 표시됩니다.
              </div>
            ` : ''}

            ${personalDuties.length > 0 ? `
              <div class="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style="width: 50px;">순번</th>
                      <th style="width: 80px;">학기</th>
                      <th>지도 일자</th>
                      <th>요일</th>
                      <th>감독 장소</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${personalDuties.map((d, i) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td><span class="tag ${d.semester === 1 ? 'tag-blue' : 'tag-gold'}">${d.semester}학기</span></td>
                        <td><strong>${d.dateStr}</strong></td>
                        <td><span class="tag tag-gray">${d.dayName}요일</span></td>
                        <td><span class="tag tag-purple">${escapeHtml(d.locationName)}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : `
              <p style="color: var(--text-tertiary); text-align: center; padding: var(--space-6);">배정된 상세 일정이 없습니다.</p>
            `}
          ` : `
            <p style="color: var(--text-tertiary); text-align: center; padding: var(--space-6);">교사를 선택해주세요.</p>
          `}
        </div>
      </div>
    `;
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

  function selectSemester(sem) {
    selectedSemester = sem;
    App.navigate('assignments');
  }

  function selectPersonalTeacher(teacherId) {
    selectedPersonalTeacherId = teacherId;
    App.navigate('assignments');
  }

  async function runAutoAssign() {
    const teachers = await App.loadData('teachers') || [];
    const settings = await App.loadData('settings');
    const excludedDates = await App.loadData('excludedDates') || [];
    const excludedTeachers = await App.loadData('excludedTeachers') || [];
    const existingAssignments = await App.loadData('assignments');

    if (!settings?.semester1?.startDate && selectedSemester === 1) {
      Toast.show('1학기 시작일과 종료일을 환경설정에서 먼저 설정해주세요.', 'warning');
      return;
    }
    if (!settings?.semester2?.startDate && selectedSemester === 2) {
      Toast.show('2학기 시작일과 종료일을 환경설정에서 먼저 설정해주세요.', 'warning');
      return;
    }
    if ((settings?.locations || []).length === 0) {
      Toast.show('감독 장소를 환경설정에서 먼저 설정해주세요.', 'warning');
      return;
    }
    if (teachers.length === 0) {
      Toast.show('교사 명단을 먼저 등록해주세요.', 'warning');
      return;
    }

    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const existing = existingAssignments?.[semKey] || {};
    const existingCount = Object.values(existing).reduce((sum, arr) => sum + arr.length, 0);
    
    if (existingCount > 0) {
      const confirmed = await Modal.confirm(
        '자동 배정 실행',
        `기존 ${selectedSemester}학기 배정(${existingCount}건)이 모두 초기화됩니다. 계속하시겠습니까?`
      );
      if (!confirmed) return;
    }

    Toast.show('공평 자동 배정을 실행 중입니다...', 'info');

    const result = AssignmentEngine.autoAssign({
      teachers,
      settings,
      excludedDates,
      excludedTeachers,
      semester: selectedSemester,
      existingAssignments
    });

    if (result.errors && result.errors.length > 0) {
      result.errors.forEach(err => Toast.show(err, 'warning', 5000));
    }

    const assignments = existingAssignments || { semester1: {}, semester2: {} };
    await saveSnapshot(`${selectedSemester}학기 자동 배정 실행 전`);
    assignments[semKey] = result.assignments;
    await App.saveData('assignments', assignments);

    if (result.summary) {
      const totalAssigned = Object.values(result.assignments).reduce((sum, arr) => sum + arr.length, 0);
      Toast.show(
        `${selectedSemester}학기 배정 완료: ${totalAssigned}건 [${result.summary.priorityLabel}] (최소 ${result.summary.minCount}~최대 ${result.summary.maxCount}회)`,
        'success', 5000
      );
    }

    App.navigate('assignments');
  }

  /**
   * 엑셀 배정표 내보내기 (일자별 배정표 + 교사별 배정 현황 2개 시트 또는 연간 종합)
   */
  async function exportToXlsx() {
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const settings = await App.loadData('settings');
    const teachers = await App.loadData('teachers') || [];

    if (selectedSemester === 'all') {
      return exportAllToXlsx(teachers, settings, assignments);
    }

    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[semKey] || {};
    const locations = settings?.locations || [];

    const dates = Object.keys(semAssignments).sort();
    if (dates.length === 0) {
      Toast.show('내보낼 배정 데이터가 없습니다. 먼저 자동 배정을 실행해주세요.', 'warning');
      return;
    }

    // 시트 1: 일자별 배정표 (날짜, 요일, 장소1, 장소2, ...)
    const locationNames = locations.map(l => l.name || l);
    const sheet1Header = ['날짜', '요일', ...locationNames];
    const sheet1Data = [sheet1Header];

    dates.forEach(dateStr => {
      const date = DateUtils.parseDate(dateStr);
      const dayName = date ? DateUtils.getDayName(date) : '';
      const dayList = semAssignments[dateStr] || [];
      const row = [dateStr, `${dayName}요일`];

      locations.forEach(loc => {
        const locId = loc.id || loc.name || loc;
        const locName = loc.name || loc;
        const matched = dayList.find(a => (a.locationId === locId || a.locationName === locName));
        row.push(matched ? matched.teacherName : '');
      });

      sheet1Data.push(row);
    });

    // 시트 2: 교사별 배정 현황 (순번, 성명, 생년월일, 희망요일, 배정횟수, 배정일자 목록)
    const sheet2Header = ['순번', '성명', '생년월일', '희망요일', '배정횟수', '배정일자(장소) 상세 목록'];
    const sheet2Data = [sheet2Header];

    teachers.forEach((t, idx) => {
      const duties = [];
      dates.forEach(dateStr => {
        const dayList = semAssignments[dateStr] || [];
        const matched = dayList.find(a => a.teacherId === t.id);
        if (matched) {
          const date = DateUtils.parseDate(dateStr);
          const dayName = date ? DateUtils.getDayName(date) : '';
          duties.push(`${dateStr}(${dayName}, ${matched.locationName})`);
        }
      });

      sheet2Data.push([
        t.seq || (idx + 1),
        t.name,
        t.birthDate || '',
        t.preferredDay || '',
        duties.length,
        duties.join(', ')
      ]);
    });

    const sheets = [
      { name: `${selectedSemester}학기 일자별 배정표`, data: sheet1Data },
      { name: `${selectedSemester}학기 교사별 통계`, data: sheet2Data }
    ];

    const schoolName = settings?.schoolName || '꼼런치';
    const defaultName = `${schoolName}_${App.getSchoolYear()}학년도_${selectedSemester}학기_질서지도배정표.xlsx`;
    
    const result = await window.api.exportXlsx(sheets, defaultName);
    if (result.success) {
      Toast.show(`배정표 엑셀 파일이 성공적으로 저장되었습니다.`, 'success');
    } else if (!result.canceled) {
      Toast.show(result.error || '엑셀 내보내기 실패', 'error');
    }
  }

  /**
   * 연간 전체 종합 배정 통계 엑셀 내보내기
   */
  async function exportAllToXlsx(teachers, settings, assignments) {
    const sem1 = assignments?.semester1 || {};
    const sem2 = assignments?.semester2 || {};
    const s1DetailCount = Object.values(sem1).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s2DetailCount = Object.values(sem2).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s1ManualCounts = assignments?.semester1ManualCounts || {};

    const s1DetailedMap = AssignmentEngine.countTeacherAssignments(sem1);
    const s2DetailedMap = AssignmentEngine.countTeacherAssignments(sem2);
    const s1IsManual = s1DetailCount === 0;

    const sheet1Header = [
      '순번', '성명', '생년월일', '1학기재직', '2학기재직', '희망요일',
      `1학기 지도횟수(${s1IsManual ? '수동입력' : '상세배정'})`,
      `2학기 지도횟수(${s2DetailCount > 0 ? '상세배정' : '미배정'})`,
      '연간 총 지도횟수',
      '편차 상태'
    ];
    const sheet1Data = [sheet1Header];

    const activeCounts = [];

    teachers.forEach((t, idx) => {
      const c1 = !s1IsManual 
        ? (s1DetailedMap[t.id] || 0) 
        : (s1ManualCounts[t.id] !== undefined ? Number(s1ManualCounts[t.id]) : (Number(t.semester1Count) || 0));
      const c2 = s2DetailedMap[t.id] || 0;
      const total = c1 + c2;

      if (t.semester1Active || t.semester2Active) {
        activeCounts.push(total);
      }

      sheet1Data.push([
        t.seq || (idx + 1),
        t.name,
        t.birthDate || '',
        t.semester1Active ? '재직' : '미재직',
        t.semester2Active ? '재직' : '미재직',
        t.preferredDay || '',
        c1,
        c2,
        total,
        ''
      ]);
    });

    const maxCount = activeCounts.length > 0 ? Math.max(...activeCounts) : 0;
    const minCount = activeCounts.length > 0 ? Math.min(...activeCounts) : 0;

    for (let i = 1; i < sheet1Data.length; i++) {
      const total = sheet1Data[i][8];
      let status = '균형';
      if (total === maxCount && maxCount > minCount) status = '최다 배정';
      else if (total === minCount && maxCount > minCount) status = '최소 배정';
      sheet1Data[i][9] = status;
    }

    const sheets = [
      { name: '연간 전체 교사별 배정 종합', data: sheet1Data }
    ];

    function buildDailySheet(semAssignments, sheetTitle) {
      const locations = settings?.locations || [];
      const locationNames = locations.map(l => l.name || l);
      const dates = Object.keys(semAssignments).sort();
      const sheetData = [['날짜', '요일', ...locationNames]];

      dates.forEach(dateStr => {
        const date = DateUtils.parseDate(dateStr);
        const dayName = date ? DateUtils.getDayName(date) : '';
        const dayList = semAssignments[dateStr] || [];
        const row = [dateStr, `${dayName}요일`];

        locations.forEach(loc => {
          const locId = loc.id || loc.name || loc;
          const locName = loc.name || loc;
          const matched = dayList.find(a => (a.locationId === locId || a.locationName === locName));
          row.push(matched ? matched.teacherName : '');
        });
        sheetData.push(row);
      });
      return { name: sheetTitle, data: sheetData };
    }

    if (s1DetailCount > 0) {
      sheets.push(buildDailySheet(sem1, '1학기 일자별 배정표'));
    }
    if (s2DetailCount > 0) {
      sheets.push(buildDailySheet(sem2, '2학기 일자별 배정표'));
    }

    const schoolName = settings?.schoolName || '꼼런치';
    const defaultName = `${schoolName}_${App.getSchoolYear()}학년도_연간_질서지도배정_종합통계.xlsx`;

    const result = await window.api.exportXlsx(sheets, defaultName);
    if (result.success) {
      Toast.show('연간 전체 배정 통계 엑셀 파일이 저장되었습니다.', 'success');
    } else if (!result.canceled) {
      Toast.show(result.error || '엑셀 내보내기 실패', 'error');
    }
  }

  /**
   * 개인별 배정표 미리보기 및 단독 인쇄
   */
  async function printPersonalSlip(teacherId) {
    const teachers = await App.loadData('teachers') || [];
    const teacher = teachers.find(t => t.id === teacherId);
    if (!teacher) return;

    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const settings = await App.loadData('settings');

    if (selectedSemester === 'all') {
      return printPersonalSlipAll(teacher, teachers, settings, assignments);
    }

    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[semKey] || {};

    const duties = [];
    Object.entries(semAssignments).forEach(([dateStr, list]) => {
      const found = list.find(a => a.teacherId === teacher.id);
      if (found) {
        const date = DateUtils.parseDate(dateStr);
        const dayName = date ? DateUtils.getDayName(date) : '';
        duties.push({ dateStr, dayName, locationName: found.locationName });
      }
    });
    duties.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    const schoolName = settings?.schoolName || '학교';
    const year = App.getSchoolYear();

    Modal.show({
      title: `${teacher.name} 선생님 개인 배정표`,
      content: `
        <div id="printable-personal-slip" style="background: white; color: #111; padding: var(--space-5); border: 2px solid #333; border-radius: var(--radius-md);">
          <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 12px; margin-bottom: 16px;">
            <h2 style="margin: 0; font-size: 1.25rem; font-weight: 700; color: #111;">${escapeHtml(schoolName)} 급식 질서지도 일정 안내</h2>
            <p style="margin: 4px 0 0; font-size: 0.875rem; color: #555;">${year}학년도 ${selectedSemester}학기</p>
          </div>

          <table style="width: 100%; margin-bottom: 16px; border-collapse: collapse;">
            <tr>
              <th style="border: 1px solid #999; padding: 6px; background: #f1f5f9; width: 90px; text-align: center;">성 명</th>
              <td style="border: 1px solid #999; padding: 6px 12px; font-weight: bold; font-size: 1.05rem;">${escapeHtml(teacher.name)} 선생님</td>
              <th style="border: 1px solid #999; padding: 6px; background: #f1f5f9; width: 90px; text-align: center;">배정 횟수</th>
              <td style="border: 1px solid #999; padding: 6px 12px; font-weight: bold; color: #0284c7;">총 ${duties.length}회</td>
            </tr>
          </table>

          <h4 style="margin: 10px 0 6px; font-size: 0.875rem; font-weight: 600; color: #333;">■ 상세 지도 일정</h4>
          ${duties.length > 0 ? `
            <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 0.85rem;">
              <thead>
                <tr style="background: #e2e8f0;">
                  <th style="border: 1px solid #999; padding: 6px; width: 50px;">순번</th>
                  <th style="border: 1px solid #999; padding: 6px;">지도 일자</th>
                  <th style="border: 1px solid #999; padding: 6px; width: 70px;">요일</th>
                  <th style="border: 1px solid #999; padding: 6px;">감독 장소</th>
                </tr>
              </thead>
              <tbody>
                ${duties.map((d, i) => `
                  <tr>
                    <td style="border: 1px solid #999; padding: 6px;">${i + 1}</td>
                    <td style="border: 1px solid #999; padding: 6px; font-weight: 600;">${d.dateStr}</td>
                    <td style="border: 1px solid #999; padding: 6px;">${d.dayName}요일</td>
                    <td style="border: 1px solid #999; padding: 6px; font-weight: 600; color: #0f172a;">${escapeHtml(d.locationName)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : `
            <p style="text-align: center; color: #666; padding: 20px;">배정된 일정이 없습니다.</p>
          `}

          <div style="margin-top: 20px; font-size: 0.75rem; color: #666; display: flex; justify-content: space-between;">
            <span>* 부득이한 사정으로 활동이 어려울 시 교체 신청을 진행해 주세요.</span>
            <span>출력일시: ${new Date().toLocaleDateString('ko-KR')}</span>
          </div>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">닫기</button>
        <button class="btn btn-primary" onclick="PrintView.executePrintArea(document.getElementById('printable-personal-slip').outerHTML)">🖨️ 개인 배정표 인쇄</button>
      `
    });
  }

  /**
   * 개인별 연간 배정표 미리보기 및 단독 인쇄
   */
  async function printPersonalSlipAll(teacher, teachers, settings, assignments) {
    const sem1 = assignments?.semester1 || {};
    const sem2 = assignments?.semester2 || {};
    const s1DetailCount = Object.values(sem1).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s2DetailCount = Object.values(sem2).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s1ManualCounts = assignments?.semester1ManualCounts || {};

    const s1DetailedMap = AssignmentEngine.countTeacherAssignments(sem1);
    const s2DetailedMap = AssignmentEngine.countTeacherAssignments(sem2);
    const s1IsManual = s1DetailCount === 0;

    const c1 = !s1IsManual 
      ? (s1DetailedMap[teacher.id] || 0) 
      : (s1ManualCounts[teacher.id] !== undefined ? Number(s1ManualCounts[teacher.id]) : (Number(teacher.semester1Count) || 0));
    const c2 = s2DetailedMap[teacher.id] || 0;
    const total = c1 + c2;

    const duties = [];
    if (s1DetailCount > 0) {
      Object.entries(sem1).forEach(([dateStr, list]) => {
        const found = list.find(a => a.teacherId === teacher.id);
        if (found) {
          const date = DateUtils.parseDate(dateStr);
          const dayName = date ? DateUtils.getDayName(date) : '';
          duties.push({ dateStr, dayName, locationName: found.locationName, sem: 1 });
        }
      });
    }
    if (s2DetailCount > 0) {
      Object.entries(sem2).forEach(([dateStr, list]) => {
        const found = list.find(a => a.teacherId === teacher.id);
        if (found) {
          const date = DateUtils.parseDate(dateStr);
          const dayName = date ? DateUtils.getDayName(date) : '';
          duties.push({ dateStr, dayName, locationName: found.locationName, sem: 2 });
        }
      });
    }
    duties.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    const schoolName = settings?.schoolName || '학교';
    const year = App.getSchoolYear();

    Modal.show({
      title: `${teacher.name} 선생님 연간 개인 배정표`,
      content: `
        <div id="printable-personal-slip" style="background: white; color: #111; padding: var(--space-5); border: 2px solid #333; border-radius: var(--radius-md);">
          <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 12px; margin-bottom: 16px;">
            <h2 style="margin: 0; font-size: 1.25rem; font-weight: 700; color: #111;">${escapeHtml(schoolName)} 급식 질서지도 연간 일정 안내</h2>
            <p style="margin: 4px 0 0; font-size: 0.875rem; color: #555;">${year}학년도 전체 (1·2학기 합산)</p>
          </div>

          <table style="width: 100%; margin-bottom: 16px; border-collapse: collapse;">
            <tr>
              <th style="border: 1px solid #999; padding: 6px; background: #f1f5f9; width: 90px; text-align: center;">성 명</th>
              <td style="border: 1px solid #999; padding: 6px 12px; font-weight: bold; font-size: 1.05rem;">${escapeHtml(teacher.name)} 선생님</td>
              <th style="border: 1px solid #999; padding: 6px; background: #f1f5f9; width: 90px; text-align: center;">연간 총 배정</th>
              <td style="border: 1px solid #999; padding: 6px 12px; font-weight: bold; color: #0284c7;">
                총 ${total}회 (1학기: ${c1}회, 2학기: ${c2}회)
              </td>
            </tr>
          </table>

          ${s1IsManual ? `
            <div style="margin-bottom: 12px; font-size: 0.8rem; color: #b45309; background: #fef3c7; padding: 6px 10px; border-radius: 4px;">
              * 1학기는 상세 일정표 없이 수동 입력(${c1}회)으로 통계에 합산되었습니다. 아래는 2학기 상세 배정 일정입니다.
            </div>
          ` : ''}

          <h4 style="margin: 10px 0 6px; font-size: 0.875rem; font-weight: 600; color: #333;">■ 상세 지도 일정 (${duties.length}건)</h4>
          ${duties.length > 0 ? `
            <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 0.85rem;">
              <thead>
                <tr style="background: #e2e8f0;">
                  <th style="border: 1px solid #999; padding: 6px; width: 45px;">순번</th>
                  <th style="border: 1px solid #999; padding: 6px; width: 65px;">학기</th>
                  <th style="border: 1px solid #999; padding: 6px;">지도 일자</th>
                  <th style="border: 1px solid #999; padding: 6px; width: 70px;">요일</th>
                  <th style="border: 1px solid #999; padding: 6px;">감독 장소</th>
                </tr>
              </thead>
              <tbody>
                ${duties.map((d, i) => `
                  <tr>
                    <td style="border: 1px solid #999; padding: 6px;">${i + 1}</td>
                    <td style="border: 1px solid #999; padding: 6px; font-weight: 600;">${d.sem}학기</td>
                    <td style="border: 1px solid #999; padding: 6px; font-weight: 600;">${d.dateStr}</td>
                    <td style="border: 1px solid #999; padding: 6px;">${d.dayName}요일</td>
                    <td style="border: 1px solid #999; padding: 6px; font-weight: 600; color: #0f172a;">${escapeHtml(d.locationName)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : `
            <p style="text-align: center; color: #666; padding: 20px;">배정된 일정이 없습니다.</p>
          `}

          <div style="margin-top: 20px; font-size: 0.75rem; color: #666; display: flex; justify-content: space-between;">
            <span>* 부득이한 사정으로 활동이 어려울 시 교체 신청을 진행해 주세요.</span>
            <span>출력일시: ${new Date().toLocaleDateString('ko-KR')}</span>
          </div>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">닫기</button>
        <button class="btn btn-primary" onclick="PrintView.executePrintArea(document.getElementById('printable-personal-slip').outerHTML)">🖨️ A4 세로 인쇄하기</button>
      `
    });
  }

  /**
   * 연간 전체 교사 통계 A4 세로 인쇄
   */
  async function printAllTeachersSummary() {
    const teachers = await App.loadData('teachers') || [];
    const settings = await App.loadData('settings');
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const excludedTeachers = await App.loadData('excludedTeachers') || [];

    const sem1 = assignments?.semester1 || {};
    const sem2 = assignments?.semester2 || {};
    const s1DetailCount = Object.values(sem1).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s2DetailCount = Object.values(sem2).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0);
    const s1ManualCounts = assignments?.semester1ManualCounts || {};

    const excludedIds = new Set((excludedTeachers || []).map(t => t.id));
    const s1DetailedMap = AssignmentEngine.countTeacherAssignments(sem1);
    const s2DetailedMap = AssignmentEngine.countTeacherAssignments(sem2);
    const s1IsManual = s1DetailCount === 0;

    const countsMap = {};
    let totalDutiesAll = 0;

    teachers.forEach(t => {
      let c1 = !s1IsManual 
        ? (s1DetailedMap[t.id] || 0) 
        : (s1ManualCounts[t.id] !== undefined ? Number(s1ManualCounts[t.id]) : (Number(t.semester1Count) || 0));
      const c2 = s2DetailedMap[t.id] || 0;
      const total = c1 + c2;
      totalDutiesAll += total;
      countsMap[t.id] = { c1, c2, total };
    });

    const activeTeachers = teachers.filter(t => {
      if (excludedIds.has(t.id)) return false;
      if (t.excludeFromDuty) return false;
      if (t.status === 'leave') return false;
      return (t.semester1Active || t.semester2Active);
    });

    const totals = activeTeachers.map(t => countsMap[t.id].total);
    const maxTotal = totals.length > 0 ? Math.max(...totals) : 0;
    const minTotal = totals.length > 0 ? Math.min(...totals) : 0;
    const diffTotal = maxTotal - minTotal;

    const schoolName = settings?.schoolName || '학교';
    const year = App.getSchoolYear();

    const content = `
      <div id="print-area" class="print-container" style="color: #000; font-family: 'Malgun Gothic', '맑은 고딕', sans-serif;">
        <div style="text-align: center; margin-bottom: 12px; border-bottom: 2px solid #000; padding-bottom: 8px;">
          <h2 style="font-size: 18pt; margin: 0; font-weight: bold; letter-spacing: -0.5px;">${escapeHtml(schoolName)} 급식 질서지도 교사별 연간 배정 통계</h2>
          <p style="font-size: 10.5pt; margin: 4px 0 0; color: #444;">${year}학년도 전체 (1·2학기 합산) ${s1IsManual ? ' [1학기: 수동입력 반영]' : ''}</p>
        </div>

        <div style="display: flex; justify-content: space-between; font-size: 9pt; margin-bottom: 8px; border: 1px solid #ccc; padding: 6px 10px; background: #f8fafc;">
          <span>총 교사: <strong>${activeTeachers.length}명</strong> (총 배정: <strong>${totalDutiesAll}건</strong>)</span>
          <span>최소 <strong>${minTotal}회</strong> | 최대 <strong>${maxTotal}회</strong> | 연간 편차: <strong style="color: ${diffTotal <= 1 ? '#16a34a' : '#dc2626'};">${diffTotal}회</strong></span>
          <span>출력일: ${new Date().toLocaleDateString('ko-KR')}</span>
        </div>

        <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 8.5pt;">
          <thead>
            <tr style="background: #e2e8f0;">
              <th style="border: 1px solid #333; padding: 4px; width: 35px;">#</th>
              <th style="border: 1px solid #333; padding: 4px; width: 75px;">성명</th>
              <th style="border: 1px solid #333; padding: 4px; width: 85px;">생년월일</th>
              <th style="border: 1px solid #333; padding: 4px; width: 55px;">1학기</th>
              <th style="border: 1px solid #333; padding: 4px; width: 55px;">2학기</th>
              <th style="border: 1px solid #333; padding: 4px; width: 65px;">희망</th>
              <th style="border: 1px solid #333; padding: 4px; width: 70px;">1학기지도</th>
              <th style="border: 1px solid #333; padding: 4px; width: 70px;">2학기지도</th>
              <th style="border: 1px solid #333; padding: 4px; width: 75px; background: #cbd5e1;">연간총합</th>
            </tr>
          </thead>
          <tbody>
            ${activeTeachers
              .sort((a, b) => countsMap[b.id].total - countsMap[a.id].total || (a.name || '').localeCompare(b.name || '', 'ko'))
              .map((t, i) => `
                <tr style="${i % 2 === 1 ? 'background: #f8fafc;' : ''}">
                  <td style="border: 1px solid #999; padding: 3px;">${i + 1}</td>
                  <td style="border: 1px solid #999; padding: 3px; font-weight: bold;">${escapeHtml(t.name)}</td>
                  <td style="border: 1px solid #999; padding: 3px;">${t.birthDate || '-'}</td>
                  <td style="border: 1px solid #999; padding: 3px;">${t.semester1Active ? '재직' : '-'}</td>
                  <td style="border: 1px solid #999; padding: 3px;">${t.semester2Active ? '재직' : '-'}</td>
                  <td style="border: 1px solid #999; padding: 3px;">${t.preferredDay || '-'}</td>
                  <td style="border: 1px solid #999; padding: 3px;">${countsMap[t.id].c1}회</td>
                  <td style="border: 1px solid #999; padding: 3px;">${countsMap[t.id].c2}회</td>
                  <td style="border: 1px solid #333; padding: 3px; font-weight: bold; background: #f1f5f9;">${countsMap[t.id].total}회</td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    `;

    PrintView.print(content, { title: `${schoolName}_연간_질서지도배정통계`, landscape: false });
  }

  /**
   * 1학기 수동 지도 횟수 저장
   */
  async function saveSemester1ManualCounts() {
    const inputs = document.querySelectorAll('.s1-manual-input');
    if (!inputs || inputs.length === 0) return;

    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    if (!assignments.semester1ManualCounts) {
      assignments.semester1ManualCounts = {};
    }

    const teachers = await App.loadData('teachers') || [];
    let updatedCount = 0;

    inputs.forEach(input => {
      const teacherId = input.dataset.id;
      const count = Math.max(0, parseInt(input.value, 10) || 0);
      assignments.semester1ManualCounts[teacherId] = count;

      const t = teachers.find(item => item.id === teacherId);
      if (t) {
        t.semester1Count = count;
        updatedCount++;
      }
    });

    await App.saveData('assignments', assignments);
    await App.saveData('teachers', teachers);

    Toast.show(`1학기 교사별 지도 횟수가 저장되었습니다. (${updatedCount}명)`, 'success');
    App.navigate('assignments');
  }

  /**
   * 1학기 재직자에게 일괄 횟수 적용 (화면 입력 필드)
   */
  function applyBatchS1Count() {
    const batchInput = document.getElementById('batch-s1-count');
    const batchVal = Math.max(0, parseInt(batchInput?.value, 10) || 0);
    const inputs = document.querySelectorAll('.s1-manual-input');
    inputs.forEach(input => {
      if (input.dataset.active === 'true' && input.dataset.excluded !== 'true') {
        input.value = batchVal;
      }
    });
    Toast.show(`1학기 재직 교사에게 ${batchVal}회가 입력되었습니다. 상단의 [💾 1학기 지도 횟수 저장] 버튼을 눌러주세요.`, 'info');
  }

  /**
   * 1학기 횟수 입력 필드 0회 초기화
   */
  function resetS1Count() {
    const inputs = document.querySelectorAll('.s1-manual-input');
    inputs.forEach(input => {
      input.value = 0;
    });
    Toast.show('모든 교사의 횟수가 0회로 설정되었습니다. 상단의 [💾 1학기 지도 횟수 저장] 버튼을 눌러주세요.', 'info');
  }

  /**
   * 1학기 수동 횟수 편집 뷰 토글
   */
  function toggleS1ManualMode() {
    showS1ManualMode = !showS1ManualMode;
    App.navigate('assignments');
  }

  async function showSwapModal() {
    const assignments = await App.loadData('assignments');
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[semKey] || {};

    const entries = [];
    Object.entries(semAssignments).forEach(([date, arr]) => {
      arr.forEach(a => {
        entries.push({ date, ...a });
      });
    });
    entries.sort((a, b) => a.date.localeCompare(b.date));

    if (entries.length < 2) {
      Toast.show('교체할 배정이 부족합니다.', 'warning');
      return;
    }

    const options = entries.map(e => 
      `<option value="${e.date}|${e.teacherId}">${e.date} - ${escapeHtml(e.teacherName)} (${escapeHtml(e.locationName)})</option>`
    ).join('');

    Modal.show({
      title: '교사 교체 (맞바꾸기)',
      content: `
        <p style="color: var(--text-secondary); font-size: var(--text-sm); margin-bottom: var(--space-4);">
          두 교사의 배정 날짜를 서로 교환합니다.
        </p>
        <div class="form-group">
          <label class="form-label">교사 A</label>
          <select class="form-select" id="swap-a">${options}</select>
        </div>
        <div style="text-align: center; padding: var(--space-3); font-size: 1.5rem;">🔄</div>
        <div class="form-group">
          <label class="form-label">교사 B</label>
          <select class="form-select" id="swap-b">${options}</select>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-primary" onclick="AssignmentsPage.executeSwap()">교체 실행</button>
      `
    });
  }

  async function executeSwap() {
    const aVal = document.getElementById('swap-a').value.split('|');
    const bVal = document.getElementById('swap-b').value.split('|');

    if (aVal[0] === bVal[0] && aVal[1] === bVal[1]) {
      Toast.show('같은 배정을 선택할 수 없습니다.', 'warning');
      return;
    }

    const teachers = await App.loadData('teachers') || [];
    const teacherA = teachers.find(t => t.id === aVal[1]);
    const teacherB = teachers.find(t => t.id === bVal[1]);

    const dateA = aVal[0];
    const dateB = bVal[0];

    const assignments = await App.loadData('assignments');
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const dayAssignmentsA = assignments[semKey]?.[dateA] || [];
    const dayAssignmentsB = assignments[semKey]?.[dateB] || [];

    // 안전 경고 확인 (불가요일 및 중복 배정)
    const warnings = [];
    if (teacherA) {
      const w = AssignmentEngine.checkConflict(teacherA, dateB, dayAssignmentsB.filter(a => a.teacherId !== teacherB?.id));
      warnings.push(...w);
    }
    if (teacherB) {
      const w = AssignmentEngine.checkConflict(teacherB, dateA, dayAssignmentsA.filter(a => a.teacherId !== teacherA?.id));
      warnings.push(...w);
    }

    if (warnings.length > 0) {
      const warningMsg = warnings.join('\n') + '\n\n그래도 맞바꾸기를 계속 진행하시겠습니까?';
      const confirmed = await Modal.confirm('교체 주의 경고 ⚠️', warningMsg);
      if (!confirmed) return;
    }
    
    const success = AssignmentEngine.swapTeachers(
      assignments[semKey], aVal[0], aVal[1], bVal[0], bVal[1]
    );

    if (success) {
      await saveSnapshot('교사 맞바꾸기(교체) 전');
      await App.saveData('assignments', assignments);
      Toast.show('교체가 완료되었습니다.', 'success');
      Modal.hide();
      App.navigate('assignments');
    } else {
      Toast.show('교체에 실패했습니다.', 'error');
    }
  }

  async function showAddModal() {
    const teachers = await App.loadData('teachers') || [];
    const settings = await App.loadData('settings');
    const locations = settings?.locations || [];

    const activeTeachers = teachers.filter(t => {
      if (selectedSemester === 1) return t.activeSemester1 !== false;
      return t.activeSemester2 !== false;
    });

    const teacherOptions = activeTeachers
      .map(t => `<option value="${t.id}" data-name="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`)
      .join('');

    const locationOptions = locations
      .map(l => `<option value="${l.id || l.name}" data-name="${escapeHtml(l.name || l)}">${escapeHtml(l.name || l)}</option>`)
      .join('');

    Modal.show({
      title: '배정 추가',
      content: `
        <div class="form-group">
          <label class="form-label">날짜 *</label>
          <input type="date" class="form-input" id="add-date">
        </div>
        <div class="form-group" style="margin-top: var(--space-4);">
          <label class="form-label">교사 *</label>
          <select class="form-select" id="add-teacher">${teacherOptions}</select>
        </div>
        <div class="form-group" style="margin-top: var(--space-4);">
          <label class="form-label">감독 장소 *</label>
          <select class="form-select" id="add-location">${locationOptions}</select>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-primary" onclick="AssignmentsPage.executeAdd()">추가</button>
      `
    });
  }

  async function executeAdd() {
    const dateStr = document.getElementById('add-date').value;
    const teacherSelect = document.getElementById('add-teacher');
    const locationSelect = document.getElementById('add-location');

    if (!dateStr) {
      Toast.show('날짜를 선택해주세요.', 'warning');
      return;
    }

    const teacherId = teacherSelect.value;
    const teacherName = teacherSelect.options[teacherSelect.selectedIndex].dataset.name;
    const locationId = locationSelect.value;
    const locationName = locationSelect.options[locationSelect.selectedIndex].dataset.name;

    const teachers = await App.loadData('teachers') || [];
    const teacher = teachers.find(t => t.id === teacherId);
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const dayAssignments = assignments[semKey]?.[dateStr] || [];

    // 안전 경고 확인
    const warnings = AssignmentEngine.checkConflict(teacher, dateStr, dayAssignments);
    if (warnings.length > 0) {
      const warningMsg = warnings.join('\n') + '\n\n그래도 배정을 계속 추가하시겠습니까?';
      const confirmed = await Modal.confirm('배정 추가 주의 경고 ⚠️', warningMsg);
      if (!confirmed) return;
    }

    if (!assignments[semKey]) assignments[semKey] = {};

    await saveSnapshot(`${teacherName} 교사 배정 추가 전`);

    AssignmentEngine.addAssignment(
      assignments[semKey], dateStr, teacherId, teacherName, locationId, locationName
    );

    await App.saveData('assignments', assignments);
    Toast.show(`${teacherName} 교사의 배정이 추가되었습니다.`, 'success');
    Modal.hide();
    App.navigate('assignments');
  }

  async function showRemoveModal() {
    const assignments = await App.loadData('assignments');
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    const semAssignments = assignments?.[semKey] || {};

    const entries = [];
    Object.entries(semAssignments).forEach(([date, arr]) => {
      arr.forEach(a => {
        entries.push({ date, ...a });
      });
    });
    entries.sort((a, b) => a.date.localeCompare(b.date));

    if (entries.length === 0) {
      Toast.show('삭제할 배정이 없습니다.', 'warning');
      return;
    }

    const options = entries.map(e => 
      `<option value="${e.date}|${e.teacherId}">${e.date} - ${escapeHtml(e.teacherName)} (${escapeHtml(e.locationName)})</option>`
    ).join('');

    Modal.show({
      title: '배정 삭제',
      content: `
        <p style="color: var(--text-secondary); font-size: var(--text-sm); margin-bottom: var(--space-4);">
          선택한 배정을 삭제합니다.
        </p>
        <div class="form-group">
          <label class="form-label">삭제할 배정</label>
          <select class="form-select" id="remove-target">${options}</select>
        </div>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-danger" onclick="AssignmentsPage.executeRemove()">삭제</button>
      `
    });
  }

  async function executeRemove() {
    const val = document.getElementById('remove-target').value.split('|');
    const assignments = await App.loadData('assignments');
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    
    await saveSnapshot('배정 삭제 전');
    AssignmentEngine.removeAssignment(assignments[semKey], val[0], val[1]);
    await App.saveData('assignments', assignments);
    Toast.show('배정이 삭제되었습니다.', 'success');
    Modal.hide();
    App.navigate('assignments');
  }

  async function clearAssignments() {
    const confirmed = await Modal.confirm(
      '배정 초기화',
      `${selectedSemester}학기 배정을 모두 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`
    );
    if (!confirmed) return;

    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
    await saveSnapshot(`${selectedSemester}학기 배정 초기화 전`);
    assignments[semKey] = {};
    await App.saveData('assignments', assignments);
    Toast.show(`${selectedSemester}학기 배정이 초기화되었습니다.`, 'info');
    App.navigate('assignments');
  }

  /**
   * 자동 백업 스냅샷 저장 (최대 5개 보관)
   */
  async function saveSnapshot(description = '') {
    const assignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
    let snapshots = await App.loadData('assignment_snapshots') || [];
    if (!Array.isArray(snapshots)) snapshots = [];

    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const newSnapshot = {
      id: `snap_${Date.now()}`,
      time: timeStr,
      description: description || '작업 전 자동 저장',
      data: JSON.parse(JSON.stringify(assignments))
    };

    snapshots.unshift(newSnapshot);
    if (snapshots.length > 5) snapshots = snapshots.slice(0, 5);
    await App.saveData('assignment_snapshots', snapshots);
  }

  /**
   * 배정 직전 상태로 복원 (Undo)
   */
  async function undoAssignment() {
    let snapshots = await App.loadData('assignment_snapshots') || [];
    if (!Array.isArray(snapshots) || snapshots.length === 0) {
      Toast.show('되돌릴 수 있는 이전 배정 기록이 없습니다.', 'info');
      return;
    }

    const latest = snapshots[0];
    const confirmed = await Modal.confirm(
      '배정 되돌리기 (Undo)',
      `직전 저장 상태로 배정을 복원하시겠습니까?\n\n• 저장 일시: ${latest.time}\n• 작업 내용: ${latest.description}\n\n※ 현재 배정 상태가 직전 저장본으로 복원됩니다.`
    );
    if (!confirmed) return;

    const restored = snapshots.shift();
    await App.saveData('assignments', restored.data);
    await App.saveData('assignment_snapshots', snapshots);

    Toast.show(`직전 상태(${restored.time})로 배정이 복원되었습니다.`, 'success');
    App.navigate('assignments');
  }

  return {
    render,
    selectSemester,
    selectPersonalTeacher,
    runAutoAssign,
    exportToXlsx,
    printPersonalSlip,
    clearAssignments,
    showSwapModal,
    executeSwap,
    showAddModal,
    executeAdd,
    showRemoveModal,
    executeRemove,
    saveSnapshot,
    undoAssignment,
    saveSemester1ManualCounts,
    applyBatchS1Count,
    resetS1Count,
    toggleS1ManualMode,
    printAllTeachersSummary
  };
})();
