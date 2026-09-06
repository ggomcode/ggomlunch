/**
 * xlsx 파일 파서 모듈
 * A~L 12컬럼 형식 전용
 * A:순번, B:성명, C:생년월일, D:1학기재직, E:2학기재직,
 * F:희망요일, G:월불가, H:화불가, I:수불가, J:목불가, K:금불가, L:중식비희망
 */
const XlsxParser = (() => {
  /**
   * xlsx 데이터(2D 배열)를 교사 객체 배열로 변환
   * @param {Array[]} rawData - xlsx에서 읽은 2D 배열 데이터
   * @returns {Object} { teachers: Array, error: string|null }
   */
  function parseTeacherData(rawData) {
    if (!rawData || rawData.length < 2) {
      return { teachers: [], error: '데이터가 부족합니다. 1행은 컬럼 제목, 2행부터 교사 데이터가 필요합니다.' };
    }

    const header = rawData[0].map(h => String(h || '').trim());
    
    // 12컬럼 형식 검증
    if (header.length < 6) {
      return { teachers: [], error: '컬럼 수가 부족합니다. A~L 열(최소 6열 이상)이 필요합니다.' };
    }

    let teachers = [];
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      if (!row || row.length === 0) continue;
      
      const teacher = parseRow(row, i);
      if (teacher && teacher.name) {
        teachers.push(teacher);
      }
    }

    return { teachers, error: null };
  }

  /**
   * 12컬럼 형식 행 파싱
   * A(0):순번, B(1):성명, C(2):생년월일, D(3):1학기재직, E(4):2학기재직,
   * F(5):희망요일, G(6):월불가, H(7):화불가, I(8):수불가, J(9):목불가, K(10):금불가, L(11):중식비희망
   */
  function parseRow(row, index) {
    const name = String(row[1] || '').trim();
    if (!name) return null;

    return {
      id: `teacher_${index}`,
      seq: row[0] || index,
      name: name,
      birthDate: normalizeBirthDate(row[2]),
      semester1Active: isActive(row[3]),
      semester2Active: isActive(row[4]),
      preferredDay: normalizeDay(String(row[5] || '')),
      unavailableDays: {
        '월': isMarked(row[6]),
        '화': isMarked(row[7]),
        '수': isMarked(row[8]),
        '목': isMarked(row[9]),
        '금': isMarked(row[10])
      },
      excludeFromDuty: isMarked(row[11]),
      status: 'active',
      semester1Count: 0,
      semester2Count: 0
    };
  }

  /**
   * 생년월일 형식 정규화 → YYYY-MM-DD (엑셀 날짜 시리얼 번호 및 문자열 모두 지원)
   */
  function normalizeBirthDate(val) {
    if (val === undefined || val === null || val === '') return '';
    const num = Number(val);
    if (!isNaN(num) && num > 1000 && num < 100000) {
      if (typeof XLSX !== 'undefined' && XLSX.SSF && XLSX.SSF.parse_date_code) {
        const parsed = XLSX.SSF.parse_date_code(num);
        if (parsed) {
          const y = parsed.y;
          const m = String(parsed.m).padStart(2, '0');
          const d = String(parsed.d).padStart(2, '0');
          return `${y}-${m}-${d}`;
        }
      }
      const date = new Date(Math.round((num - 25569) * 86400 * 1000));
      const y = date.getUTCFullYear();
      const m = String(date.getUTCMonth() + 1).padStart(2, '0');
      const d = String(date.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const dateStr = String(val).trim();
    const cleaned = dateStr.replace(/[./]/g, '-');
    const match = cleaned.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
      return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    }
    return dateStr;
  }

  /**
   * 요일 정규화
   */
  function normalizeDay(dayStr) {
    const day = dayStr.trim();
    const validDays = ['월', '화', '수', '목', '금'];
    if (validDays.includes(day)) return day;
    for (const d of validDays) {
      if (day.includes(d)) return d;
    }
    return '';
  }

  /**
   * 재직 여부 확인
   */
  function isActive(value) {
    if (value === undefined || value === null) return true;
    const str = String(value).trim();
    if (str === '' || str === '재직' || str === 'O' || str === 'o' || str === '○' || str === '1') return true;
    if (str === '휴직' || str === 'X' || str === 'x' || str === '×' || str === '0' || str === '미재직') return false;
    return true;
  }

  /**
   * 체크 표시 여부 확인 (빈셀이 아니면 체크된 것)
   */
  function isMarked(value) {
    if (value === undefined || value === null) return false;
    const str = String(value).trim();
    return str !== '' && str !== '0';
  }

  return {
    parseTeacherData,
    normalizeBirthDate,
    normalizeDay
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XlsxParser;
}
