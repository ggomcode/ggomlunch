/**
 * 캘린더 그리드 컴포넌트
 */
const CalendarGrid = (() => {

  function render(year, month, assignments, excludedDates, semesterStart, semesterEnd, highlightTeacherId = '') {
    const weeks = DateUtils.getMonthWeeks(year, month);
    const excludedSet = new Map();
    (excludedDates || []).forEach(d => {
      excludedSet.set(d.date, d.reason);
    });

    const semStart = DateUtils.parseDate(semesterStart);
    const semEnd = DateUtils.parseDate(semesterEnd);
    const monthNames = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

    let html = `
      <div class="calendar-container">
        <div class="calendar-header">
          <button class="btn btn-icon btn-outline" onclick="CalendarPage.prevMonth()">◀</button>
          <h3 class="calendar-title">${year}년 ${monthNames[month]}</h3>
          <button class="btn btn-icon btn-outline" onclick="CalendarPage.nextMonth()">▶</button>
        </div>
        <div class="calendar-grid">
          <div class="calendar-day-header mon">월</div>
          <div class="calendar-day-header">화</div>
          <div class="calendar-day-header">수</div>
          <div class="calendar-day-header">목</div>
          <div class="calendar-day-header fri">금</div>
    `;

    for (const week of weeks) {
      for (const day of week) {
        if (!day) {
          html += `<div class="calendar-cell empty"></div>`;
          continue;
        }

        const dateStr = DateUtils.formatDate(day);
        const isOutOfSemester = semStart && semEnd && 
          (day < semStart || day > semEnd);
        const isExcluded = excludedSet.has(dateStr);
        const isCurrentDay = DateUtils.isToday(day);
        const dayAssignments = assignments ? (assignments[dateStr] || []) : [];
        const hasHighlightedTeacher = highlightTeacherId && dayAssignments.some(a => a.teacherId === highlightTeacherId);

        let cellClass = 'calendar-cell';
        if (isOutOfSemester) cellClass += ' out-of-semester';
        else if (isExcluded) cellClass += ' excluded';
        if (isCurrentDay) cellClass += ' today';
        if (hasHighlightedTeacher) cellClass += ' cal-day-highlight';

        html += `<div class="${cellClass}" data-date="${dateStr}" onclick="CalendarPage.onDayClick('${dateStr}')">`;
        html += `<div class="calendar-date">${day.getDate()}</div>`;

        if (isExcluded && !isOutOfSemester) {
          html += `<div class="calendar-excluded-reason">${excludedSet.get(dateStr) || '미지정'}</div>`;
        } else if (!isOutOfSemester && dayAssignments.length > 0) {
          html += `<div class="calendar-assignments">`;
          dayAssignments.forEach(a => {
            const locText = escapeHtml(a.locationName || '');
            const teacherText = escapeHtml(a.teacherName || '');
            const isTarget = highlightTeacherId && a.teacherId === highlightTeacherId;
            const isDimmed = highlightTeacherId && !isTarget;
            const itemClass = isTarget ? 'calendar-assignment-item cal-item-highlight' : (isDimmed ? 'calendar-assignment-item cal-item-dimmed' : 'calendar-assignment-item');

            html += `<div class="${itemClass}" title="${locText} - ${teacherText}">` +
                      `<span class="cal-loc-badge">${locText}</span>` +
                      `<span class="cal-teacher-name">${teacherText}</span>` +
                    `</div>`;
          });
          html += `</div>`;
        }

        html += `</div>`;
      }
    }

    html += `</div></div>`;
    return html;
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

  return { render };
})();
