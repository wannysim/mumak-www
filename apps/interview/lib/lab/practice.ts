import { check, integer, numbers, pair, type Lab } from './scenario';

export const practice: Record<string, Lab> = {
  cart: {
    label: '가격,수량 쌍들 뒤에 쿠폰 금액',
    samples: ['100,2 50,1 80', '100,2 50,1 300'],
    prompt: '최종 결제액은?',
    run(input, emit) {
      const items = input.split(' '),
        coupon = integer(items.pop());
      check(items.length);
      let sum = 0;
      for (const item of items) {
        const [price, qty, ...rest] = numbers(item);
        check(price !== undefined && qty !== undefined && !rest.length);
        sum += price * qty;
        emit(price + ' × ' + qty, '소계 ' + sum, '단가에 수량을 곱한 금액을 누적해요.');
      }
      const total = Math.max(0, sum - coupon);
      emit('쿠폰 적용', sum + ' − ' + coupon + ' → ' + total, '쿠폰이 더 커도 0원 아래로 내려가지 않아요.');
      return total;
    },
  },
  events: {
    label: '이벤트 ID와 값 (A1 형태)',
    samples: ['A1 B2 A3', 'A3 B2 A1'],
    prompt: '남은 이벤트 순서는?',
    run(input, emit) {
      const seen = new Set<string>(),
        kept: string[] = [];
      for (const item of input.split(' ')) {
        check(/^[A-Z]\d+$/.test(item));
        const id = item[0]!,
          repeat = seen.has(id);
        if (!repeat) {
          seen.add(id);
          kept.push(item);
        }
        emit(
          item,
          '방문 [' + [...seen] + '] · 결과 [' + kept + ']',
          repeat ? '이미 방문해 첫 객체를 유지해요.' : '처음 본 ID와 객체를 보관해요.'
        );
      }
      return kept.join(' ');
    },
  },
  'movie-pages': {
    label: '페이지별 ID와 평점 (공백으로 페이지 구분)',
    samples: ['A4,B5 A0', 'A4,B5 C0'],
    prompt: '첫 영화의 최종 평점은?',
    run(input, emit) {
      const ratings = new Map<string, number>();
      input.split(' ').forEach((page, i) => {
        for (const item of page.split(',')) {
          check(/^[A-Z]\d$/.test(item));
          const id = item[0]!,
            known = ratings.has(id);
          ratings.set(id, Number(item[1]));
          emit(
            i + 1 + '쪽 · ' + item,
            JSON.stringify([...ratings]),
            known ? '순서는 그대로 두고 0점도 덮어써요.' : '처음 본 영화라 맨 뒤에 넣어요.'
          );
        }
      });
      return [...ratings.values()][0]!;
    },
  },
  'report-notices': {
    label: '기준 인원과 신고 쌍 (AC는 A가 C를 신고)',
    samples: ['2 AC AC BC', '3 AC AC BC'],
    prompt: 'A의 알림 수는?',
    run(input, emit) {
      const [first, ...reports] = input.split(' '),
        k = integer(first, 1),
        groups = new Map<string, Set<string>>();
      let count = 0;
      for (const r of reports) {
        check(/^[A-Z]{2}$/.test(r) && r[0] !== r[1]);
        const id = r[1]!,
          set = groups.get(id) ?? new Set<string>();
        set.add(r[0]!);
        groups.set(id, set);
        emit('신고 ' + r, id + ' ← [' + [...set] + ']', '대상별로 신고자를 모아 중복을 제거해요.');
      }
      for (const [target, set] of groups) {
        const ban = set.size >= k;
        if (ban && set.has('A')) count++;
        emit(
          target + ' 판정',
          '알림 [' + (ban ? [...set] : '') + '] · A ' + count + '건',
          ban ? '기준에 도달해 신고자마다 한 번 알려요.' : '신고자가 부족해요.'
        );
      }
      return count;
    },
  },
  queue: {
    label: '작업별 소요 시간과 동시 한도',
    samples: ['4,1,1 1', '4,1,1 2'],
    prompt: '작업 번호가 완료되는 순서는?',
    run(input, emit) {
      const [list, n] = pair(input),
        times = numbers(list, 1),
        cap = integer(n, 1);
      const active = new Map<number, number>(),
        waiting = times.map((_, i) => i),
        done: number[] = [];
      let now = 0;
      function state() {
        return '실행 [' + [...active.keys()] + '] · 대기 [' + waiting + '] · 완료 [' + done + ']';
      }
      while (active.size || waiting.length) {
        while (active.size < cap && waiting.length) {
          const i = waiting.shift()!;
          active.set(i, now + times[i]!);
          emit(now + '초 · ' + i + ' 시작', state(), '빈 슬롯에 다음 작업을 배정해요.');
        }
        now = Math.min(...active.values());
        for (const [i, end] of active)
          if (end === now) {
            done.push(i);
            active.delete(i);
          }
        emit(
          now + '초 · 완료',
          state(),
          '슬롯을 반환해요. 동시 완료는 등록 순서로 표시하고 반환 배열은 원래 순서를 지켜요.'
        );
      }
      return done.join(',');
    },
  },
  'search-reducer': {
    label: '시작 +A · 성공 =A · 실패 !A · 초기화 reset',
    samples: ['+A +B !A', '+A +B =B !B', '+A reset =A'],
    prompt: '마지막 status는?',
    run(input, emit) {
      let id = '',
        status = 'idle';
      const seen = new Set<string>();
      for (const event of input.split(' ')) {
        check(event === 'reset' || /^[+=!][A-Z]$/.test(event));
        let why = '';
        if (event === 'reset') {
          status = 'idle';
          id = '';
          why = '진행 중인 요청도 무효화해요.';
        } else if (event[0] === '+') {
          id = event[1]!;
          check(!seen.has(id), '요청 ID는 재사용할 수 없어요.');
          seen.add(id);
          status = 'loading';
          why = '새 요청이 이전 결과와 오류를 비워요.';
        } else if (status === 'loading' && id === event[1]) {
          status = event[0] === '=' ? 'success' : 'error';
          why = '진행 중인 요청 ID가 일치해 결과를 반영해요.';
        } else why = '이미 완료됐거나 ID가 달라 무시해요.';
        emit(event, 'ID ' + (id || '없음') + ' · ' + status, why);
      }
      return status;
    },
  },
  emitter: {
    label: '구독 +A · 한 번만 !A · 해제 -A · 발행 =x',
    samples: ['!A +B =x =y', '+A +B =x -B =y'],
    prompt: '호출 로그는?',
    run(input, emit) {
      const subs = new Map<string, boolean>(),
        logs: string[] = [];
      for (const op of input.split(' ')) {
        check(/^[+!=-]\w$/.test(op));
        const id = op[1]!;
        if (op[0] === '=') {
          for (const [key, once] of subs) {
            logs.push(key + ':' + id);
            if (once) subs.delete(key);
          }
        } else if (op[0] === '-') subs.delete(id);
        else if (!subs.has(id)) subs.set(id, op[0] === '!');
        emit(
          op,
          '구독 [' + [...subs.keys()] + '] · 로그 [' + logs + ']',
          op[0] === '='
            ? '등록 순서로 호출하고 once는 해제해요.'
            : op[0] === '-'
              ? '해당 키를 제거해요.'
              : '중복 등록은 기존 구독을 유지해요.'
        );
      }
      return logs.join(' ') || '없음';
    },
  },
  'moving-marker': {
    label: '추적자 위치,목표 위치와 경계 (최대 30)',
    samples: ['2,3 5', '2,4 5'],
    prompt: '최초 만남은 몇 초일까요? 만나지 못하면 -1',
    run(input, emit) {
      const [list, param] = pair(input),
        limit = integer(param, 1, 30);
      const [start, end, ...rest] = numbers(list);
      check(start !== undefined && end !== undefined && !rest.length && start <= limit && end <= limit);
      let positions = new Set([start]),
        target = end;
      for (let t = 0; target <= limit; target += ++t) {
        const hit = positions.has(target);
        emit(
          t + '초',
          '가능 [' + [...positions] + '] · 목표 ' + target,
          hit ? '같은 시간에 같은 위치예요.' : '한 칸 좌우와 두 배 위치로 다음 후보를 만들어요.'
        );
        if (hit) return t;
        positions = new Set([...positions].flatMap(x => [x - 1, x + 1, x * 2]).filter(x => x >= 0 && x <= limit));
      }
      emit('종료', '목표 ' + target, '범위를 벗어났어요.');
      return -1;
    },
  },
  'visible-rows': {
    label: '스크롤 위치와 화면 높이 (10행, 각 20px)',
    samples: ['20 40', '21 40', '200 1'],
    prompt: '렌더 범위 [시작, 끝 제외]는?',
    run(input, emit) {
      const [a, b] = pair(input),
        top = integer(a),
        height = integer(b);
      const start = Math.floor(top / 20),
        end = Math.min(10, Math.ceil((top + height) / 20));
      emit('시작 내림', 'floor(' + top + ' / 20) → ' + start, '일부만 걸친 첫 행도 포함해요.');
      const range = !height || start >= 10 ? '0,0' : start + ',' + end;
      emit('끝 올림', '[' + range + ')', '화면 끝을 올림하고 목록 길이로 잘라요. 빈 화면은 [0,0)이에요.');
      return range;
    },
  },
  'cursor-history': {
    label: 'A부터 시작 · AB는 다음이 B · A-는 종료',
    samples: ['AB BA', 'AB BC C-'],
    prompt: '실제로 방문한 토큰 순서는?',
    run(input, emit) {
      const pages = new Map<string, string>(),
        visited = new Set<string>();
      for (const op of input.split(' ')) {
        check(/^[A-Z][A-Z-]$/.test(op) && !pages.has(op[0]!));
        pages.set(op[0]!, op[1]!);
      }
      let token = 'A';
      while (pages.has(token) && !visited.has(token)) {
        visited.add(token);
        const next = pages.get(token)!;
        emit(token + ' 요청', '방문 [' + [...visited] + '] · 다음 ' + next, '응답이 있고 처음 방문한 토큰만 기록해요.');
        token = next;
      }
      emit(
        '중단',
        '커서 ' + token,
        visited.has(token) ? '이미 방문해 반복을 막아요.' : '다음 토큰 또는 응답이 없어요.'
      );
      return [...visited].join('') || '없음';
    },
  },
  'tab-focus': {
    label: '활성 1, 비활성 0 · 첫 활성 탭부터 R L H E',
    samples: ['101 R R', '111 R R', '011 L'],
    prompt: '마지막 탭 인덱스는?',
    run(input, emit) {
      const [flags, ...keys] = input.split(' ');
      check(flags && /^[01]+$/.test(flags) && flags.includes('1'));
      const tabs = [...flags].flatMap((v, i) => (v === '1' ? [i] : []));
      let pos = 0;
      emit('활성 탭 추리기', '[' + tabs + ']', '비활성 탭은 탐색에서 제외해요.');
      for (const key of keys) {
        check(/^[RLHE]$/.test(key));
        pos =
          key === 'H' ? 0 : key === 'E' ? tabs.length - 1 : (pos + tabs.length + (key === 'R' ? 1 : -1)) % tabs.length;
        emit(key, '활성 순번 ' + pos + ' → 탭 ' + tabs[pos], '양 끝에서 순환하고 원래 인덱스로 변환해요.');
      }
      return tabs[pos]!;
    },
  },
  'debounce-log': {
    label: '입력 시각 목록과 대기 시간 (ms)',
    samples: ['0,99 100', '0,100 100'],
    prompt: '모든 저장 시각은?',
    run(input, emit) {
      const [list, param] = pair(input),
        times = numbers(list),
        wait = integer(param, 1),
        saves: number[] = [];
      times.forEach((t, i) => {
        check(!i || t >= times[i - 1]!);
        const due = t + wait,
          next = times[i + 1];
        emit(t + 'ms 입력', '예약 ' + due + 'ms', '마지막 입력부터 대기 시간을 다시 세요.');
        const save = next === undefined || next >= due;
        if (save) saves.push(due);
        emit(
          (save ? due : next) + 'ms · ' + (save ? '저장' : '취소'),
          '저장 [' + saves + ']',
          save ? '동일 시각에는 예약을 먼저 실행해요.' : '예약 전에 새 입력이 도착했어요.'
        );
      });
      return saves.join(',');
    },
  },
};
