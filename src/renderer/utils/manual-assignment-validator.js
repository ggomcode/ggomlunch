/**
 * 수동 배정 엑셀 파일 파싱 및 적합성 검증 엔진
 * 필수 3열 구조: A열(날짜), B열(교사 성명), C열(감독 장소)
 * - C열 장소는 환경설정에 등록된 장소와 반드시 일치해야 함
 * - A열, B열이 비어있는 행(템플릿 미사용 행)은 자동 무시
 * - 1학기 / 2학기 개별 선택 업로드 및 학기별 정밀 검증
 */
const ManualAssignmentValidator = (() => {

  /**
   * 날짜 유연 정규화 함수
   * Excel 시리얼 번호, 'YYYY-MM-DD', 'YYYY.MM.DD', 'YYYY/MM/DD' 등 지원
   */
  function normalizeDate(val) {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    if (!str) return null;

    // 1. 숫자(Excel 시리얼 날짜, 예: 45354)
    if (!isNaN(val) && Number(val) > 30000 && Number(val) < 60000) {
      const excelEpoch = new Date(1899, 11, 30);
      const days = Number(val);
      const targetDate = new Date(excelEpoch.getTime() + days * 86400000);
      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, '0');
      const d = String(targetDate.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // 2. YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD
    const matched = str.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (matched) {
      const y = matched[1];
      const m = String(matched[2]).padStart(2, '0');
      const d = String(matched[3]).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // 3. M월 D일 또는 MM-DD 형태 처리
    const mdMatched = str.match(/^(\d{1,2})[월/.-](\d{1,2})일?/);
    if (mdMatched) {
      const curYear = new Date().getFullYear();
      const m = String(mdMatched[1]).padStart(2, '0');
      const d = String(mdMatched[2]).padStart(2, '0');
      return `${curYear}-${m}-${d}`;
    }

    return null;
  }

  /**
   * 환경설정 장소 목록 기준 100일 분량의 C열 프리셋 엑셀 서식 데이터 생성
   * @param {Array} locations - 환경설정에 등록된 장소 목록
   * @param {number} daysCount - 생성할 일수 (기본 100일)
   * @returns {Array[]} 2D 엑셀 데이터 배열
   */
  function generateTemplateData(locations, daysCount = 100) {
    if (!Array.isArray(locations) || locations.length === 0) {
      throw new Error('환경설정에 등록된 감독 장소가 없습니다. 먼저 장소를 등록해주세요.');
    }

    const rows = [
      ['날짜', '교사', '장소']
    ];

    const locNames = locations.map(l => (l.name || l).trim()).filter(n => n.length > 0);
    if (locNames.length === 0) {
      throw new Error('등록된 감독 장소 이름이 올바르지 않습니다.');
    }

    for (let day = 1; day <= daysCount; day++) {
      for (const locName of locNames) {
        rows.push(['', '', locName]);
      }
    }

    return rows;
  }

  /**
   * 엑셀 2D 배열을 수동 배정 목록으로 파싱
   * A열과 B열이 모두 비어있는 행은 자동 무시 (100일 템플릿의 미사용 행 건너뜀)
   * @param {Array[]} rawData 
   * @returns {Object} { items: Array<{ date: string, teacherName: string, locationName: string, rowNumber: number }>, errors: string[] }
   */
  function parseManualRows(rawData) {
    if (!rawData || !Array.isArray(rawData) || rawData.length === 0) {
      return { items: [], errors: ['엑셀 파일에 데이터가 비어 있습니다.'] };
    }

    const items = [];
    const errors = [];

    // 제목 행 감지: 1행의 A, B열이 날짜 형식이 아니거나 '날짜', '교사' 등 텍스트면 헤더로 건너뜀
    let startIndex = 0;
    const firstRowDate = normalizeDate(rawData[0][0]);
    const firstRowTextA = String(rawData[0][0] || '').trim();
    if (!firstRowDate || firstRowTextA === '날짜' || firstRowTextA === '일자') {
      startIndex = 1;
    }

    for (let i = startIndex; i < rawData.length; i++) {
      const row = rawData[i];
      if (!row || row.length === 0) continue;

      const rawDate = row[0];
      const rawName = row[1];
      const rawLocation = row[2]; // C열: 감독 장소

      const dateStrTrimmed = String(rawDate || '').trim();
      const nameStrTrimmed = String(rawName || '').trim();
      const locStrTrimmed = String(rawLocation || '').trim();

      // ★ 핵심: A열(날짜)과 B열(교사)이 모두 비어있으면 템플릿 미사용 행으로 간주하고 무시
      if (!dateStrTrimmed && !nameStrTrimmed) {
        continue;
      }

      // 날짜만 있고 교사가 없거나, 교사만 있고 날짜가 없는 경우 오류
      if (!dateStrTrimmed) {
        errors.push(`${i + 1}행: 교사('${nameStrTrimmed}')는 입력되었으나 날짜가 비어 있습니다.`);
        continue;
      }
      if (!nameStrTrimmed) {
        errors.push(`${i + 1}행 [${dateStrTrimmed}]: 날짜는 입력되었으나 교사 성명이 비어 있습니다.`);
        continue;
      }

      const dateStr = normalizeDate(dateStrTrimmed);
      if (!dateStr) {
        errors.push(`${i + 1}행: 날짜 형식을 인식할 수 없습니다. (입력값: '${dateStrTrimmed}')`);
        continue;
      }

      if (!locStrTrimmed) {
        errors.push(`${i + 1}행 [${dateStr} / ${nameStrTrimmed}]: C열 감독 장소가 비어 있습니다. 감독 장소를 입력해주세요.`);
        continue;
      }

      items.push({
        date: dateStr,
        teacherName: nameStrTrimmed,
        locationName: locStrTrimmed,
        rowNumber: i + 1
      });
    }

    return { items, errors };
  }

  /**
   * 기존 교사 명단 및 설정과 대조하여 종합 적합성 검증(Audit) 수행
   * @param {Array} items - 파싱된 배정 항목 목록
   * @param {Object} options - { teachers, excludedTeachers, settings, excludedDates, selectedSemester }
   */
  function validateManualAssignment(items, options = {}) {
    const {
      teachers = [],
      excludedTeachers = [],
      settings = {},
      excludedDates = [],
      selectedSemester = 1
    } = options;

    const teacherMapByName = new Map();
    teachers.forEach(t => {
      const trimmed = (t.name || '').trim();
      if (trimmed) teacherMapByName.set(trimmed, t);
    });

    const excludedTeacherMap = new Map();
    excludedTeachers.forEach(et => {
      const name = (et.name || '').trim();
      if (name) excludedTeacherMap.set(name, et);
    });

    const excludedDateSet = new Map();
    excludedDates.forEach(ed => {
      if (ed.date) excludedDateSet.set(ed.date, ed.reason || '급식 없는 날');
    });

    // 환경설정에 등록된 감독 장소 목록 확인 (대소문자/공백 무시 매핑 지원)
    const configuredLocations = settings?.locations || [];
    const configuredLocationMap = new Map();
    configuredLocations.forEach(loc => {
      const name = (loc.name || loc).trim();
      if (name) configuredLocationMap.set(name, loc);
    });

    const semSettings = selectedSemester === 1 ? settings?.semester1 : settings?.semester2;
    const semStart = semSettings?.startDate || '';
    const semEnd = semSettings?.endDate || '';

    const issues = [];
    const teacherDutyDates = new Map(); // teacherName -> Array<{ date, locationName, rowNumber, dayName }>
    const teacherPrefMatch = new Map(); // teacherName -> { preferredDay, matchCount, totalCount }

    // 1. 개별 행 단위 정밀 검사
    items.forEach(item => {
      const { date, teacherName, locationName, rowNumber } = item;
      const registeredTeacher = teacherMapByName.get(teacherName);

      // (1) C열 장소가 환경설정의 등록된 장소와 일치하는지 검사 [오류 ❌]
      if (!configuredLocationMap.has(locationName)) {
        issues.push({
          type: 'error',
          category: '미등록 감독 장소',
          date,
          teacherName,
          locationName,
          rowNumber,
          message: `'${locationName}' 장소는 환경설정에 등록되지 않은 감독 장소입니다. (환경설정 장소 목록: ${Array.from(configuredLocationMap.keys()).join(', ') || '없음'})`
        });
      }

      // (2) 미등록 교사 검사 [오류 ❌]
      if (!registeredTeacher) {
        issues.push({
          type: 'error',
          category: '미등록 교사',
          date,
          teacherName,
          locationName,
          rowNumber,
          message: `'${teacherName}' 교사는 현재 시스템 교사 명단에 등록되어 있지 않습니다. (오타 또는 명단 누락 확인 필요)`
        });
      }

      // (3) 완전 제외 교사 배정 여부 검사 [오류 ❌]
      const excludedInfo = excludedTeacherMap.get(teacherName) || (registeredTeacher?.excludeFromDuty ? registeredTeacher : null);
      if (excludedInfo) {
        if (excludedInfo.excludeType === 'full' || excludedInfo.excludeFromDuty) {
          issues.push({
            type: 'error',
            category: '제외 교사 배정',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `'${teacherName}' 교사는 완전 제외 교사(${excludedInfo.dutyRole || '제외대상'})이나 배정되었습니다.`
          });
        }
      }

      // 요일 계산
      const dObj = new Date(date + 'T00:00:00');
      const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
      const dayName = dayNames[dObj.getDay()] || '';

      // (4) 요일별 제외 교사 검사 [오류 ❌]
      if (excludedInfo && excludedInfo.excludeType === 'day' && excludedInfo.excludedDays) {
        if (excludedInfo.excludedDays[dayName]) {
          issues.push({
            type: 'error',
            category: '제외 요일 배정',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `'${teacherName}' 교사는 ${dayName}요일 제외 교사(${excludedInfo.dutyRole || ''})이나 ${dayName}요일에 배정되었습니다.`
          });
        }
      }

      // (5) 주말 배정 여부 검사 [오류 ❌]
      if (dObj.getDay() === 0 || dObj.getDay() === 6) {
        issues.push({
          type: 'error',
          category: '주말 배정',
          date,
          teacherName,
          locationName,
          rowNumber,
          message: `${date}일은 주말(${dayName}요일)입니다.`
        });
      }

      // (6) 불가 요일 위반 검사 [경고 ⚠️]
      if (registeredTeacher && registeredTeacher.unavailableDays) {
        if (registeredTeacher.unavailableDays[dayName]) {
          issues.push({
            type: 'warning',
            category: '불가 요일 위반',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `'${teacherName}' 교사는 ${dayName}요일 배정 불가로 설정되어 있으나 배정되었습니다.`
          });
        }
      }

      // (7) 선택 학기 재직 여부 검사 [경고 ⚠️]
      if (registeredTeacher) {
        if (selectedSemester === 1 && registeredTeacher.semester1Active === false) {
          issues.push({
            type: 'warning',
            category: '학기 미재직자 배정',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `'${teacherName}' 교사는 1학기 미재직 교사이나 1학기 배정에 포함되었습니다.`
          });
        } else if (selectedSemester === 2 && registeredTeacher.semester2Active === false) {
          issues.push({
            type: 'warning',
            category: '학기 미재직자 배정',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `'${teacherName}' 교사는 2학기 미재직 교사이나 2학기 배정에 포함되었습니다.`
          });
        }
      }

      // (8) 학기 기간(개학식~방학식) 유효성 검사 [경고 ⚠️]
      if (semStart && semEnd) {
        if (date < semStart || date > semEnd) {
          issues.push({
            type: 'warning',
            category: '학기 기간 외 배정',
            date,
            teacherName,
            locationName,
            rowNumber,
            message: `${date}일은 ${selectedSemester}학기 운영 기간(${semStart} ~ ${semEnd})을 벗어난 날짜입니다.`
          });
        }
      }

      // (9) 급식 없는 날(제외일) 배정 검사 [경고 ⚠️]
      if (excludedDateSet.has(date)) {
        issues.push({
          type: 'warning',
          category: '급식 없는 날 배정',
          date,
          teacherName,
          locationName,
          rowNumber,
          message: `${date}일은 급식 없는 날(${excludedDateSet.get(date)})로 등록되어 있으나 배정되었습니다.`
        });
      }

      // 교사별 배정 일정 수집
      if (!teacherDutyDates.has(teacherName)) {
        teacherDutyDates.set(teacherName, []);
      }
      teacherDutyDates.get(teacherName).push({ date, locationName, rowNumber, dayName });

      // 희망 요일 통계
      if (registeredTeacher) {
        if (!teacherPrefMatch.has(teacherName)) {
          teacherPrefMatch.set(teacherName, {
            preferredDay: registeredTeacher.preferredDay || '없음',
            matchCount: 0,
            totalCount: 0
          });
        }
        const prefInfo = teacherPrefMatch.get(teacherName);
        prefInfo.totalCount++;
        if (registeredTeacher.preferredDay && registeredTeacher.preferredDay === dayName) {
          prefInfo.matchCount++;
        }
      }
    });

    // 2. 일자별 동일 교사 중복 배정 검사 [오류 ❌]
    const dateTeacherMap = new Map(); // date -> Map<teacherName, rowNumbers[]>
    items.forEach(item => {
      if (!dateTeacherMap.has(item.date)) dateTeacherMap.set(item.date, new Map());
      const tMap = dateTeacherMap.get(item.date);
      if (!tMap.has(item.teacherName)) tMap.set(item.teacherName, []);
      tMap.get(item.teacherName).push(item.rowNumber);
    });

    dateTeacherMap.forEach((tMap, dateStr) => {
      tMap.forEach((rowNums, tName) => {
        if (rowNums.length > 1) {
          issues.push({
            type: 'error',
            category: '동일 날짜 교사 중복',
            date: dateStr,
            teacherName: tName,
            rowNumber: rowNums.join(', '),
            message: `'${tName}' 교사가 ${dateStr} 일자에 ${rowNums.length}곳에 중복 배정되었습니다. (행번호: ${rowNums.join(', ')})`
          });
        }
      });
    });

    // 3. 일자별 동일 장소 2인 이상 중복 배정 검사 [오류 ❌]
    const dateLocMap = new Map(); // date -> Map<locationName, Array<{ teacherName, rowNumber }>>
    items.forEach(item => {
      if (!dateLocMap.has(item.date)) dateLocMap.set(item.date, new Map());
      const lMap = dateLocMap.get(item.date);
      if (!lMap.has(item.locationName)) lMap.set(item.locationName, []);
      lMap.get(item.locationName).push({ teacherName: item.teacherName, rowNumber: item.rowNumber });
    });

    dateLocMap.forEach((lMap, dateStr) => {
      lMap.forEach((assignedList, locName) => {
        if (assignedList.length > 1) {
          const names = assignedList.map(a => a.teacherName).join(', ');
          const rowNums = assignedList.map(a => a.rowNumber).join(', ');
          issues.push({
            type: 'error',
            category: '동일 장소 중복 배정',
            date: dateStr,
            locationName: locName,
            rowNumber: rowNums,
            message: `${dateStr} 일자 '${locName}' 장소에 2명 이상의 교사(${names})가 중복 배정되었습니다. (행번호: ${rowNums})`
          });
        }
      });
    });

    // 4. 연속 배정 및 쿨다운 간격(최소 3일) 검사 [경고 ⚠️]
    teacherDutyDates.forEach((dutyList, tName) => {
      dutyList.sort((a, b) => a.date.localeCompare(b.date));
      for (let i = 0; i < dutyList.length - 1; i++) {
        const cur = new Date(dutyList[i].date + 'T00:00:00');
        const next = new Date(dutyList[i + 1].date + 'T00:00:00');
        const diffDays = Math.round((next - cur) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) continue; // 동일 일자 중복은 상단에서 검출

        if (diffDays === 1) {
          issues.push({
            type: 'warning',
            category: '연속 배정',
            date: `${dutyList[i].date} ~ ${dutyList[i + 1].date}`,
            teacherName: tName,
            rowNumber: `${dutyList[i].rowNumber}, ${dutyList[i + 1].rowNumber}`,
            message: `'${tName}' 교사가 ${dutyList[i].date}일과 ${dutyList[i + 1].date}일에 연속(1일 간격) 배정되었습니다.`
          });
        } else if (diffDays <= 2) {
          issues.push({
            type: 'warning',
            category: '간격 부족 배정',
            date: `${dutyList[i].date} ~ ${dutyList[i + 1].date}`,
            teacherName: tName,
            rowNumber: `${dutyList[i].rowNumber}, ${dutyList[i + 1].rowNumber}`,
            message: `'${tName}' 교사의 배정 간격이 ${diffDays}일로 너무 좁습니다. (권장 간격 3일 이상)`
          });
        }
      }
    });

    // 5. 배정 횟수 공평성 분석
    const registeredActiveTeachers = teachers.filter(t => {
      if (t.excludeFromDuty || t.status === 'leave') return false;
      const isExcluded = excludedTeachers.some(et => et.id === t.id && et.excludeType === 'full');
      if (isExcluded) return false;
      if (selectedSemester === 1 && t.semester1Active === false) return false;
      if (selectedSemester === 2 && t.semester2Active === false) return false;
      return true;
    });

    const teacherCountList = [];
    registeredActiveTeachers.forEach(t => {
      const assignedDuties = teacherDutyDates.get(t.name) || [];
      teacherCountList.push({
        id: t.id,
        name: t.name,
        count: assignedDuties.length,
        birthDate: t.birthDate || '',
        preferredDay: t.preferredDay || '없음'
      });
    });

    // 미등록자이지만 엑셀에 있던 교사들도 집계에 추가
    teacherDutyDates.forEach((duties, tName) => {
      if (!registeredActiveTeachers.some(t => t.name === tName)) {
        teacherCountList.push({
          id: `unreg_${tName}`,
          name: tName,
          count: duties.length,
          birthDate: '-',
          preferredDay: '미등록',
          isUnregistered: true
        });
      }
    });

    const counts = teacherCountList.filter(t => !t.isUnregistered).map(t => t.count);
    const minCount = counts.length > 0 ? Math.min(...counts) : 0;
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    const diffCount = maxCount - minCount;

    if (diffCount > 1) {
      issues.push({
        type: 'warning',
        category: '배정 횟수 불균형',
        date: '전체 일정',
        teacherName: '전체 교사',
        message: `교사별 배정 횟수 편차가 ${diffCount}회(최소 ${minCount}회, 최대 ${maxCount}회)로 1회를 초과하여 불균형합니다.`
      });
    }

    // 0회 미배정 교사 탐지
    const zeroTeachers = teacherCountList.filter(t => !t.isUnregistered && t.count === 0);
    if (zeroTeachers.length > 0) {
      issues.push({
        type: 'warning',
        category: '미배정 교사 존재',
        date: '전체 일정',
        teacherName: zeroTeachers.map(t => t.name).join(', '),
        message: `${selectedSemester}학기 배정 대상 교사 중 한 번도 배정되지 않은 교사가 ${zeroTeachers.length}명 있습니다. (${zeroTeachers.map(t => t.name).join(', ')})`
      });
    }

    // 6. 희망 요일 만족도 계산
    let totalPrefCount = 0;
    let totalMatchCount = 0;
    teacherPrefMatch.forEach(p => {
      if (p.preferredDay && p.preferredDay !== '없음') {
        totalPrefCount += p.totalCount;
        totalMatchCount += p.matchCount;
      }
    });
    const prefRate = totalPrefCount > 0 ? Math.round((totalMatchCount / totalPrefCount) * 100) : 100;

    // 7. 종합 적합성 점수 산출
    let score = 100;
    const errorCount = issues.filter(i => i.type === 'error').length;
    const warningCount = issues.filter(i => i.type === 'warning').length;

    score -= errorCount * 15;
    score -= warningCount * 3;
    if (diffCount > 1) score -= (diffCount - 1) * 5;
    if (score < 0) score = 0;

    let grade = '매우 양호';
    let gradeBadge = 'tag-green';
    if (score < 60) {
      grade = '개선 시급 (심각한 오류 포함)';
      gradeBadge = 'tag-red';
    } else if (score < 80) {
      grade = '주의 필요 (경고 다수)';
      gradeBadge = 'tag-gold';
    } else if (score < 90) {
      grade = '양호';
      gradeBadge = 'tag-blue';
    }

    const uniqueDates = Array.from(new Set(items.map(i => i.date))).sort();

    return {
      summary: {
        semester: selectedSemester,
        totalAssignments: items.length,
        totalDates: uniqueDates.length,
        totalTeachers: teacherDutyDates.size,
        errorCount,
        warningCount,
        minCount,
        maxCount,
        diffCount,
        prefRate,
        score,
        grade,
        gradeBadge
      },
      issues,
      teacherCounts: teacherCountList.sort((a, b) => b.count - a.count),
      items,
      uniqueDates
    };
  }

  /**
   * 수동 배정 목록을 선택된 학기 전용 assignments DB 구조로 변환
   * @param {Array} items
   * @param {Array} teachers
   * @param {Object} settings
   * @returns {Object} { [dateStr]: Array<{ teacherId, teacherName, locationId, locationName }> }
   */
  function convertToSemesterAssignments(items, teachers, settings) {
    const teacherMapByName = new Map();
    teachers.forEach(t => {
      const trimmed = (t.name || '').trim();
      if (trimmed) teacherMapByName.set(trimmed, t);
    });

    const locations = settings?.locations || [];
    const locationMap = new Map();
    locations.forEach(loc => {
      const name = (loc.name || loc).trim();
      if (name) locationMap.set(name, loc);
    });

    // 날짜별 그룹핑
    const byDate = new Map();
    items.forEach(item => {
      if (!byDate.has(item.date)) byDate.set(item.date, []);
      byDate.get(item.date).push(item);
    });

    const semAssignments = {};

    byDate.forEach((dateItems, dateStr) => {
      const dutyList = [];
      dateItems.forEach((dItem, idx) => {
        const teacher = teacherMapByName.get(dItem.teacherName);
        const teacherId = teacher ? teacher.id : `manual_${dItem.teacherName}`;

        let locId = `loc_${idx + 1}`;
        let locName = dItem.locationName || `장소 ${idx + 1}`;

        if (locationMap.has(dItem.locationName)) {
          const matchedLoc = locationMap.get(dItem.locationName);
          locId = matchedLoc.id || matchedLoc.name || `loc_${idx + 1}`;
          locName = matchedLoc.name || matchedLoc;
        }

        dutyList.push({
          teacherId,
          teacherName: dItem.teacherName,
          locationId: locId,
          locationName: locName
        });
      });

      semAssignments[dateStr] = dutyList;
    });

    return semAssignments;
  }

  return {
    normalizeDate,
    generateTemplateData,
    parseManualRows,
    validateManualAssignment,
    convertToSemesterAssignments
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ManualAssignmentValidator;
}
