/**
 * ★ 자동 배정 알고리즘 엔진
 * 
 * 배정 원칙:
 * 1. 희망 요일 우선 배정
 * 2. 불가 요일 제외
 * 3. 최대-최소 배정 횟수 차이 ≤ 1
 * 4. 차이 불가피 시 연장자 우대 (1회 적게)
 * 5. 2학기 시 1학기 적게 배정된 교사에게 +1 보정
 * 6. 감독 장소를 교사별 골고루 공평하게 배정
 * 7. 제외 교사의 특정 요일 제외도 지원
 */
const AssignmentEngine = (() => {
  const DateUtils = typeof globalThis.DateUtils !== 'undefined' ? globalThis.DateUtils : (typeof require !== 'undefined' ? require('./date-utils') : null);

  /**
   * 자동 배정 실행
   */
  function autoAssign(params) {
    const { teachers, settings, excludedDates, excludedTeachers, semester, existingAssignments } = params;
    
    // 1단계: 배정 대상 교사 확정
    const eligibleTeachers = getEligibleTeachers(teachers, excludedTeachers, semester);
    if (eligibleTeachers.length === 0) {
      return { assignments: {}, summary: null, errors: ['배정 대상 교사가 없습니다.'] };
    }

    // 2단계: 배정일 계산
    const semesterSettings = semester === 1 ? settings.semester1 : settings.semester2;
    if (!semesterSettings.startDate || !semesterSettings.endDate) {
      return { assignments: {}, summary: null, errors: ['학기 시작일과 종료일을 설정해주세요.'] };
    }

    const assignmentDays = DateUtils.getAssignmentDays(
      semesterSettings.startDate,
      semesterSettings.endDate,
      excludedDates
    );

    if (assignmentDays.length === 0) {
      return { assignments: {}, summary: null, errors: ['배정 가능한 수업일이 없습니다.'] };
    }

    const locations = settings.locations || [];
    if (locations.length === 0) {
      return { assignments: {}, summary: null, errors: ['감독 장소를 설정해주세요.'] };
    }

    // 3단계: 요일별 배정일 분류
    const dayGroups = groupByDayOfWeek(assignmentDays);
    
    // 4단계: 교사별 배정 횟수 계산
    const totalSlots = assignmentDays.length * locations.length;
    const teacherCount = eligibleTeachers.length;
    const baseCount = Math.floor(totalSlots / teacherCount);
    const extraCount = totalSlots % teacherCount;

    // 5단계: 2학기 보정 (1학기 상세 배정 또는 수동 입력 횟수 반영)
    let semester1Counts = {};
    if (semester === 2) {
      const s1Assignments = existingAssignments?.semester1 || {};
      const s1HasDuties = Object.values(s1Assignments).some(arr => Array.isArray(arr) && arr.length > 0);
      if (s1HasDuties) {
        semester1Counts = countTeacherAssignments(s1Assignments);
      } else if (existingAssignments?.semester1ManualCounts && Object.keys(existingAssignments.semester1ManualCounts).length > 0) {
        semester1Counts = { ...existingAssignments.semester1ManualCounts };
      } else {
        (teachers || []).forEach(t => {
          if (t.semester1Count !== undefined && t.semester1Count !== null && Number(t.semester1Count) > 0) {
            semester1Counts[t.id] = Number(t.semester1Count);
          }
        });
      }
    }

    // 학기별 배정 우선순위 규칙 (1학기 기본: youngest_first, 2학기 기본: oldest_first)
    const priorityRule = semesterSettings?.priority || (semester === 1 ? 'youngest_first' : 'oldest_first');

    // 6단계: 교사별 목표 횟수 결정
    const teacherTargets = calculateTargets(
      eligibleTeachers, baseCount, extraCount, semester, semester1Counts, priorityRule
    );

    // 교사 우선순위 랭크 맵 (일자별 배정 시 동점자 우선순위 결정용)
    const priorityRankMap = new Map();
    sortTeachersByPriority(eligibleTeachers, priorityRule).forEach((t, i) => priorityRankMap.set(t.id, i));

    // 7단계: 일자별 교사 배정(쿨다운 & 요일 다변화 반영) + 장소 공평 배정
    const minDutyIntervalDays = settings?.minDutyIntervalDays !== undefined ? parseInt(settings.minDutyIntervalDays) : 3;
    const diversifyWeekdays = settings?.diversifyWeekdays !== false;

    const assignments = {};
    const teacherAssignedDays = {};
    const teacherCurrentCounts = {};
    const teacherLocationCounts = {}; // 장소 공평 배정 추적
    const teacherLastAssignedDate = {}; // 쿨다운(배정 간격) 추적
    const teacherDayOfWeekCounts = {}; // 요일별 배정 횟수 추적

    eligibleTeachers.forEach(t => {
      teacherAssignedDays[t.id] = new Set();
      teacherCurrentCounts[t.id] = 0;
      teacherLocationCounts[t.id] = {};
      teacherLastAssignedDate[t.id] = null;
      teacherDayOfWeekCounts[t.id] = { '월': 0, '화': 0, '수': 0, '목': 0, '금': 0 };
      locations.forEach(loc => {
        const locId = loc.id || loc.name || loc;
        teacherLocationCounts[t.id][locId] = 0;
      });
    });

    // 제외 교사의 요일별 제외 맵
    const excludedDayMap = buildExcludedDayMap(excludedTeachers);

    // 날짜를 시간 순서대로(Chronological) 순회하며 연속 배정 방지 및 공평 배정 수행
    for (const day of assignmentDays) {
      const dateStr = DateUtils.formatDate(day);
      const dayName = DateUtils.getDayName(day);
      assignments[dateStr] = [];

      let availableTeachers = getAvailableTeachersForDay(
        eligibleTeachers, dayName, dateStr, day,
        teacherAssignedDays, teacherCurrentCounts, teacherTargets,
        excludedDayMap, priorityRankMap,
        teacherLastAssignedDate, teacherDayOfWeekCounts,
        minDutyIntervalDays, diversifyWeekdays
      );

      const slotsNeeded = Math.min(locations.length, eligibleTeachers.length);

      // 목표 횟수 제한으로 인해 가용 교사가 부족한 경우 완화 충원
      if (availableTeachers.length < slotsNeeded) {
        const relaxed = getRelaxedTeachersForDay(
          eligibleTeachers, dayName, dateStr, day,
          teacherAssignedDays, teacherCurrentCounts,
          excludedDayMap, priorityRankMap,
          availableTeachers
        );
        availableTeachers = availableTeachers.concat(relaxed);
      }

      // 장소 공평 배정: 교사를 장소에 배정할 때, 해당 교사가 가장 적게 배정된 장소에 우선 배정
      const teachersForDay = availableTeachers.slice(0, slotsNeeded);
      const locationAssignment = assignLocationsFairly(teachersForDay, locations, teacherLocationCounts);

      for (const { teacher, location } of locationAssignment) {
        const locId = location.id || location.name || location;
        const locName = location.name || location;

        assignments[dateStr].push({
          teacherId: teacher.id,
          teacherName: teacher.name,
          locationId: locId,
          locationName: locName
        });

        teacherAssignedDays[teacher.id].add(dateStr);
        teacherCurrentCounts[teacher.id]++;
        teacherLocationCounts[teacher.id][locId]++;
        teacherLastAssignedDate[teacher.id] = day;
        if (teacherDayOfWeekCounts[teacher.id][dayName] !== undefined) {
          teacherDayOfWeekCounts[teacher.id][dayName]++;
        }
      }
    }

    // 8단계: 검증
    const errors = validateAssignments(assignments, eligibleTeachers, teacherCurrentCounts, teacherTargets, excludedDayMap);
    
    // 9단계: 요약
    const summary = generateSummary(eligibleTeachers, teacherCurrentCounts, assignmentDays, locations, priorityRule);

    return { assignments, summary, errors };
  }

  /**
   * 장소 공평 배정: 교사별로 가장 적게 배정된 장소에 우선 배정
   */
  function assignLocationsFairly(teachers, locations, teacherLocationCounts) {
    const result = [];
    const usedLocations = new Set();

    // 각 장소별로, 해당 장소에 가장 적게 배정된 교사를 매칭
    // Hungarian algorithm의 간소화 버전: 탐욕적 매칭
    const pairs = [];
    
    for (const teacher of teachers) {
      for (const location of locations) {
        const locId = location.id || location.name || location;
        const count = (teacherLocationCounts[teacher.id] || {})[locId] || 0;
        pairs.push({ teacher, location, locId, count });
      }
    }

    // 배정 횟수가 적은 쌍부터 정렬
    pairs.sort((a, b) => a.count - b.count);

    const assignedTeachers = new Set();
    const assignedLocations = new Set();

    for (const pair of pairs) {
      if (assignedTeachers.has(pair.teacher.id)) continue;
      if (assignedLocations.has(pair.locId)) continue;
      
      result.push({ teacher: pair.teacher, location: pair.location });
      assignedTeachers.add(pair.teacher.id);
      assignedLocations.add(pair.locId);

      if (result.length >= Math.min(teachers.length, locations.length)) break;
    }

    return result;
  }

  /**
   * 배정 대상 교사 필터링
   */
  function getEligibleTeachers(teachers, excludedTeachers, semester) {
    const fullyExcluded = (excludedTeachers || []).filter(t => t.fullExclusion !== false);
    const fullyExcludedIds = new Set(fullyExcluded.map(t => t.teacherId || t.id));
    const fullyExcludedNames = new Set(fullyExcluded.map(t => (t.name || '').trim()).filter(Boolean));
    
    return teachers.filter(t => {
      const tName = (t.name || '').trim();
      if (fullyExcludedIds.has(t.id) || fullyExcludedNames.has(tName)) return false;
      if (t.excludeFromDuty) return false;
      if (semester === 1 && !t.semester1Active) return false;
      if (semester === 2 && !t.semester2Active) return false;
      if (t.status === 'leave') return false;
      return true;
    });
  }

  /**
   * 제외 교사의 요일별 제외 맵 구성
   * { teacherId: Set(['월', '금']), teacherName: Set(['월', '금']) } 형태
   */
  function buildExcludedDayMap(excludedTeachers) {
    const map = {};
    (excludedTeachers || []).forEach(t => {
      if (t.fullExclusion === false && t.excludedDays && t.excludedDays.length > 0) {
        const daysSet = new Set(t.excludedDays);
        if (t.teacherId || t.id) map[t.teacherId || t.id] = daysSet;
        if (t.name) map[(t.name || '').trim()] = daysSet;
      }
    });
    return map;
  }

  /**
   * 요일별 날짜 그룹화
   */
  function groupByDayOfWeek(days) {
    const groups = { '월': [], '화': [], '수': [], '목': [], '금': [] };
    days.forEach(day => {
      const dayName = DateUtils.getDayName(day);
      if (groups[dayName]) {
        groups[dayName].push(day);
      }
    });
    return groups;
  }

  /**
   * 기존 배정에서 교사별 횟수 집계
   */
  function countTeacherAssignments(assignments) {
    const counts = {};
    Object.values(assignments).forEach(dayAssignments => {
      (dayAssignments || []).forEach(a => {
        counts[a.teacherId] = (counts[a.teacherId] || 0) + 1;
      });
    });
    return counts;
  }

  /**
   * 배정 우선순위 기준에 따른 교사 정렬
   * @param {Array} teachers - 교사 목록
   * @param {string} priorityRule - 'youngest_first' | 'oldest_first' | 'middle_first' | 'seq_first'
   */
  function sortTeachersByPriority(teachers, priorityRule = 'youngest_first') {
    const list = [...teachers];

    if (priorityRule === 'seq_first') {
      return list.sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
    }

    // 1. 유효한 생년월일 수집 및 중간나이대(중앙값) 계산
    const validBirthTimes = teachers
      .map(t => DateUtils.parseBirthDate(t.birthDate))
      .filter(d => d && !isNaN(d.getTime()))
      .map(d => d.getTime())
      .sort((a, b) => a - b);

    // 유효한 생년월일이 있는 경우 중앙값(median), 없으면 기본 기준(1985년생) 적용
    let medianTime;
    if (validBirthTimes.length > 0) {
      const mid = Math.floor(validBirthTimes.length / 2);
      medianTime = validBirthTimes.length % 2 === 0
        ? Math.round((validBirthTimes[mid - 1] + validBirthTimes[mid]) / 2)
        : validBirthTimes[mid];
    } else {
      medianTime = new Date('1985-01-01').getTime();
    }

    // 교사별 유효 나이 타임스탬프 및 생년월일 누락 여부 추출
    function getTeacherTimeInfo(t) {
      const parsed = DateUtils.parseBirthDate(t.birthDate);
      if (parsed && !isNaN(parsed.getTime())) {
        return { time: parsed.getTime(), isMissing: false };
      }
      return { time: medianTime, isMissing: true };
    }

    if (priorityRule === 'middle_first') {
      // 중간 연령대 우선 배정: 중앙 타임스탬프와의 시간 차이(절댓값)가 적은 교사 우선
      // 생년월일이 없는 교사는 중간나이대(medianTime)로 설정되므로 차이가 0(최우선)이 됨
      return list.sort((a, b) => {
        const infoA = getTeacherTimeInfo(a);
        const infoB = getTeacherTimeInfo(b);

        const distA = Math.abs(infoA.time - medianTime);
        const distB = Math.abs(infoB.time - medianTime);

        if (distA !== distB) {
          return distA - distB; // 중간나이에 가까운 순
        }

        // 거리가 같거나 둘 다 생년월일이 없는 경우 가나다 순 정렬
        if (infoA.isMissing && infoB.isMissing) {
          return (a.name || '').localeCompare(b.name || '', 'ko');
        }
        return (a.name || '').localeCompare(b.name || '', 'ko');
      });
    }

    if (priorityRule === 'oldest_first') {
      // 생년월일 빠른 순 (연장자 우선: 1965년생 > 중간나이대(미입력) > 1995년생)
      return list.sort((a, b) => {
        const infoA = getTeacherTimeInfo(a);
        const infoB = getTeacherTimeInfo(b);
        // 둘 다 생년월일이 없는 경우 가나다 순 정렬
        if (infoA.isMissing && infoB.isMissing) {
          return (a.name || '').localeCompare(b.name || '', 'ko');
        }
        if (infoA.time !== infoB.time) {
          return infoA.time - infoB.time;
        }
        return (a.name || '').localeCompare(b.name || '', 'ko');
      });
    }

    // 기본값: youngest_first (생년월일 늦은 순, 연소자 우선: 1995년생 > 중간나이대(미입력) > 1965년생)
    return list.sort((a, b) => {
      const infoA = getTeacherTimeInfo(a);
      const infoB = getTeacherTimeInfo(b);
      // 둘 다 생년월일이 없는 경우 가나다 순 정렬
      if (infoA.isMissing && infoB.isMissing) {
        return (a.name || '').localeCompare(b.name || '', 'ko');
      }
      if (infoA.time !== infoB.time) {
        return infoB.time - infoA.time; // 늦은 날짜(연소자) 먼저
      }
      return (a.name || '').localeCompare(b.name || '', 'ko');
    });
  }

  /**
   * 교사별 목표 배정 횟수 계산
   */
  function calculateTargets(teachers, baseCount, extraCount, semester, semester1Counts, priorityRule = 'youngest_first') {
    const targets = {};
    
    // 설정된 우선순위 기준으로 교사 정렬
    const sorted = sortTeachersByPriority(teachers, priorityRule);

    if (semester === 2 && Object.keys(semester1Counts).length > 0) {
      const allTeacherIds = sorted.map(t => t.id);
      const s1Counts = allTeacherIds.map(id => semester1Counts[id] || 0);
      const maxS1 = Math.max(...s1Counts, 0);

      sorted.forEach((teacher, index) => {
        const s1Count = semester1Counts[teacher.id] || 0;
        const deficit = maxS1 - s1Count;
        const isNew = !semester1Counts.hasOwnProperty(teacher.id);
        
        if (isNew) {
          targets[teacher.id] = baseCount + (index < extraCount ? 1 : 0);
        } else {
          targets[teacher.id] = baseCount + (index < extraCount ? 1 : 0);
          if (deficit > 0) {
            targets[teacher.id] += 1;
          }
        }
      });

      // 총합 조정
      const totalTarget = Object.values(targets).reduce((sum, v) => sum + v, 0);
      const totalSlots = (baseCount * sorted.length) + extraCount;
      
      if (totalTarget > totalSlots) {
        let excess = totalTarget - totalSlots;
        for (let i = 0; i < sorted.length && excess > 0; i++) {
          if (targets[sorted[i].id] > baseCount) {
            targets[sorted[i].id]--;
            excess--;
          }
        }
      }
    } else {
      sorted.forEach((teacher, index) => {
        targets[teacher.id] = baseCount + (index < extraCount ? 1 : 0);
      });
    }

    return targets;
  }

  /**
   * 특정 날짜에 배정 가능한 교사 (쿨다운, 요일 다변화, 희망 요일, 우선순위 정렬 포함)
   */
  function getAvailableTeachersForDay(
    teachers, dayName, dateStr, currentDate,
    assignedDays, currentCounts, targets,
    excludedDayMap, priorityRankMap,
    lastAssignedDates, dayOfWeekCounts,
    minIntervalDays, diversifyWeekdays
  ) {
    const available = teachers.filter(t => {
      if (assignedDays[t.id].has(dateStr)) return false;
      if (t.unavailableDays && t.unavailableDays[dayName]) return false;
      if (currentCounts[t.id] >= (targets[t.id] || 0)) return false;
      // 요일별 제외 교사 체크
      const tName = (t.name || '').trim();
      if ((excludedDayMap[t.id] && excludedDayMap[t.id].has(dayName)) ||
          (excludedDayMap[tName] && excludedDayMap[tName].has(dayName))) return false;
      return true;
    });

    available.sort((a, b) => {
      // 1. 쿨다운(최소 배정 간격) 위반 페널티 (위반 시 후순위로 배치)
      let aCooldown = 0, bCooldown = 0;
      if (minIntervalDays > 1 && lastAssignedDates) {
        if (lastAssignedDates[a.id]) {
          const diffA = Math.round((currentDate.getTime() - lastAssignedDates[a.id].getTime()) / (1000 * 60 * 60 * 24));
          if (diffA < minIntervalDays) aCooldown = (minIntervalDays - diffA) * 1000;
        }
        if (lastAssignedDates[b.id]) {
          const diffB = Math.round((currentDate.getTime() - lastAssignedDates[b.id].getTime()) / (1000 * 60 * 60 * 24));
          if (diffB < minIntervalDays) bCooldown = (minIntervalDays - diffB) * 1000;
        }
      }
      if (aCooldown !== bCooldown) return aCooldown - bCooldown;

      // 2. 희망 요일 우선
      const aPreferred = a.preferredDay === dayName ? -400 : 0;
      const bPreferred = b.preferredDay === dayName ? -400 : 0;
      if (aPreferred !== bPreferred) return aPreferred - bPreferred;

      // 3. 요일 다변화 점수 (동일 요일 쏠림 방지: 해당 요일에 이미 많이 배정된 교사 후순위)
      if (diversifyWeekdays && dayOfWeekCounts) {
        const aDayCount = (dayOfWeekCounts[a.id] || {})[dayName] || 0;
        const bDayCount = (dayOfWeekCounts[b.id] || {})[dayName] || 0;
        if (aDayCount !== bDayCount) return aDayCount - bDayCount;
      }

      // 4. 배정 횟수 부족분(목표 - 현재) 큰 순 우선
      const deficitA = (targets[a.id] || 0) - currentCounts[a.id];
      const deficitB = (targets[b.id] || 0) - currentCounts[b.id];
      if (deficitA !== deficitB) return deficitB - deficitA;

      // 5. 총 배정 횟수 적은 순
      const countDiff = currentCounts[a.id] - currentCounts[b.id];
      if (countDiff !== 0) return countDiff;

      // 6. 설정된 우선순위 랭크 순 (생년월일 늦은 순 / 빠른 순 / 중간 순 / 순번 순)
      if (priorityRankMap) {
        const rankA = priorityRankMap.get(a.id) ?? 9999;
        const rankB = priorityRankMap.get(b.id) ?? 9999;
        if (rankA !== rankB) return rankA - rankB;
      }
      return 0;
    });

    return available;
  }

  /**
   * 목표 횟수 초과 완화 충원 (모든 교사가 목표치에 도달했거나 요일 제한으로 슬롯이 남을 때)
   */
  function getRelaxedTeachersForDay(
    teachers, dayName, dateStr, currentDate,
    assignedDays, currentCounts,
    excludedDayMap, priorityRankMap,
    alreadySelected
  ) {
    const selectedIds = new Set(alreadySelected.map(t => t.id));
    const relaxed = teachers.filter(t => {
      if (selectedIds.has(t.id)) return false;
      if (assignedDays[t.id].has(dateStr)) return false;
      if (t.unavailableDays && t.unavailableDays[dayName]) return false;
      const tName = (t.name || '').trim();
      if ((excludedDayMap[t.id] && excludedDayMap[t.id].has(dayName)) ||
          (excludedDayMap[tName] && excludedDayMap[tName].has(dayName))) return false;
      return true;
    });

    relaxed.sort((a, b) => {
      const countDiff = currentCounts[a.id] - currentCounts[b.id];
      if (countDiff !== 0) return countDiff;
      if (priorityRankMap) {
        return (priorityRankMap.get(a.id) ?? 9999) - (priorityRankMap.get(b.id) ?? 9999);
      }
      return 0;
    });

    return relaxed;
  }

  /**
   * 배정 결과 검증
   */
  function validateAssignments(assignments, teachers, currentCounts, targets, excludedDayMap) {
    const errors = [];
    const counts = Object.values(currentCounts);
    
    if (counts.length === 0) return errors;

    const maxCount = Math.max(...counts);
    const minCount = Math.min(...counts);

    if (maxCount - minCount > 1) {
      errors.push(`공평성 경고: 최대 ${maxCount}회, 최소 ${minCount}회로 차이가 ${maxCount - minCount}회입니다.`);
    }

    Object.entries(assignments).forEach(([dateStr, dayAssignments]) => {
      const date = DateUtils.parseDate(dateStr);
      const dayName = DateUtils.getDayName(date);
      
      dayAssignments.forEach(a => {
        const teacher = teachers.find(t => t.id === a.teacherId);
        if (teacher && teacher.unavailableDays && teacher.unavailableDays[dayName]) {
          errors.push(`${teacher.name} 교사가 불가 요일(${dayName})인 ${dateStr}에 배정되었습니다.`);
        }
        // 요일별 제외 위반 체크
        const tName = (a.teacherName || '').trim();
        if (excludedDayMap && (
          (excludedDayMap[a.teacherId] && excludedDayMap[a.teacherId].has(dayName)) ||
          (excludedDayMap[tName] && excludedDayMap[tName].has(dayName))
        )) {
          errors.push(`${a.teacherName} 교사가 제외 요일(${dayName})인 ${dateStr}에 배정되었습니다.`);
        }
      });
    });

    return errors;
  }

  /**
   * 배정 요약 생성
   */
  function generateSummary(teachers, currentCounts, assignmentDays, locations, priorityRule) {
    const counts = Object.values(currentCounts).filter(c => c > 0);
    const priorityLabels = {
      'youngest_first': '생년월일 늦은 순 (연소자 우선 배정)',
      'oldest_first': '생년월일 빠른 순 (연장자 우선 배정)',
      'middle_first': '생년월일 중간 순 (중간 연령대 우선 배정)',
      'seq_first': '명단 등록 순 (엑셀 순번 기준)'
    };

    return {
      totalDays: assignmentDays.length,
      totalSlots: assignmentDays.length * locations.length,
      totalTeachers: teachers.length,
      locationCount: locations.length,
      maxCount: counts.length > 0 ? Math.max(...counts) : 0,
      minCount: counts.length > 0 ? Math.min(...counts) : 0,
      avgCount: counts.length > 0 ? (counts.reduce((s, c) => s + c, 0) / counts.length).toFixed(1) : 0,
      priorityRule: priorityRule || 'youngest_first',
      priorityLabel: priorityLabels[priorityRule] || priorityLabels['youngest_first'],
      teacherCounts: teachers.map(t => ({
        id: t.id,
        name: t.name,
        count: currentCounts[t.id] || 0,
        target: 0
      }))
    };
  }

  /**
   * 수동 배정 수정 - 교사 교체
   */
  function swapTeachers(assignments, date1, teacherId1, date2, teacherId2) {
    const day1 = assignments[date1];
    const day2 = assignments[date2];
    if (!day1 || !day2) return false;

    const idx1 = day1.findIndex(a => a.teacherId === teacherId1);
    const idx2 = day2.findIndex(a => a.teacherId === teacherId2);
    if (idx1 === -1 || idx2 === -1) return false;

    const tempId = day1[idx1].teacherId;
    const tempName = day1[idx1].teacherName;
    day1[idx1].teacherId = day2[idx2].teacherId;
    day1[idx1].teacherName = day2[idx2].teacherName;
    day2[idx2].teacherId = tempId;
    day2[idx2].teacherName = tempName;

    return true;
  }

  /**
   * 수동 배정 수정 - 1회 추가
   */
  function addAssignment(assignments, date, teacherId, teacherName, locationId, locationName) {
    if (!assignments[date]) {
      assignments[date] = [];
    }
    assignments[date].push({ teacherId, teacherName, locationId, locationName });
    return true;
  }

  /**
   * 수동 배정 수정 - 1회 삭제
   */
  function removeAssignment(assignments, date, teacherId) {
    if (!assignments[date]) return false;
    const idx = assignments[date].findIndex(a => a.teacherId === teacherId);
    if (idx === -1) return false;
    assignments[date].splice(idx, 1);
    return true;
  }

  /**
   * 수동 배정 시 충돌 및 주의사항 검증
   */
  function checkConflict(teacher, dateStr, dayAssignments = []) {
    const warnings = [];
    if (!teacher || !dateStr) return warnings;

    const date = DateUtils.parseDate(dateStr);
    const dayName = date ? DateUtils.getDayName(date) : '';

    // 1. 당일 중복 배정 확인
    const isAlreadyAssigned = (dayAssignments || []).some(a => a.teacherId === teacher.id);
    if (isAlreadyAssigned) {
      warnings.push(`⚠️ ${teacher.name} 교사는 ${dateStr}에 이미 다른 장소에 배정되어 있습니다.`);
    }

    // 2. 불가 요일 확인
    if (teacher.unavailableDays && teacher.unavailableDays[dayName]) {
      warnings.push(`⚠️ ${teacher.name} 교사는 ${dayName}요일이 '불가 요일'로 등록되어 있습니다.`);
    }

    // 3. 중식지도 비희망 확인
    if (teacher.excludeFromDuty) {
      warnings.push(`⚠️ ${teacher.name} 교사는 '중식지도 비희망(제외)' 교사입니다.`);
    }

    // 4. 휴직 확인
    if (teacher.status === 'leave') {
      warnings.push(`⚠️ ${teacher.name} 교사는 현재 '휴직' 상태입니다.`);
    }

    return warnings;
  }

  return {
    autoAssign,
    swapTeachers,
    addAssignment,
    removeAssignment,
    getEligibleTeachers,
    countTeacherAssignments,
    sortTeachersByPriority,
    checkConflict
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AssignmentEngine;
}
