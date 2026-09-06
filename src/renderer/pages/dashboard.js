/**
 * 대시보드 페이지
 */
const DashboardPage = (() => {
  async function render() {
    const year = App.getSchoolYear();
    const settings = await App.loadData('settings');
    const teachers = await App.loadData('teachers') || [];
    const assignments = await App.loadData('assignments');
    const excludedDates = await App.loadData('excludedDates') || [];

    const activeTeachers = teachers.filter(t => t.status !== 'leave' && !t.excludeFromDuty);
    const semester1Teachers = activeTeachers.filter(t => t.semester1Active);
    const semester2Teachers = activeTeachers.filter(t => t.semester2Active);
    
    // 배정 통계
    let s1Count = 0, s2Count = 0;
    if (assignments?.semester1) {
      s1Count = Object.values(assignments.semester1).reduce((sum, arr) => sum + arr.length, 0);
    }
    if (assignments?.semester2) {
      s2Count = Object.values(assignments.semester2).reduce((sum, arr) => sum + arr.length, 0);
    }

    const today = new Date();
    const todayStr = DateUtils.formatDate(today);
    const todayAssignments = [];
    if (assignments?.semester1?.[todayStr]) {
      todayAssignments.push(...assignments.semester1[todayStr]);
    }
    if (assignments?.semester2?.[todayStr]) {
      todayAssignments.push(...assignments.semester2[todayStr]);
    }

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">대시보드</h1>
          <p class="page-description">${year}학년도 질서지도 현황</p>
        </div>
      </div>

      <!-- 통계 카드 -->
      <div class="card-grid" style="margin-bottom: var(--space-6);">
        <div class="stat-card">
          <div class="stat-icon gold">👩‍🏫</div>
          <div class="stat-info">
            <div class="stat-value">${activeTeachers.length}</div>
            <div class="stat-label">전체 배정 대상</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon blue">📋</div>
          <div class="stat-info">
            <div class="stat-value">${s1Count + s2Count}</div>
            <div class="stat-label">총 배정 건수</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">📍</div>
          <div class="stat-info">
            <div class="stat-value">${(settings?.locations || []).length}</div>
            <div class="stat-label">감독 장소</div>
          </div>
        </div>
      </div>

      <div class="card-grid">
        <!-- 오늘의 지도교사 -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">📅 오늘의 지도교사</h3>
            <span class="tag tag-blue">${DateUtils.formatDateKR(today)}</span>
          </div>
          <div class="card-body">
            ${todayAssignments.length > 0 ? `
              <div style="display: flex; flex-direction: column; gap: var(--space-2);">
                ${todayAssignments.map(a => `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: var(--space-2) var(--space-3); background: var(--bg-input); border-radius: var(--radius-sm);">
                    <span style="font-weight: 500;">${a.teacherName}</span>
                    <span class="tag tag-gold">${a.locationName}</span>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="empty-state" style="padding: var(--space-6);">
                <div class="empty-icon">📭</div>
                <p class="empty-desc">오늘은 배정된 지도교사가 없습니다.</p>
              </div>
            `}
          </div>
        </div>

        <!-- 학기별 현황 -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">📊 학기별 현황</h3>
          </div>
          <div class="card-body">
            <div style="display: flex; flex-direction: column; gap: var(--space-4);">
              <div>
                <div style="display: flex; justify-content: space-between; margin-bottom: var(--space-2); font-size: var(--text-sm);">
                  <span>1학기</span>
                  <span style="color: var(--accent-blue);">${s1Count}건 / ${semester1Teachers.length}명</span>
                </div>
                <div style="height: 8px; background: var(--bg-input); border-radius: var(--radius-full); overflow: hidden;">
                  <div style="height: 100%; width: ${s1Count > 0 ? '100' : '0'}%; background: var(--gradient-blue); border-radius: var(--radius-full); transition: width 0.5s ease;"></div>
                </div>
                <div style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: var(--space-1);">
                  ${settings?.semester1?.startDate ? `${settings.semester1.startDate} ~ ${settings.semester1.endDate}` : '기간 미설정'}
                </div>
              </div>
              <div>
                <div style="display: flex; justify-content: space-between; margin-bottom: var(--space-2); font-size: var(--text-sm);">
                  <span>2학기</span>
                  <span style="color: var(--accent-green);">${s2Count}건 / ${semester2Teachers.length}명</span>
                </div>
                <div style="height: 8px; background: var(--bg-input); border-radius: var(--radius-full); overflow: hidden;">
                  <div style="height: 100%; width: ${s2Count > 0 ? '100' : '0'}%; background: linear-gradient(135deg, var(--accent-green), var(--accent-green-dark)); border-radius: var(--radius-full); transition: width 0.5s ease;"></div>
                </div>
                <div style="font-size: var(--text-xs); color: var(--text-tertiary); margin-top: var(--space-1);">
                  ${settings?.semester2?.startDate ? `${settings.semester2.startDate} ~ ${settings.semester2.endDate}` : '기간 미설정'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return { render };
})();
