/**
 * 날짜 유틸리티 모듈
 * 학기 범위, 수업일 계산, 요일 관련 유틸리티
 */
const DateUtils = (() => {
  const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
  const DAY_NAMES_EN = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const WEEKDAY_INDICES = [1, 2, 3, 4, 5]; // 월~금

  /**
   * 'YYYY-MM-DD' 형식의 문자열을 Date 객체로 변환
   */
  function parseDate(dateStr) {
    if (!dateStr) return null;
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  /**
   * Date 객체를 'YYYY-MM-DD' 형식 문자열로 변환
   */
  function formatDate(date) {
    if (!date) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Date 객체를 한국어 형식으로 변환 (YYYY년 M월 D일)
   */
  function formatDateKR(date) {
    if (!date) return '';
    return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
  }

  /**
   * 요일 이름 반환 (월, 화, 수, 목, 금)
   */
  function getDayName(date) {
    return DAY_NAMES[date.getDay()];
  }

  /**
   * 월~금 평일인지 확인
   */
  function isWeekday(date) {
    const day = date.getDay();
    return day >= 1 && day <= 5;
  }

  /**
   * 특정 월의 모든 날짜를 반환 (주차별 배열)
   */
  function getMonthWeeks(year, month) {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const weeks = [];
    let currentWeek = [];

    // 첫 주 빈 칸 채우기 (월요일 시작)
    let startDay = firstDay.getDay();
    if (startDay === 0) startDay = 7; // 일요일은 7
    for (let i = 1; i < startDay; i++) {
      currentWeek.push(null);
    }

    for (let d = 1; d <= lastDay.getDate(); d++) {
      const date = new Date(year, month, d);
      const dayOfWeek = date.getDay();

      // 주말은 건너뛰기
      if (dayOfWeek === 0 || dayOfWeek === 6) continue;

      currentWeek.push(date);

      if (dayOfWeek === 5 || d === lastDay.getDate()) {
        // 마지막 주 빈 칸 채우기
        while (currentWeek.length < 5) {
          currentWeek.push(null);
        }
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    if (currentWeek.length > 0) {
      while (currentWeek.length < 5) {
        currentWeek.push(null);
      }
      weeks.push(currentWeek);
    }

    return weeks;
  }

  /**
   * 학기 범위 내의 모든 평일(수업일 후보) 반환
   */
  function getSchoolDays(startDate, endDate) {
    const start = typeof startDate === 'string' ? parseDate(startDate) : startDate;
    const end = typeof endDate === 'string' ? parseDate(endDate) : endDate;
    if (!start || !end) return [];

    const days = [];
    const current = new Date(start);
    while (current <= end) {
      if (isWeekday(current)) {
        days.push(new Date(current));
      }
      current.setDate(current.getDate() + 1);
    }
    return days;
  }

  /**
   * 제외일을 뺀 실제 질서지도 배정일 반환
   */
  function getAssignmentDays(startDate, endDate, excludedDates) {
    const schoolDays = getSchoolDays(startDate, endDate);
    const excludedSet = new Set((excludedDates || []).map(d => 
      typeof d === 'string' ? d : d.date
    ));
    return schoolDays.filter(day => !excludedSet.has(formatDate(day)));
  }

  /**
   * 요일별 배정일 수 계산
   */
  function countByDayOfWeek(days) {
    const counts = { '월': 0, '화': 0, '수': 0, '목': 0, '금': 0 };
    days.forEach(day => {
      const dayName = getDayName(day);
      if (counts.hasOwnProperty(dayName)) {
        counts[dayName]++;
      }
    });
    return counts;
  }

  /**
   * 날짜가 학기 범위 내에 있는지 확인
   */
  function isInSemester(date, semesterStart, semesterEnd) {
    const d = typeof date === 'string' ? parseDate(date) : date;
    const start = typeof semesterStart === 'string' ? parseDate(semesterStart) : semesterStart;
    const end = typeof semesterEnd === 'string' ? parseDate(semesterEnd) : semesterEnd;
    if (!d || !start || !end) return false;
    return d >= start && d <= end;
  }

  /**
   * 생년월일 문자열을 Date로 파싱 (YYYY.MM.DD 또는 YYYY-MM-DD)
   */
  function parseBirthDate(dateStr) {
    if (!dateStr) return null;
    const cleaned = dateStr.replace(/\./g, '-');
    return parseDate(cleaned);
  }

  /**
   * 현재 날짜가 오늘인지 확인
   */
  function isToday(date) {
    const today = new Date();
    return date.getFullYear() === today.getFullYear() &&
           date.getMonth() === today.getMonth() &&
           date.getDate() === today.getDate();
  }

  /**
   * 한국어 요일을 영어 요일 인덱스로 변환 (월=1, 화=2, ..., 금=5)
   */
  function dayNameToIndex(dayName) {
    const map = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5 };
    return map[dayName] || -1;
  }

  /**
   * 요일 인덱스를 한국어로 변환
   */
  function indexToDayName(index) {
    return DAY_NAMES[index] || '';
  }

  return {
    parseDate,
    formatDate,
    formatDateKR,
    getDayName,
    isWeekday,
    getMonthWeeks,
    getSchoolDays,
    getAssignmentDays,
    countByDayOfWeek,
    isInSemester,
    parseBirthDate,
    isToday,
    dayNameToIndex,
    indexToDayName,
    DAY_NAMES,
    WEEKDAY_INDICES
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DateUtils;
}
