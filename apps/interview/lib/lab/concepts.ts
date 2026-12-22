import { check, integer, pair, type Lab } from './scenario';
import { snapshot } from './snapshot';

function logCall(value: string) {
  return `console.log('${value}')`;
}

export function eventStatement(token: string) {
  const log = logCall(token.at(-1)!);
  if (token.startsWith('t')) return `setTimeout(() => ${log}, 0); // 타이머 등록`;
  if (token.startsWith('p')) return `Promise.resolve().then(() => ${log}); // 마이크로태스크 등록`;
  return `${log}; // 동기 출력`;
}

export const concepts: Record<string, Lab> = {
  'state-snapshot': snapshot,
  'event-loop': {
    label: '동기 A · Promise pC · 타이머 tB (한 글자씩 공백 구분)',
    samples: ['A tB pC D', 'A tB tC D', 'A pB pC tD E'],
    sampleLabels: ['타이머와 Promise', '타이머 두 개', 'Promise 두 개와 타이머'],
    prompt: '콘솔에 어떤 순서로 출력될까요?',
    run(input, emit) {
      const micro: { value: string; line: number }[] = [],
        tasks: typeof micro = [],
        output: string[] = [];
      function record(action: string, stack: string, why: string, line?: number) {
        const pending = micro.map(item => item.value);
        const timers = tasks.map(item => item.value);
        const state =
          '스택 ' + stack + ' · 마이크로 [' + pending + '] · 태스크 [' + timers + '] · 콘솔 ' + output.join(' ');
        emit(action, state, why, line, {
          kind: 'lanes',
          lanes: [
            ['콜 스택', stack === '[]' ? [] : [stack]],
            ['마이크로태스크', pending],
            ['타이머', timers],
            ['콘솔', [...output]],
          ],
        });
      }
      for (const [index, token] of input.split(' ').entries()) {
        check(/^[pt]?[A-Z]$/.test(token));
        if (token.length === 1) output.push(token);
        else (token[0] === 'p' ? micro : tasks).push({ value: token[1]!, line: index + 1 });
        record(
          eventStatement(token),
          'script',
          token.length === 1
            ? '동기 코드는 바로 출력해요.'
            : token[0] === 'p'
              ? '이행된 Promise의 콜백은 마이크로태스크로 등록돼요.'
              : '지연 0인 타이머도 현재 스크립트가 끝나야 실행할 수 있어요.',
          index + 1
        );
      }
      record('스크립트 종료', '[]', '스택이 비면 마이크로태스크를 먼저 비워요.');
      while (micro.length || tasks.length) {
        const promise = !!micro.length;
        const { value, line } = (promise ? micro : tasks).shift()!;
        output.push(value);
        record(
          logCall(value) + (promise ? '; // Promise 콜백 실행' : '; // 타이머 콜백 실행'),
          value,
          promise
            ? '마이크로태스크를 등록 순서로 처리해요.'
            : '대기 중인 마이크로태스크가 없어 다음 타이머를 처리해요.',
          line
        );
      }
      return output.join(' ');
    },
  },
  closures: {
    label: '숫자로 재할당 · read 생성 · call 호출',
    samples: ['1 read 2 call', '1 read call 2', '1 3 read call 4 call'],
    prompt: '각 호출에서 읽는 값은?',
    run(input, emit) {
      let value: number | undefined,
        created = false;
      const output: number[] = [];
      for (const token of input.split(' ')) {
        if (token === 'read') {
          check(value !== undefined);
          created = true;
        } else if (token === 'call') {
          check(created && value !== undefined, '값을 정하고 read를 먼저 생성하세요.');
          output.push(value);
        } else value = integer(token);
        emit(
          token,
          (created ? 'read → ' : '') + 'value = ' + value + ' · 출력 [' + output + ']',
          token === 'read'
            ? '정의한 환경의 변수와 연결돼요.'
            : token === 'call'
              ? '호출 시점에 연결된 변수의 값을 읽어요.'
              : '같은 환경의 바인딩을 갱신해요.'
        );
      }
      check(output.length, 'call을 추가해 보세요.');
      return output.join(', ');
    },
  },
  'derived-state': {
    label: '기존 두 수량과 새 두 번째 수량',
    samples: ['2 3 4', '2 3 0'],
    prompt: '수량을 바꾼 첫 렌더에서 계산한 합계는?',
    run(input, emit) {
      const nums = input.split(' ').map(v => integer(v));
      check(nums.length === 3);
      const [a, b, c] = nums as [number, number, number];
      emit('원본 읽기', '[' + a + ', ' + b + '] · 합 ' + (a + b), '처음에는 별도 저장한 합계와 계산값이 같아요.');
      emit('수량 수정', '[' + a + ', ' + c + '] · 별도 저장 ' + (a + b), 'effect로 맞추면 이전 합계가 한 렌더 남아요.');
      emit('렌더에서 계산', a + ' + ' + c + ' = ' + (a + c), '원본에서 직접 계산하면 현재 수량이 반영돼요.');
      return a + c;
    },
  },
  keys: {
    label: '키 방식 index 또는 id · 남길 순서 (ABC 중 선택)',
    samples: ['index BC', 'id BC', 'index CAB', 'id CAB'],
    prompt: 'A, B, C에 가, 나, 다를 입력한 뒤 어떤 순서로 표시될까요?',
    run(input, emit) {
      const [key, order] = pair(input);
      check(['index', 'id'].includes(key) && /^[ABC]+$/.test(order) && new Set(order).size === order.length);
      emit('입력', 'A:가 · B:나 · C:다', '로컬 상태는 각 행의 컴포넌트에 저장돼요.');
      return [...order]
        .map((id, i) => {
          const slot = key === 'index' ? i : 'ABC'.indexOf(id);
          const value = '가나다'[slot]!;
          emit(
            id + ' 배치',
            'key ' + (key === 'index' ? i : id) + ' → ' + value,
            key === 'index'
              ? '같은 위치에 있던 행의 상태를 재사용해요.'
              : '위치가 바뀌어도 같은 항목의 상태를 보존해요.'
          );
          return value;
        })
        .join('');
    },
  },
  race: {
    label: '최신 또는 모두 · 요청 +A · 응답 -A',
    samples: ['최신 +A +B -B -A', '모두 +A +B -B -A', '최신 +B +A -B -A'],
    prompt: '마지막으로 보이는 검색 결과는?',
    run(input, emit) {
      const [policy, ...events] = input.split(' ');
      check(policy === '최신' || policy === '모두');
      const ids = new Set<string>();
      let current = '',
        result = '없음';
      for (const event of events) {
        check(/^[+-][A-Z]$/.test(event));
        const id = event[1]!;
        const start = event[0] === '+';
        if (start) {
          check(!ids.has(id));
          ids.add(id);
          current = id;
        } else {
          check(ids.delete(id), '진행 중인 요청만 완료하세요.');
        }
        const accept = !start && (policy === '모두' || current === id);
        if (accept) result = id;
        emit(
          event,
          '최신 ' + current + ' · 진행 [' + [...ids] + '] · 화면 ' + result,
          start
            ? '요청 시점에 최신 ID를 바꿔요.'
            : accept
              ? policy === '모두'
                ? '완료 순서대로 덮어써요.'
                : '최신 ID가 일치해요.'
              : '지난 요청이라 무시해요.'
        );
      }
      return result;
    },
  },
  optimistic: {
    label: '복구 방식 최신 또는 무조건 · 실패 버전 1 또는 2',
    samples: ['최신 1', '무조건 1', '최신 2'],
    prompt: '수량 1에서 2, 3을 차례로 저장하면 실패 후 화면은?',
    run(input, emit) {
      const [policy, version] = pair(input);
      check(['최신', '무조건'].includes(policy) && /^[12]$/.test(version));
      emit('v1 저장', '화면 1 → 2', '서버 응답 전에 새 수량을 표시해요.');
      emit('v2 저장', '화면 2 → 3', '두 번째 요청도 직전 수량을 보관해요.');
      const ignore = policy === '최신' && version === '1';
      const value = ignore ? 3 : Number(version);
      emit(
        'v' + version + ' 실패',
        '화면 3 → ' + value,
        ignore
          ? '더 최신 변경이 있어 이전 실패를 무시해요.'
          : '해당 요청 직전으로 복구해요. 이후 변경을 덮는지 확인하세요.'
      );
      return value;
    },
  },
  union: {
    label: '플래그 또는 status · 성공 또는 실패',
    samples: ['플래그 실패', 'status 실패', 'status 성공'],
    prompt: '완료 표시만 갱신하면 어떤 상태가 보일까요?',
    run(input, emit) {
      const [mode, result] = pair(input);
      check(['플래그', 'status'].includes(mode) && ['성공', '실패'].includes(result));
      emit('시작', '로딩', '결과가 도착하기 전이에요.');
      const state = (mode === '플래그' ? '로딩 + ' : '') + result;
      emit(
        '완료',
        state,
        mode === '플래그'
          ? '로딩 플래그를 끄지 않으면 불가능한 조합도 표현돼요.'
          : '구분자는 하나여서 이전 상태와 동시에 참일 수 없어요.'
      );
      return state;
    },
  },
  testing: {
    label: '검증 대상 호출 또는 금액 · 주문액 (100 이상 20 할인)',
    samples: ['호출 100', '금액 100', '금액 99'],
    prompt: '화면만 할인되고 청구액은 그대로인 결함을 잡을까요?',
    run(input, emit) {
      const [mode, price] = pair(input);
      check(['호출', '금액'].includes(mode));
      const n = integer(price);
      const display = n >= 100 ? n - 20 : n;
      emit('쿠폰 적용', '호출 1회 · 표시 ' + display, '최소 금액을 포함해 할인해요.');
      const fail = mode === '금액' && display !== n;
      emit(
        '검증',
        '청구 ' + n + ' · 예상 ' + display,
        mode === '호출'
          ? '호출 횟수만으로 청구액은 검증되지 않아요.'
          : fail
            ? '표시 금액과 달라 실패해요.'
            : '할인 대상이 아니어서 일치해요.'
      );
      return fail ? '실패' : '통과';
    },
  },
  idempotence: {
    label: '요청별 멱등 키 (공백 구분)',
    samples: ['K K', 'K L', 'K L K'],
    prompt: '키별 결과를 원자적으로 보관하면 승인 횟수는?',
    run(input, emit) {
      const seen = new Set<string>();
      for (const id of input.split(' ')) {
        check(/^\w+$/.test(id));
        const repeat = seen.has(id);
        seen.add(id);
        emit(
          '결제 ' + id,
          '저장된 키 [' + [...seen] + '] · ' + seen.size + '건',
          repeat ? '같은 키의 결과를 재사용해요.' : '새 결제 의도로 보고 승인 결과를 저장해요.'
        );
      }
      return seen.size;
    },
  },
  money: {
    label: '소수 또는 정수 · 0.1 단위 두 금액',
    samples: ['소수 1 2', '정수 1 2', '소수 2 3'],
    prompt: '두 금액의 합이 정확한 단위 합계와 === 로 같을까요?',
    run(input, emit) {
      const [mode, a, b, ...rest] = input.split(' ');
      check((mode === '소수' || mode === '정수') && !rest.length);
      const x = integer(a),
        y = integer(b),
        unit = mode === '소수' ? 10 : 1;
      const total = x / unit + y / unit,
        expected = (x + y) / unit;
      emit(
        '더하기',
        x / unit + ' + ' + y / unit + ' → ' + total,
        '이진 부동소수점으로 정확히 표현할 수 없는 소수가 있어요.'
      );
      emit('비교', total + ' === ' + expected, '최소 단위 정수로 먼저 더한 값과 비교해요.');
      return String(total === expected);
    },
  },
  map: {
    label: 'find 또는 Map · A:1 B:2 A:3 순서로 조회',
    samples: ['find', 'Map'],
    prompt: 'A의 조회 결과는?',
    run(input, emit) {
      check(input === 'find' || input === 'Map');
      const map = new Map<string, number>();
      for (const [key, value] of [
        ['A', 1],
        ['B', 2],
        ['A', 3],
      ] as const) {
        if (input === 'find') {
          emit('비교', key + ' → ' + value, '첫 일치에서 탐색을 중단해요.');
          break;
        }
        map.set(key, value);
        emit('set ' + key, JSON.stringify([...map]), '같은 키에 다시 쓰면 값만 교체돼요.');
      }
      const value = map.get('A')!;
      emit('조회', 'A → ' + value, '중복 키 정책이 결과를 결정해요.');
      return value;
    },
  },
};
