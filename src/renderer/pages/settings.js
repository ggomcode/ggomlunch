/**
 * 환경설정 페이지
 */
const SettingsPage = (() => {

  async function render() {
    const settings = await App.loadData('settings');
    const excludedDates = await App.loadData('excludedDates') || [];
    const year = App.getSchoolYear();
    const locations = settings?.locations || [];

    const sem1Days = (settings?.semester1?.startDate && settings?.semester1?.endDate)
      ? DateUtils.getAssignmentDays(settings.semester1.startDate, settings.semester1.endDate, excludedDates).length
      : 0;
    const sem2Days = (settings?.semester2?.startDate && settings?.semester2?.endDate)
      ? DateUtils.getAssignmentDays(settings.semester2.startDate, settings.semester2.endDate, excludedDates).length
      : 0;
    const totalSchoolDays = sem1Days + sem2Days;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">환경설정</h1>
          <p class="page-description">학년도, 학기, 감독 장소, 제외일 등을 설정합니다</p>
        </div>
      </div>

      <!-- 학교 & 학년도 설정 -->
      <div class="settings-section">
        <h3 class="settings-section-title">🏫 학교 & 학년도 설정</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">학교 이름</label>
            <input type="text" class="form-input" id="setting-school-name" 
                   value="${settings?.schoolName || ''}" placeholder="예: ○○고등학교">
          </div>
          <div class="form-group">
            <label class="form-label">학년도</label>
            <select class="form-select" id="setting-year" onchange="SettingsPage.changeYear()">
              ${[year - 1, year, year + 1].map(y => 
                `<option value="${y}" ${y === year ? 'selected' : ''}>${y}학년도</option>`
              ).join('')}
            </select>
          </div>
        </div>
        <div style="margin-top: var(--space-4);">
          <h4 style="font-size: var(--text-sm); color: var(--text-secondary); margin-bottom: var(--space-3);">1학기 설정</h4>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">개학식</label>
              <input type="date" class="form-input" id="sem1-start" value="${settings?.semester1?.startDate || ''}">
            </div>
            <div class="form-group">
              <label class="form-label">방학식</label>
              <input type="date" class="form-input" id="sem1-end" value="${settings?.semester1?.endDate || ''}">
            </div>
            <div class="form-group" style="flex: 1.5;">
              <label class="form-label">배정 우선순위 기준</label>
              <select class="form-select" id="sem1-priority">
                <option value="youngest_first" ${(settings?.semester1?.priority || 'youngest_first') === 'youngest_first' ? 'selected' : ''}>
                  생년월일 늦은 순 (연소자 우선 배정 - 1학기 추천)
                </option>
                <option value="oldest_first" ${(settings?.semester1?.priority) === 'oldest_first' ? 'selected' : ''}>
                  생년월일 빠른 순 (연장자 우선 배정)
                </option>
                <option value="middle_first" ${(settings?.semester1?.priority) === 'middle_first' ? 'selected' : ''}>
                  생년월일 중간 순 (중간 연령대 우선 배정)
                </option>
                <option value="seq_first" ${(settings?.semester1?.priority) === 'seq_first' ? 'selected' : ''}>
                  명단 등록 순 (엑셀 순번 기준)
                </option>
              </select>
            </div>
          </div>
        </div>
        <div style="margin-top: var(--space-4);">
          <h4 style="font-size: var(--text-sm); color: var(--text-secondary); margin-bottom: var(--space-3);">2학기 설정</h4>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">개학식</label>
              <input type="date" class="form-input" id="sem2-start" value="${settings?.semester2?.startDate || ''}">
            </div>
            <div class="form-group">
              <label class="form-label">방학식</label>
              <input type="date" class="form-input" id="sem2-end" value="${settings?.semester2?.endDate || ''}">
            </div>
            <div class="form-group" style="flex: 1.5;">
              <label class="form-label">배정 우선순위 기준</label>
              <select class="form-select" id="sem2-priority">
                <option value="oldest_first" ${(settings?.semester2?.priority || 'oldest_first') === 'oldest_first' ? 'selected' : ''}>
                  생년월일 빠른 순 (연장자 우선 배정 - 2학기 추천)
                </option>
                <option value="youngest_first" ${(settings?.semester2?.priority) === 'youngest_first' ? 'selected' : ''}>
                  생년월일 늦은 순 (연소자 우선 배정)
                </option>
                <option value="middle_first" ${(settings?.semester2?.priority) === 'middle_first' ? 'selected' : ''}>
                  생년월일 중간 순 (중간 연령대 우선 배정)
                </option>
                <option value="seq_first" ${(settings?.semester2?.priority) === 'seq_first' ? 'selected' : ''}>
                  명단 등록 순 (엑셀 순번 기준)
                </option>
              </select>
            </div>
          </div>
          <div style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: var(--space-2);">
            💡 <strong>공평 배정 팁</strong>: 1학기를 '생년월일 늦은 순 (연소자 우선)', 2학기를 '생년월일 빠른 순 (연장자 우선)'으로 설정하면 학기간 연령별 배정이 상호 보정되어 더욱 공평해집니다.
          </div>
        </div>

        <!-- 자동 배정 고급 규칙 (쿨다운 간격 & 요일 다변화) -->
        <div style="margin-top: var(--space-4); background: var(--bg-card); border: 1px solid var(--border-secondary); border-radius: var(--radius-md); padding: var(--space-4);">
          <h4 style="font-size: var(--text-sm); font-weight: 600; color: var(--accent-gold); margin-bottom: var(--space-3); display: flex; align-items: center; gap: 6px;">
            <span>🤖</span> 자동 배정 고급 규칙 (불만 방지 & 공평 분산)
          </h4>
          <div class="form-row">
            <div class="form-group" style="flex: 1;">
              <label class="form-label">최소 배정 간격 (연속 배정 방지 쿨다운)</label>
              <select class="form-select" id="setting-min-interval">
                <option value="1" ${(settings?.minDutyIntervalDays == 1) ? 'selected' : ''}>제한 없음 (연속 배정 허용)</option>
                <option value="3" ${(settings?.minDutyIntervalDays === undefined || settings?.minDutyIntervalDays == 3) ? 'selected' : ''}>최소 3일 간격 (기본 추천)</option>
                <option value="5" ${(settings?.minDutyIntervalDays == 5) ? 'selected' : ''}>최소 5일 간격 (1주일 분산)</option>
                <option value="7" ${(settings?.minDutyIntervalDays == 7) ? 'selected' : ''}>최소 7일 간격</option>
              </select>
            </div>
            <div class="form-group" style="flex: 1.2; justify-content: center;">
              <label class="form-label" style="margin-bottom: var(--space-2);">요일 다변화 배정</label>
              <label style="display: flex; align-items: center; gap: var(--space-2); cursor: pointer; font-size: var(--text-sm); margin-top: 6px;">
                <input type="checkbox" id="setting-diversify-weekdays" ${(settings?.diversifyWeekdays !== false) ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--accent-gold);">
                <span>특정 요일 쏠림 방지 (여러 요일에 골고루 순환 배정)</span>
              </label>
            </div>
          </div>
          <div style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: var(--space-2);">
            💡 <strong>배정 간격 옵션</strong>은 특정 교사가 이틀 연속으로 배정되거나 한 주에 몰아서 지도하는 것을 방지하여 교직원 만족도를 높여줍니다.
          </div>
        </div>

        <!-- 급식 지도일수 자동 계산 및 검증 위젯 -->
        <div style="margin-top: var(--space-4); background: var(--bg-tertiary); border: 1px solid var(--border-secondary); border-radius: var(--radius-md); padding: var(--space-4);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
            <div>
              <div style="font-size: var(--text-sm); font-weight: 600; color: var(--text-heading); display: flex; align-items: center; gap: 6px;">
                <span>📊</span> 급식 지도일수(수업일) 자동 계산
              </div>
              <div style="font-size: var(--text-xs); color: var(--text-secondary); margin-top: 4px;">
                1학기 <strong>${sem1Days}일</strong> + 2학기 <strong>${sem2Days}일</strong> = 총 <strong>${totalSchoolDays}일</strong> (평일 기준, 제외일 ${excludedDates.length}일 반영)
              </div>
            </div>
            <div>
              ${totalSchoolDays === 191 
                ? `<span class="tag tag-green" style="font-size: var(--text-xs); padding: 4px 10px;">✅ 기준 수업일수 191일 완벽 일치</span>`
                : totalSchoolDays > 0 
                  ? `<span class="tag tag-gold" style="font-size: var(--text-xs); padding: 4px 10px;">ℹ️ 기준(191일) 대비 ${totalSchoolDays - 191 > 0 ? '+' : ''}${totalSchoolDays - 191}일 (${totalSchoolDays}일)</span>`
                  : `<span class="tag tag-gray" style="font-size: var(--text-xs); padding: 4px 10px;">학기 시작/종료일을 입력해주세요</span>`
              }
            </div>
          </div>
        </div>

        <div style="margin-top: var(--space-4);">
          <button class="btn btn-primary" onclick="SettingsPage.saveSemesterSettings()">💾 학교 & 학기 설정 저장</button>
        </div>
      </div>

      <!-- 감독 장소 -->
      <div class="settings-section">
        <h3 class="settings-section-title">📍 감독 장소 관리</h3>
        <p style="font-size: var(--text-xs); color: var(--text-tertiary); margin-bottom: var(--space-4);">
          학교 실정에 맞게 감독 장소를 설정하세요. 장소 수만큼 매일 교사가 배정되며, 장소는 교사별로 골고루 공평하게 배정됩니다.
        </p>
        <div class="location-list" id="location-list">
          ${locations.map((loc, i) => `
            <div class="location-item" data-index="${i}">
              <span class="location-handle">⠿</span>
              <input type="text" class="form-input location-name" value="${loc.name || loc}" 
                     style="border: none; background: transparent; padding: var(--space-1);">
              <button class="btn btn-danger btn-sm" onclick="SettingsPage.removeLocation(${i})">✕</button>
            </div>
          `).join('')}
        </div>
        <div style="margin-top: var(--space-3); display: flex; gap: var(--space-2);">
          <input type="text" class="form-input" id="new-location" placeholder="새 장소 이름 입력" 
                 style="flex: 1;" onkeypress="if(event.key==='Enter') SettingsPage.addLocation()">
          <button class="btn btn-secondary" onclick="SettingsPage.addLocation()">➕ 추가</button>
        </div>
        <div style="margin-top: var(--space-3);">
          <button class="btn btn-primary" onclick="SettingsPage.saveLocations()">💾 장소 저장</button>
        </div>
      </div>

      <!-- 질서지도 없는 날 -->
      <div class="settings-section">
        <h3 class="settings-section-title">🚫 질서지도 없는 날 관리</h3>
        <div style="display: flex; gap: var(--space-2); margin-bottom: var(--space-4); flex-wrap: wrap;">
          <input type="date" class="form-input" id="exclude-date" style="width: auto;">
          <input type="text" class="form-input" id="exclude-reason" placeholder="사유 (예: 시험기간, 공휴일, 수능)" style="flex: 1; min-width: 200px;">
          <button class="btn btn-secondary" onclick="SettingsPage.addExcludedDate()">➕ 추가</button>
        </div>
        <div style="display: flex; gap: var(--space-2); margin-bottom: var(--space-4); flex-wrap: wrap;">
          <input type="date" class="form-input" id="exclude-range-start" style="width: auto;">
          <span style="line-height: 40px; color: var(--text-secondary);">~</span>
          <input type="date" class="form-input" id="exclude-range-end" style="width: auto;">
          <input type="text" class="form-input" id="exclude-range-reason" placeholder="사유" style="flex: 1; min-width: 150px;">
          <button class="btn btn-secondary" onclick="SettingsPage.addExcludedRange()">📅 범위 추가</button>
        </div>

        ${excludedDates.length > 0 ? `
          <div class="table-container" style="max-height: 400px; overflow-y: auto;">
            <table>
              <thead>
                <tr>
                  <th>날짜</th>
                  <th>요일</th>
                  <th>사유</th>
                  <th style="width: 60px;">삭제</th>
                </tr>
              </thead>
              <tbody>
                ${excludedDates
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((d, i) => {
                    const date = DateUtils.parseDate(d.date);
                    const dayName = date ? DateUtils.getDayName(date) : '';
                    return `
                      <tr>
                        <td>${d.date}</td>
                        <td>${dayName}</td>
                        <td style="color: var(--text-secondary);">${d.reason || '-'}</td>
                        <td><button class="btn btn-danger btn-sm" onclick="SettingsPage.removeExcludedDate(${i})">✕</button></td>
                      </tr>
                    `;
                  }).join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top: var(--space-2); font-size: var(--text-xs); color: var(--text-tertiary);">
            총 ${excludedDates.length}일 제외
          </div>
        ` : `
          <p style="color: var(--text-tertiary); font-size: var(--text-sm);">등록된 제외일이 없습니다.</p>
        `}
      </div>

      <!-- 외부 수동 배정 엑셀 가져오기 & 적합성 검증 -->
      <div class="settings-section">
        <h3 class="settings-section-title">📑 외부 수동 배정 엑셀 가져오기 & 적합성 정밀 검증</h3>
        <p style="font-size: var(--text-xs); color: var(--text-tertiary); margin-bottom: var(--space-4); line-height: 1.6;">
          기존에 엑셀로 직접 작성된 일자별 지도교사 배정표(<strong>A열: 날짜, B열: 교사 성명, C열: 감독 장소</strong>)를 업로드하여 시스템에 일괄 등록합니다.<br>
          * <strong>C열 장소</strong>는 상단 [감독 장소 관리]에 등록된 장소명과 정확히 일치해야 합니다.<br>
          * <strong>[배정 서식 다운로드]</strong> 시 등록된 장소가 100일 분량으로 자동 기재된 서식을 내려받을 수 있으며, 작성하지 않은 빈 행은 업로드 시 자동으로 제외됩니다.
        </p>

        <div style="background: var(--bg-tertiary); padding: var(--space-3); border-radius: var(--radius-md); margin-bottom: var(--space-4); border: 1px solid var(--border-secondary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3);">
          <div style="display: flex; align-items: center; gap: var(--space-3);">
            <label style="font-size: var(--text-sm); font-weight: 600; color: var(--text-primary);">배정 대상 학기 선택:</label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: var(--text-sm);">
              <input type="radio" name="manual-semester" value="1" checked id="manual-sem-1">
              <span>1학기 배정</span>
            </label>
            <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: var(--text-sm);">
              <input type="radio" name="manual-semester" value="2" id="manual-sem-2">
              <span>2학기 배정</span>
            </label>
          </div>
          <div style="font-size: var(--text-xs); color: var(--text-tertiary);">
            현재 등록된 장소: <strong style="color: ${locations.length > 0 ? 'var(--accent-gold)' : 'var(--accent-red)'};">${locations.length}곳</strong> ${locations.length > 0 ? `(${locations.map(l => l.name || l).join(', ')})` : '(먼저 장소를 등록해주세요)'}
          </div>
        </div>

        <div style="display: flex; gap: var(--space-3); flex-wrap: wrap; align-items: center;">
          <button class="btn btn-primary" onclick="SettingsPage.importManualAssignment()">
            📥 수동 배정 엑셀 업로드 및 검증
          </button>
          <button class="btn btn-outline" onclick="SettingsPage.downloadManualSample()">
            📄 배정 서식 다운로드 (100일치 장소 자동 기재)
          </button>
        </div>
      </div>

      <!-- 데이터 관리 -->
      <div class="settings-section">
        <h3 class="settings-section-title">💾 데이터 관리</h3>
        <p style="font-size: var(--text-xs); color: var(--text-tertiary); margin-bottom: var(--space-4);">
          데이터를 파일로 내보내거나 가져올 수 있습니다. 다른 PC와 데이터를 공유할 때 사용하세요.
          개인정보(성명, 생년월일)는 AES-256 암호화되어 저장됩니다.
        </p>
        <div style="display: flex; gap: var(--space-3); flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="SettingsPage.exportData()">📤 데이터 내보내기</button>
          <button class="btn btn-secondary" onclick="SettingsPage.importData()">📥 데이터 가져오기</button>
        </div>
      </div>

      <!-- 비밀번호 변경 -->
      <div class="settings-section">
        <h3 class="settings-section-title">🔐 비밀번호 변경</h3>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">현재 비밀번호</label>
            <input type="password" class="form-input" id="current-password">
          </div>
          <div class="form-group">
            <label class="form-label">새 비밀번호</label>
            <input type="password" class="form-input" id="new-password">
          </div>
          <div class="form-group" style="align-self: flex-end;">
            <button class="btn btn-secondary" onclick="SettingsPage.changePassword()">변경</button>
          </div>
        </div>
      </div>
    `;
  }

  async function saveSemesterSettings() {
    const settings = await App.loadData('settings') || {};
    settings.schoolName = document.getElementById('setting-school-name').value.trim();
    settings.schoolYear = parseInt(document.getElementById('setting-year').value);
    settings.semester1 = {
      startDate: document.getElementById('sem1-start').value,
      endDate: document.getElementById('sem1-end').value,
      priority: document.getElementById('sem1-priority').value
    };
    settings.semester2 = {
      startDate: document.getElementById('sem2-start').value,
      endDate: document.getElementById('sem2-end').value,
      priority: document.getElementById('sem2-priority').value
    };
    settings.minDutyIntervalDays = parseInt(document.getElementById('setting-min-interval').value) || 3;
    settings.diversifyWeekdays = document.getElementById('setting-diversify-weekdays').checked;

    await App.saveData('settings', settings);
    App.setSchoolYear(settings.schoolYear);
    Toast.show('학교 & 학기 설정이 저장되었습니다.', 'success');
    App.navigate('settings'); // 헤더 갱신
  }

  async function addLocation() {
    const input = document.getElementById('new-location');
    const name = input.value.trim();
    if (!name) { Toast.show('장소 이름을 입력해주세요.', 'warning'); return; }

    const settings = await App.loadData('settings') || {};
    if (!settings.locations) settings.locations = [];
    settings.locations.push({ id: `loc_${Date.now()}`, name });
    await App.saveData('settings', settings);
    Toast.show(`"${name}" 장소가 추가되었습니다.`, 'success');
    App.navigate('settings');
  }

  async function removeLocation(index) {
    const settings = await App.loadData('settings') || {};
    if (!settings.locations) return;
    const removed = settings.locations.splice(index, 1);
    await App.saveData('settings', settings);
    Toast.show(`"${removed[0]?.name}" 장소가 삭제되었습니다.`, 'success');
    App.navigate('settings');
  }

  async function saveLocations() {
    const settings = await App.loadData('settings') || {};
    const inputs = document.querySelectorAll('.location-name');
    settings.locations = Array.from(inputs).map((input, i) => ({
      id: settings.locations?.[i]?.id || `loc_${i}`,
      name: input.value.trim()
    })).filter(l => l.name);
    
    await App.saveData('settings', settings);
    Toast.show('장소가 저장되었습니다.', 'success');
  }

  async function addExcludedDate() {
    const dateStr = document.getElementById('exclude-date').value;
    const reason = document.getElementById('exclude-reason').value.trim();
    if (!dateStr) { Toast.show('날짜를 선택해주세요.', 'warning'); return; }

    const excludedDates = await App.loadData('excludedDates') || [];
    if (excludedDates.some(d => d.date === dateStr)) {
      Toast.show('이미 등록된 날짜입니다.', 'warning'); return;
    }
    excludedDates.push({ date: dateStr, reason: reason || '미지정' });
    await App.saveData('excludedDates', excludedDates);
    Toast.show(`${dateStr} 제외일이 추가되었습니다.`, 'success');
    App.navigate('settings');
  }

  async function addExcludedRange() {
    const startStr = document.getElementById('exclude-range-start').value;
    const endStr = document.getElementById('exclude-range-end').value;
    const reason = document.getElementById('exclude-range-reason').value.trim();
    if (!startStr || !endStr) { Toast.show('시작일과 종료일을 선택해주세요.', 'warning'); return; }

    const start = DateUtils.parseDate(startStr);
    const end = DateUtils.parseDate(endStr);
    if (start > end) { Toast.show('시작일이 종료일보다 늦습니다.', 'warning'); return; }

    const excludedDates = await App.loadData('excludedDates') || [];
    const existingSet = new Set(excludedDates.map(d => d.date));
    let addedCount = 0;
    const current = new Date(start);
    while (current <= end) {
      if (DateUtils.isWeekday(current)) {
        const ds = DateUtils.formatDate(current);
        if (!existingSet.has(ds)) {
          excludedDates.push({ date: ds, reason: reason || '미지정' });
          addedCount++;
        }
      }
      current.setDate(current.getDate() + 1);
    }
    await App.saveData('excludedDates', excludedDates);
    Toast.show(`${addedCount}일이 제외일에 추가되었습니다.`, 'success');
    App.navigate('settings');
  }

  async function removeExcludedDate(index) {
    const excludedDates = await App.loadData('excludedDates') || [];
    excludedDates.sort((a, b) => a.date.localeCompare(b.date));
    excludedDates.splice(index, 1);
    await App.saveData('excludedDates', excludedDates);
    Toast.show('제외일이 삭제되었습니다.', 'success');
    App.navigate('settings');
  }

  function changeYear() {
    const year = parseInt(document.getElementById('setting-year').value);
    App.setSchoolYear(year);
  }

  async function exportData() {
    const year = App.getSchoolYear();
    const result = await window.api.exportData(year);
    if (result.success) {
      Toast.show(`${year}학년도 데이터가 내보내기되었습니다.`, 'success');
    } else if (!result.canceled) {
      Toast.show(result.error || '내보내기 실패', 'error');
    }
  }

  async function importData() {
    const confirmed = await Modal.confirm(
      '데이터 가져오기',
      '가져온 데이터가 현재 학년도의 기존 데이터를 덮어씁니다. 계속하시겠습니까?'
    );
    if (!confirmed) return;

    const year = App.getSchoolYear();
    const result = await window.api.importData(year);
    if (result.success) {
      Toast.show('데이터를 성공적으로 가져왔습니다. 새로고침합니다.', 'success');
      App.navigate('settings');
    } else if (!result.canceled) {
      Toast.show(result.error || '가져오기 실패', 'error');
    }
  }

  async function changePassword() {
    const current = document.getElementById('current-password').value;
    const newPass = document.getElementById('new-password').value;
    if (!current || !newPass) {
      Toast.show('현재 비밀번호와 새 비밀번호를 모두 입력해주세요.', 'warning'); return;
    }
    const user = Auth.getUser();
    const result = await Auth.changePassword(user.id, current, newPass);
    if (result.success) {
      Toast.show('비밀번호가 변경되었습니다.', 'success');
    } else {
      Toast.show(result.error || '비밀번호 변경 실패', 'error');
    }
  }

  let _pendingManualData = null;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 외부 수동 배정 엑셀 가져오기 및 검증
   */
  async function importManualAssignment() {
    try {
      const settings = await App.loadData('settings') || {};
      const locations = settings.locations || [];
      if (!locations || locations.length === 0) {
        Toast.show('먼저 상단의 [감독 장소 관리]에서 감독 장소를 1곳 이상 등록하고 저장해주세요.', 'warning', 5000);
        return;
      }

      const semRadio = document.querySelector('input[name="manual-semester"]:checked');
      const selectedSemester = semRadio ? parseInt(semRadio.value) : 1;

      const result = await window.api.importXlsx();
      if (!result || result.canceled) return;
      if (!result.success) {
        Toast.show(result.error || '엑셀 파일을 읽을 수 없습니다.', 'error');
        return;
      }

      const parsed = ManualAssignmentValidator.parseManualRows(result.data);
      if (parsed.errors && parsed.errors.length > 0 && parsed.items.length === 0) {
        Toast.show(parsed.errors[0] || '데이터를 파싱하지 못했습니다.', 'warning');
        return;
      }

      if (parsed.items.length === 0) {
        Toast.show('작성된 배정 데이터가 없습니다. A열(날짜)과 B열(교사)을 작성한 후 업로드해주세요.', 'warning');
        return;
      }

      const teachers = await App.loadData('teachers') || [];
      const excludedTeachers = await App.loadData('excludedTeachers') || [];
      const excludedDates = await App.loadData('excludedDates') || [];

      if (teachers.length === 0) {
        Toast.show('등록된 교사 명단이 없습니다. 먼저 교사 명단을 업로드해주세요.', 'warning');
        return;
      }

      Toast.show(`${selectedSemester}학기 수동 배정표 적합성을 검증 중입니다...`, 'info');

      const audit = ManualAssignmentValidator.validateManualAssignment(parsed.items, {
        teachers,
        excludedTeachers,
        settings,
        excludedDates,
        selectedSemester
      });

      // 파싱 시 발생한 포맷 에러도 이슈에 포함
      if (parsed.errors && parsed.errors.length > 0) {
        parsed.errors.forEach(errStr => {
          audit.issues.unshift({
            type: 'error',
            category: '서식 미완성',
            date: '-',
            teacherName: '-',
            locationName: '-',
            message: errStr
          });
          audit.summary.errorCount++;
        });
      }

      _pendingManualData = {
        items: parsed.items,
        audit,
        fileName: result.fileName,
        teachers,
        settings,
        selectedSemester
      };

      showAuditModal(audit, result.fileName, selectedSemester);
    } catch (err) {
      console.error('Error importing manual assignment:', err);
      Toast.show('수동 배정표 가져오기 중 오류 발생: ' + err.message, 'error');
    }
  }

  function showAuditModal(audit, fileName, selectedSemester) {
    const s = audit.summary;
    const issues = audit.issues;
    const teacherCounts = audit.teacherCounts;

    const modalContent = `
      <div class="manual-audit-container">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4); padding-bottom: var(--space-3); border-bottom: 1px solid var(--border-secondary);">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="tag tag-blue" style="font-size: var(--text-xs); font-weight: 600;">${selectedSemester}학기 배정 검증</span>
              <span style="font-size: var(--text-sm); color: var(--text-secondary);">파일명: <strong>${escapeHtml(fileName || '수동배정.xlsx')}</strong></span>
            </div>
            <div style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: 3px;">
              총 ${s.totalAssignments}건 배정 (${s.totalDates}일간, ${s.totalTeachers}명 교사 참여)
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: var(--text-xs); color: var(--text-tertiary);">적합성 종합 평가</div>
            <span class="tag ${s.gradeBadge}" style="font-size: var(--text-sm); font-weight: 600; padding: 4px 10px;">
              ${s.score}점 (${s.grade})
            </span>
          </div>
        </div>

        <!-- 4대 요약 카드 -->
        <div class="card-grid" style="grid-template-columns: repeat(4, 1fr); gap: var(--space-3); margin-bottom: var(--space-4);">
          <div class="stat-card" style="padding: var(--space-3);">
            <div class="stat-info">
              <div class="stat-value" style="font-size: var(--text-lg); color: ${s.errorCount > 0 ? 'var(--accent-red)' : 'var(--accent-green)'};">
                ${s.errorCount}건
              </div>
              <div class="stat-label">심각한 오류 ❌</div>
            </div>
          </div>
          <div class="stat-card" style="padding: var(--space-3);">
            <div class="stat-info">
              <div class="stat-value" style="font-size: var(--text-lg); color: ${s.warningCount > 0 ? 'var(--accent-gold)' : 'var(--accent-green)'};">
                ${s.warningCount}건
              </div>
              <div class="stat-label">주의/경고 사항 ⚠️</div>
            </div>
          </div>
          <div class="stat-card" style="padding: var(--space-3);">
            <div class="stat-info">
              <div class="stat-value" style="font-size: var(--text-lg); color: ${s.diffCount <= 1 ? 'var(--accent-green)' : 'var(--accent-gold)'};">
                ${s.minCount}~${s.maxCount}회 <span style="font-size: var(--text-xs); font-weight: normal;">(편차 ${s.diffCount}회)</span>
              </div>
              <div class="stat-label">배정 횟수 분포</div>
            </div>
          </div>
          <div class="stat-card" style="padding: var(--space-3);">
            <div class="stat-info">
              <div class="stat-value" style="font-size: var(--text-lg); color: var(--accent-blue);">
                ${s.prefRate}%
              </div>
              <div class="stat-label">희망 요일 부합율</div>
            </div>
          </div>
        </div>

        <!-- 검증 이슈 목록 -->
        <div style="margin-bottom: var(--space-4);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-2);">
            <h4 style="font-size: var(--text-sm); font-weight: 600; color: var(--text-primary);">
              🔍 세부 검증 항목 내역 (${issues.length}건)
            </h4>
          </div>
          <div style="max-height: 220px; overflow-y: auto; border: 1px solid var(--border-secondary); border-radius: var(--radius-md); background: var(--bg-tertiary);">
            ${issues.length === 0 ? `
              <div style="padding: var(--space-6); text-align: center; color: var(--accent-green);">
                <div style="font-size: 24px; margin-bottom: var(--space-2);">🎉</div>
                <strong>발견된 결함이 없습니다!</strong>
                <p style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: 4px;">모든 배정이 등록된 장소, 교사 명단 및 제약 조건과 완벽히 일치합니다.</p>
              </div>
            ` : `
              <table class="data-table" style="width: 100%; font-size: var(--text-xs);">
                <thead>
                  <tr style="position: sticky; top: 0; background: var(--bg-secondary); z-index: 1;">
                    <th style="width: 60px;">심각도</th>
                    <th style="width: 110px;">분류</th>
                    <th style="width: 90px;">일자</th>
                    <th style="width: 80px;">교사명</th>
                    <th style="width: 90px;">감독 장소</th>
                    <th>검증 상세 내용</th>
                  </tr>
                </thead>
                <tbody>
                  ${issues.map(iss => `
                    <tr>
                      <td>
                        <span class="tag ${iss.type === 'error' ? 'tag-red' : 'tag-gold'}">
                          ${iss.type === 'error' ? '오류' : '경고'}
                        </span>
                      </td>
                      <td><strong>${escapeHtml(iss.category)}</strong></td>
                      <td>${escapeHtml(iss.date || '-')}</td>
                      <td><strong>${escapeHtml(iss.teacherName || '-')}</strong></td>
                      <td>${escapeHtml(iss.locationName || '-')}</td>
                      <td style="color: var(--text-secondary);">${escapeHtml(iss.message)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>

        <!-- 교사별 배정 횟수 현황 요약 -->
        <div>
          <h4 style="font-size: var(--text-sm); font-weight: 600; color: var(--text-primary); margin-bottom: var(--space-2);">
            👥 교사별 배정 횟수 현황 (${teacherCounts.length}명)
          </h4>
          <div style="max-height: 150px; overflow-y: auto; border: 1px solid var(--border-secondary); border-radius: var(--radius-md); background: var(--bg-tertiary); padding: var(--space-2);">
            <div style="display: flex; flex-wrap: wrap; gap: var(--space-2);">
              ${teacherCounts.map(tc => {
                let badgeClass = 'tag-blue';
                if (tc.isUnregistered) badgeClass = 'tag-red';
                else if (tc.count === 0) badgeClass = 'tag-gold';
                else if (tc.count === s.maxCount && s.diffCount > 1) badgeClass = 'tag-gold';
                return `
                  <div style="display: flex; align-items: center; gap: 4px; padding: 3px 8px; background: var(--bg-secondary); border-radius: var(--radius-sm); border: 1px solid var(--border-primary); font-size: var(--text-xs);">
                    <span style="font-weight: 500; ${tc.isUnregistered ? 'color: var(--accent-red);' : ''}">${escapeHtml(tc.name)}</span>
                    <span class="tag ${badgeClass}" style="font-size: 10px; padding: 1px 5px;">${tc.count}회</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    const modalFooter = `
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
        <div style="font-size: var(--text-xs); color: var(--text-tertiary);">
          * 반영 시 기존 ${selectedSemester}학기 배정표는 자동 스냅샷으로 백업되어 언제든 되돌릴 수 있습니다.
        </div>
        <div style="display: flex; gap: var(--space-2);">
          <button class="btn btn-outline" onclick="Modal.hide()">닫기</button>
          <button class="btn btn-primary" onclick="SettingsPage.applyManualAssignmentToDb()">
            💾 ${selectedSemester}학기 배정표에 반영 (DB 저장)
          </button>
        </div>
      </div>
    `;

    Modal.show({
      title: `📊 수동 배정 엑셀 적합성 검증 보고서 (${selectedSemester}학기)`,
      content: modalContent,
      footer: modalFooter,
      wide: true
    });
  }

  async function applyManualAssignmentToDb() {
    if (!_pendingManualData) return;
    const { items, audit, teachers, settings, selectedSemester } = _pendingManualData;

    const confirmed = await Modal.confirm(
      '배정표 DB 반영 확인',
      `총 ${items.length}건의 수동 배정 데이터를 [${selectedSemester}학기] 배정표(DB)에 저장하시겠습니까? (기존 배정 상태는 자동 백업됩니다)`
    );
    if (!confirmed) return;

    try {
      // 1. 기존 배정 스냅샷 보관 (Undo 지원)
      const existingAssignments = await App.loadData('assignments') || { semester1: {}, semester2: {} };
      const snapshots = await App.loadData('assignment_snapshots') || [];
      const newSnapshot = {
        id: 'snapshot_' + Date.now(),
        timestamp: new Date().toISOString(),
        label: `수동 엑셀 배정표 업로드 전 백업 (${selectedSemester}학기)`,
        data: JSON.parse(JSON.stringify(existingAssignments))
      };
      snapshots.unshift(newSnapshot);
      if (snapshots.length > 5) snapshots.pop();
      await App.saveData('assignment_snapshots', snapshots);

      // 2. 선택 학기 배정 데이터 DB 변환 및 저장
      const semAssignments = ManualAssignmentValidator.convertToSemesterAssignments(items, teachers, settings);
      
      const semKey = selectedSemester === 1 ? 'semester1' : 'semester2';
      existingAssignments[semKey] = semAssignments;
      await App.saveData('assignments', existingAssignments);

      Modal.hide();
      Toast.show(
        `${selectedSemester}학기 수동 배정표 ${items.length}건이 DB에 성공적으로 저장되었습니다! 캘린더 및 배정 관리에서 확인하세요.`,
        'success',
        6000
      );

      _pendingManualData = null;
      App.navigate('calendar');
    } catch (err) {
      console.error('Error applying manual assignment to DB:', err);
      Toast.show('DB 저장 처리 중 오류 발생: ' + err.message, 'error');
    }
  }

  async function downloadManualSample() {
    try {
      const settings = await App.loadData('settings') || {};
      const locations = settings.locations || [];
      if (!locations || locations.length === 0) {
        Toast.show('먼저 상단의 [감독 장소 관리]에서 감독 장소를 1곳 이상 등록하고 저장해주세요.', 'warning', 5000);
        return;
      }

      const rows = ManualAssignmentValidator.generateTemplateData(locations, 100);
      const data = [
        {
          name: '수동배정_서식',
          data: rows
        }
      ];
      const filename = `꼼런치_수동배정_서식(${locations.length}개장소_100일).xlsx`;
      const result = await window.api.exportXlsx(data, filename);
      if (result && result.success) {
        Toast.show(`수동 배정 서식(${locations.length}개 장소, 100일 분량)이 저장되었습니다.`, 'success');
      }
    } catch (err) {
      console.error('Error downloading template:', err);
      Toast.show(err.message || '서식 파일 다운로드 실패', 'error');
    }
  }

  return {
    render, saveSemesterSettings, addLocation, removeLocation, saveLocations,
    addExcludedDate, addExcludedRange, removeExcludedDate, changeYear,
    exportData, importData, changePassword,
    importManualAssignment, applyManualAssignmentToDb, downloadManualSample
  };
})();
