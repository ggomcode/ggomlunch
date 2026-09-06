/**
 * 교사 관리 페이지
 */
const TeachersPage = (() => {
  let currentTab = 'list';

  async function render() {
    const teachers = await App.loadData('teachers') || [];
    const excludedTeachers = await App.loadData('excludedTeachers') || [];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">교사 관리</h1>
          <p class="page-description">질서지도 대상 교사 및 제외 교사를 관리합니다</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-secondary" onclick="TeachersPage.importXlsx()">📥 엑셀 가져오기</button>
          <button class="btn btn-primary" onclick="TeachersPage.addTeacher()">➕ 교사 추가</button>
        </div>
      </div>

      <div class="tabs">
        <button class="tab ${currentTab === 'list' ? 'active' : ''}" onclick="TeachersPage.switchTab('list')">
          교사 목록 (${teachers.length}명)
        </button>
        <button class="tab ${currentTab === 'excluded' ? 'active' : ''}" onclick="TeachersPage.switchTab('excluded')">
          제외 교사 (${excludedTeachers.length}명)
        </button>
      </div>

      <div class="tab-content ${currentTab === 'list' ? 'active' : ''}" id="tab-list">
        ${renderTeacherList(teachers)}
      </div>
      <div class="tab-content ${currentTab === 'excluded' ? 'active' : ''}" id="tab-excluded">
        ${renderExcludedTeachers(excludedTeachers, teachers)}
      </div>
    `;
  }

  function renderTeacherList(teachers) {
    if (teachers.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-icon">👩‍🏫</div>
          <h3 class="empty-title">등록된 교사가 없습니다</h3>
          <p class="empty-desc">엑셀 파일(A~L열)을 가져오거나 직접 추가해주세요.</p>
          <button class="btn btn-primary" onclick="TeachersPage.importXlsx()">📥 엑셀 가져오기</button>
        </div>
      `;
    }

    return `
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th style="width:50px;">#</th>
              <th>성명</th>
              <th>생년월일</th>
              <th>1학기</th>
              <th>2학기</th>
              <th>희망요일</th>
              <th>불가요일</th>
              <th>중식비희망</th>
              <th>상태</th>
              <th style="width:100px;">관리</th>
            </tr>
          </thead>
          <tbody>
            ${teachers.map((t, i) => `
              <tr data-id="${t.id}">
                <td>${i + 1}</td>
                <td><strong>${escapeHtml(t.name)}</strong></td>
                <td>${t.birthDate || '-'}</td>
                <td>${t.semester1Active ? '<span class="tag tag-green">재직</span>' : '<span class="tag tag-gray">미재직</span>'}</td>
                <td>${t.semester2Active ? '<span class="tag tag-green">재직</span>' : '<span class="tag tag-gray">미재직</span>'}</td>
                <td>${t.preferredDay ? `<span class="tag tag-blue">${t.preferredDay}</span>` : '-'}</td>
                <td>${getUnavailableDaysText(t)}</td>
                <td>${t.excludeFromDuty ? '<span class="tag tag-red">희망(제외)</span>' : '<span class="tag tag-gray">-</span>'}</td>
                <td>${getStatusTag(t)}</td>
                <td>
                  <div class="btn-group">
                    <button class="btn btn-outline btn-sm" title="수정" onclick="TeachersPage.editTeacher('${t.id}')">✏️</button>
                    <button class="btn btn-danger btn-sm" title="삭제" onclick="TeachersPage.deleteTeacher('${t.id}')">🗑️</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top: var(--space-3); font-size: var(--text-xs); color: var(--text-tertiary); display: flex; justify-content: space-between;">
        <div>총 ${teachers.length}명 | 1학기 ${teachers.filter(t => t.semester1Active).length}명 | 2학기 ${teachers.filter(t => t.semester2Active).length}명</div>
        <div>💡 학기 중 교사 추가, 삭제, 수정이 자유롭게 가능합니다.</div>
      </div>
    `;
  }

  function getUnavailableDaysText(teacher) {
    if (!teacher.unavailableDays) return '-';
    const days = Object.entries(teacher.unavailableDays)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (days.length === 0) return '-';
    return days.map(d => `<span class="tag tag-red" style="margin-right: 2px;">${d}</span>`).join('');
  }

  function getStatusTag(teacher) {
    if (teacher.excludeFromDuty) return '<span class="tag tag-red">비희망</span>';
    if (teacher.status === 'leave') return '<span class="tag tag-purple">휴직</span>';
    return '<span class="tag tag-green">정상</span>';
  }

  function renderExcludedTeachers(excludedTeachers, teachers) {
    const defaultTypes = [
      { type: 'nutrition', label: '영양교사', reason: '급식실 및 학생식당 총괄지도업무로 지도순번 제외', fullExclusion: true, excludedDays: [] },
      { type: 'health', label: '보건교사', reason: '학생들 안전사고를 대비 보건실 근무를 위해 지도순번 제외', fullExclusion: true, excludedDays: [] },
      { type: 'special', label: '특수교사', reason: '개별반 학생 인솔 및 식사지도로 지도순번 제외', fullExclusion: true, excludedDays: [] },
      { type: 'cafeteria', label: '급식질서 담당교사', reason: '매일 급식실 질서지도로 지도순번 제외', fullExclusion: true, excludedDays: [] },
      { type: 'pe_chief', label: '체육안전부 부장', reason: '목,금 급식실 질서지도 지원으로 해당 요일 제외', fullExclusion: false, excludedDays: ['목', '금'] },
      { type: 'pe_planning', label: '체육안전부 기획', reason: '월,화,수 급식실 질서지도 지원으로 해당 요일 제외', fullExclusion: false, excludedDays: ['월', '화', '수'] }
    ];

    return `
      <div class="card" style="margin-bottom: var(--space-4);">
        <div class="card-header">
          <h3 class="card-title">제외 교사 빠른 추가</h3>
        </div>
        <div class="card-body">
          <p style="font-size: var(--text-xs); color: var(--text-secondary); margin-bottom: var(--space-3);">
            특정 직책이나 요일별 지원 담당 교사는 아래 프리셋 또는 직접 입력을 통해 완전 제외하거나 특정 요일만 제외할 수 있습니다.
          </p>
          <div class="form-row" style="flex-wrap: wrap; gap: var(--space-2);">
            ${defaultTypes.map(dt => `
              <button class="btn btn-outline btn-sm" onclick="TeachersPage.addExcludedPreset('${dt.type}')">
                + ${dt.label}
              </button>
            `).join('')}
            <button class="btn btn-secondary btn-sm" onclick="TeachersPage.addExcludedCustom()">+ 직접 입력</button>
          </div>
        </div>
      </div>

      ${excludedTeachers.length > 0 ? `
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th style="width:50px;">#</th>
                <th>성명</th>
                <th>유형</th>
                <th>제외 범위</th>
                <th>제외 사유</th>
                <th style="width:100px;">관리</th>
              </tr>
            </thead>
            <tbody>
              ${excludedTeachers.map((t, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${escapeHtml(t.name)}</strong></td>
                  <td><span class="tag tag-purple">${escapeHtml(t.typeLabel || t.type)}</span></td>
                  <td>
                    ${t.fullExclusion !== false 
                      ? '<span class="tag tag-red">전체 제외</span>' 
                      : `<span class="tag tag-blue">${(t.excludedDays || []).join(', ')} 제외</span>`
                    }
                  </td>
                  <td style="font-size: var(--text-xs); color: var(--text-secondary);">${escapeHtml(t.reason || '')}</td>
                  <td>
                    <div class="btn-group">
                      <button class="btn btn-outline btn-sm" title="수정" onclick="TeachersPage.editExcluded(${i})">✏️</button>
                      <button class="btn btn-danger btn-sm" title="삭제" onclick="TeachersPage.removeExcluded(${i})">🗑️</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-icon">✅</div>
          <h3 class="empty-title">제외 교사가 없습니다</h3>
          <p class="empty-desc">위 버튼으로 제외 교사를 추가할 수 있습니다.</p>
        </div>
      `}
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

  function switchTab(tab) {
    currentTab = tab;
    App.navigate('teachers');
  }

  async function importXlsx() {
    const result = await window.api.importXlsx();
    if (!result.success) {
      if (!result.canceled) Toast.show(result.error || '파일 가져오기 실패', 'error');
      return;
    }

    const parsed = XlsxParser.parseTeacherData(result.data);
    if (parsed.error) {
      Toast.show(parsed.error, 'error');
      return;
    }

    if (parsed.teachers.length === 0) {
      Toast.show('파일에서 교사 데이터를 찾을 수 없습니다.', 'warning');
      return;
    }

    const confirmed = await Modal.confirm(
      '교사 명단 가져오기',
      `${result.fileName}에서 ${parsed.teachers.length}명의 교사를 가져옵니다.\n기존 명단을 대체합니다. 계속하시겠습니까?`
    );
    if (!confirmed) return;

    await App.saveData('teachers', parsed.teachers);
    Toast.show(`${parsed.teachers.length}명의 교사를 성공적으로 가져왔습니다.`, 'success');
    App.navigate('teachers');
  }

  async function addTeacher() {
    Modal.show({
      title: '교사 추가',
      content: `
        <form id="add-teacher-form" style="display: flex; flex-direction: column; gap: var(--space-4);" onsubmit="event.preventDefault();">
          <div class="form-group">
            <label class="form-label">성명 *</label>
            <input type="text" class="form-input" id="new-teacher-name" required placeholder="예: 홍길동">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">생년월일</label>
              <input type="text" class="form-input" id="new-teacher-birth" placeholder="YYYY-MM-DD">
            </div>
            <div class="form-group">
              <label class="form-label">희망요일</label>
              <select class="form-select" id="new-teacher-preferred">
                <option value="">선택 안함</option>
                <option value="월">월</option>
                <option value="화">화</option>
                <option value="수">수</option>
                <option value="목">목</option>
                <option value="금">금</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="checkbox-label">
                <input type="checkbox" id="new-teacher-s1" checked> 1학기 재직
              </label>
            </div>
            <div class="form-group">
              <label class="checkbox-label">
                <input type="checkbox" id="new-teacher-s2" checked> 2학기 재직
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">불가 요일</label>
            <div style="display: flex; gap: var(--space-4);">
              ${['월','화','수','목','금'].map(d => `
                <label class="checkbox-label">
                  <input type="checkbox" id="new-teacher-unavail-${d}"> ${d}
                </label>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="checkbox-label">
              <input type="checkbox" id="new-teacher-exclude"> 중식지도 비희망 (순번 제외)
            </label>
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-primary" onclick="TeachersPage.saveNewTeacher()">추가</button>
      `
    });
  }

  async function saveNewTeacher() {
    const name = document.getElementById('new-teacher-name').value.trim();
    if (!name) {
      Toast.show('성명을 입력해주세요.', 'warning');
      return;
    }

    const birthDate = document.getElementById('new-teacher-birth').value.trim();
    const preferredDay = document.getElementById('new-teacher-preferred').value;
    const semester1Active = document.getElementById('new-teacher-s1').checked;
    const semester2Active = document.getElementById('new-teacher-s2').checked;
    const excludeFromDuty = document.getElementById('new-teacher-exclude').checked;

    const unavailableDays = {};
    ['월','화','수','목','금'].forEach(d => {
      unavailableDays[d] = document.getElementById(`new-teacher-unavail-${d}`).checked;
    });

    const teachers = await App.loadData('teachers') || [];
    teachers.push({
      id: `teacher_${Date.now()}`,
      seq: teachers.length + 1,
      name,
      birthDate,
      semester1Active,
      semester2Active,
      preferredDay,
      unavailableDays,
      excludeFromDuty,
      status: 'active',
      semester1Count: 0,
      semester2Count: 0
    });

    await App.saveData('teachers', teachers);
    Toast.show(`${name} 교사가 추가되었습니다.`, 'success');
    Modal.hide();
    App.navigate('teachers');
  }

  async function editTeacher(teacherId) {
    const teachers = await App.loadData('teachers') || [];
    const teacher = teachers.find(t => t.id === teacherId);
    if (!teacher) return;

    const unavail = teacher.unavailableDays || {};

    Modal.show({
      title: '교사 정보 수정',
      content: `
        <form style="display: flex; flex-direction: column; gap: var(--space-4);" onsubmit="event.preventDefault();">
          <div class="form-group">
            <label class="form-label">성명 *</label>
            <input type="text" class="form-input" id="edit-name" value="${escapeHtml(teacher.name)}">
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">생년월일</label>
              <input type="text" class="form-input" id="edit-birth" value="${teacher.birthDate || ''}" placeholder="YYYY-MM-DD">
            </div>
            <div class="form-group">
              <label class="form-label">희망요일</label>
              <select class="form-select" id="edit-preferred">
                <option value="" ${!teacher.preferredDay ? 'selected' : ''}>선택 안함</option>
                <option value="월" ${teacher.preferredDay === '월' ? 'selected' : ''}>월</option>
                <option value="화" ${teacher.preferredDay === '화' ? 'selected' : ''}>화</option>
                <option value="수" ${teacher.preferredDay === '수' ? 'selected' : ''}>수</option>
                <option value="목" ${teacher.preferredDay === '목' ? 'selected' : ''}>목</option>
                <option value="금" ${teacher.preferredDay === '금' ? 'selected' : ''}>금</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="checkbox-label">
                <input type="checkbox" id="edit-s1" ${teacher.semester1Active ? 'checked' : ''}> 1학기 재직
              </label>
            </div>
            <div class="form-group">
              <label class="checkbox-label">
                <input type="checkbox" id="edit-s2" ${teacher.semester2Active ? 'checked' : ''}> 2학기 재직
              </label>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">불가 요일</label>
            <div style="display: flex; gap: var(--space-4);">
              ${['월','화','수','목','금'].map(d => `
                <label class="checkbox-label">
                  <input type="checkbox" id="edit-unavail-${d}" ${unavail[d] ? 'checked' : ''}> ${d}
                </label>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">상태</label>
            <select class="form-select" id="edit-status">
              <option value="active" ${teacher.status === 'active' ? 'selected' : ''}>재직</option>
              <option value="leave" ${teacher.status === 'leave' ? 'selected' : ''}>휴직</option>
            </select>
          </div>
          <div class="form-group">
            <label class="checkbox-label">
              <input type="checkbox" id="edit-exclude" ${teacher.excludeFromDuty ? 'checked' : ''}> 중식지도 비희망
            </label>
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-primary" onclick="TeachersPage.saveEditTeacher('${teacherId}')">저장</button>
      `
    });
  }

  async function saveEditTeacher(teacherId) {
    const teachers = await App.loadData('teachers') || [];
    const idx = teachers.findIndex(t => t.id === teacherId);
    if (idx === -1) return;

    const name = document.getElementById('edit-name').value.trim();
    if (!name) {
      Toast.show('성명을 입력해주세요.', 'warning');
      return;
    }

    teachers[idx].name = name;
    teachers[idx].birthDate = document.getElementById('edit-birth').value.trim();
    teachers[idx].preferredDay = document.getElementById('edit-preferred').value;
    teachers[idx].semester1Active = document.getElementById('edit-s1').checked;
    teachers[idx].semester2Active = document.getElementById('edit-s2').checked;
    teachers[idx].status = document.getElementById('edit-status').value;
    teachers[idx].excludeFromDuty = document.getElementById('edit-exclude').checked;
    
    teachers[idx].unavailableDays = {};
    ['월','화','수','목','금'].forEach(d => {
      teachers[idx].unavailableDays[d] = document.getElementById(`edit-unavail-${d}`).checked;
    });

    await App.saveData('teachers', teachers);
    Toast.show('교사 정보가 수정되었습니다.', 'success');
    Modal.hide();
    App.navigate('teachers');
  }

  async function deleteTeacher(teacherId) {
    const confirmed = await Modal.confirm('교사 삭제', '이 교사를 목록에서 삭제하시겠습니까?');
    if (!confirmed) return;

    const teachers = await App.loadData('teachers') || [];
    const filtered = teachers.filter(t => t.id !== teacherId);
    await App.saveData('teachers', filtered);
    Toast.show('교사가 삭제되었습니다.', 'success');
    App.navigate('teachers');
  }

  async function addExcludedPreset(type) {
    const presetMap = {
      'nutrition': { label: '영양교사', reason: '급식실 및 학생식당 총괄지도업무로 지도순번 제외', full: true, days: [] },
      'health': { label: '보건교사', reason: '학생들 안전사고를 대비 보건실 근무를 위해 지도순번 제외', full: true, days: [] },
      'special': { label: '특수교사', reason: '개별반 학생 인솔 및 식사지도로 지도순번 제외', full: true, days: [] },
      'cafeteria': { label: '급식질서 담당교사', reason: '매일 급식실 질서지도로 지도순번 제외', full: true, days: [] },
      'pe_chief': { label: '체육안전부 부장', reason: '목,금 급식실 질서지도 지원으로 해당 요일 제외', full: false, days: ['목', '금'] },
      'pe_planning': { label: '체육안전부 기획', reason: '월,화,수 급식실 질서지도 지원으로 해당 요일 제외', full: false, days: ['월', '화', '수'] }
    };

    const preset = presetMap[type] || { label: '제외교사', reason: '', full: true, days: [] };
    const teachers = await App.loadData('teachers') || [];

    showExcludedModal({
      title: `${preset.label} 추가`,
      type,
      typeLabel: preset.label,
      name: '',
      reason: preset.reason,
      fullExclusion: preset.full,
      excludedDays: preset.days,
      teachers
    });
  }

  async function addExcludedCustom() {
    const teachers = await App.loadData('teachers') || [];
    showExcludedModal({
      title: '제외 교사 추가',
      type: 'custom',
      typeLabel: '',
      name: '',
      reason: '',
      fullExclusion: true,
      excludedDays: [],
      teachers
    });
  }

  function showExcludedModal(options) {
    const { title, type, typeLabel, name, reason, fullExclusion, excludedDays, teachers, index } = options;
    const isEdit = typeof index === 'number';

    Modal.show({
      title,
      content: `
        <form style="display: flex; flex-direction: column; gap: var(--space-4);" onsubmit="event.preventDefault();">
          <div class="form-group">
            <label class="form-label">교사 성명 *</label>
            <div style="display: flex; gap: var(--space-2);">
              <input type="text" class="form-input" id="excluded-name" value="${escapeHtml(name)}" placeholder="교사 성명 직접 입력" style="flex:1;">
              ${teachers && teachers.length > 0 ? `
                <select class="form-select" style="width: 140px;" onchange="if(this.value) document.getElementById('excluded-name').value = this.value;">
                  <option value="">교사 선택...</option>
                  ${teachers.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('')}
                </select>
              ` : ''}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">유형 / 직책</label>
            <input type="text" class="form-input" id="excluded-type-label" value="${escapeHtml(typeLabel)}" placeholder="예: 보건교사, 체육안전부 부장 등">
          </div>
          <div class="form-group">
            <label class="form-label">제외 범위</label>
            <div style="display: flex; flex-direction: column; gap: var(--space-2); margin-top: 4px;">
              <label class="checkbox-label">
                <input type="radio" name="excluded-scope" value="full" ${fullExclusion ? 'checked' : ''} onchange="TeachersPage.toggleScope(true)">
                <strong>전체 제외</strong> (모든 급식질서지도 배정에서 제외)
              </label>
              <label class="checkbox-label">
                <input type="radio" name="excluded-scope" value="days" ${!fullExclusion ? 'checked' : ''} onchange="TeachersPage.toggleScope(false)">
                <strong>특정 요일만 제외</strong> (해당 요일에만 배정 제외)
              </label>
            </div>
            <div id="excluded-days-group" style="display: ${fullExclusion ? 'none' : 'flex'}; gap: var(--space-3); margin-top: var(--space-2); padding: var(--space-3); background: var(--bg-tertiary); border-radius: var(--radius-md);">
              <span style="font-size: var(--text-xs); color: var(--text-secondary); align-self: center;">제외 요일:</span>
              ${['월','화','수','목','금'].map(d => `
                <label class="checkbox-label">
                  <input type="checkbox" class="excluded-day-check" value="${d}" ${(excludedDays || []).includes(d) ? 'checked' : ''}> ${d}
                </label>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">제외 사유</label>
            <textarea class="form-textarea" id="excluded-reason" rows="2" placeholder="제외 사유를 입력해주세요.">${escapeHtml(reason)}</textarea>
          </div>
        </form>
      `,
      footer: `
        <button class="btn btn-outline" onclick="Modal.hide()">취소</button>
        <button class="btn btn-primary" onclick="TeachersPage.saveExcludedSubmit('${type}', ${isEdit ? index : 'null'})">
          ${isEdit ? '저장' : '추가'}
        </button>
      `
    });
  }

  function toggleScope(isFull) {
    const daysGroup = document.getElementById('excluded-days-group');
    if (daysGroup) {
      daysGroup.style.display = isFull ? 'none' : 'flex';
    }
  }

  async function saveExcludedSubmit(defaultType, editIndex) {
    const name = document.getElementById('excluded-name').value.trim();
    if (!name) {
      Toast.show('성명을 입력해주세요.', 'warning');
      return;
    }

    const typeLabel = document.getElementById('excluded-type-label').value.trim() || '제외교사';
    const reason = document.getElementById('excluded-reason').value.trim();
    
    const scopeRadios = document.getElementsByName('excluded-scope');
    let fullExclusion = true;
    for (const r of scopeRadios) {
      if (r.checked && r.value === 'days') fullExclusion = false;
    }

    const excludedDays = [];
    if (!fullExclusion) {
      const checks = document.querySelectorAll('.excluded-day-check:checked');
      checks.forEach(c => excludedDays.push(c.value));
      if (excludedDays.length === 0) {
        Toast.show('제외할 요일을 하나 이상 선택해주세요.', 'warning');
        return;
      }
    }

    const excludedTeachers = await App.loadData('excludedTeachers') || [];
    
    const itemData = {
      id: editIndex !== null && excludedTeachers[editIndex] ? excludedTeachers[editIndex].id : `excluded_${Date.now()}`,
      name,
      type: defaultType || 'custom',
      typeLabel,
      reason,
      fullExclusion,
      excludedDays
    };

    if (editIndex !== null && editIndex >= 0 && editIndex < excludedTeachers.length) {
      excludedTeachers[editIndex] = itemData;
      Toast.show('제외 교사 정보가 수정되었습니다.', 'success');
    } else {
      excludedTeachers.push(itemData);
      Toast.show(`${name} 교사가 제외 목록에 추가되었습니다.`, 'success');
    }

    await App.saveData('excludedTeachers', excludedTeachers);
    Modal.hide();
    App.navigate('teachers');
  }

  async function editExcluded(index) {
    const excludedTeachers = await App.loadData('excludedTeachers') || [];
    const item = excludedTeachers[index];
    if (!item) return;

    const teachers = await App.loadData('teachers') || [];
    showExcludedModal({
      title: '제외 교사 수정',
      type: item.type,
      typeLabel: item.typeLabel,
      name: item.name,
      reason: item.reason,
      fullExclusion: item.fullExclusion !== false,
      excludedDays: item.excludedDays || [],
      teachers,
      index
    });
  }

  async function removeExcluded(index) {
    const confirmed = await Modal.confirm('제외 교사 삭제', '이 교사를 제외 목록에서 삭제하시겠습니까?');
    if (!confirmed) return;

    const excludedTeachers = await App.loadData('excludedTeachers') || [];
    excludedTeachers.splice(index, 1);
    await App.saveData('excludedTeachers', excludedTeachers);
    Toast.show('삭제되었습니다.', 'success');
    App.navigate('teachers');
  }

  return {
    render,
    switchTab,
    importXlsx,
    addTeacher,
    saveNewTeacher,
    editTeacher,
    saveEditTeacher,
    deleteTeacher,
    addExcludedPreset,
    addExcludedCustom,
    toggleScope,
    saveExcludedSubmit,
    editExcluded,
    removeExcluded
  };
})();
