import { check, integer, type Lab } from './scenario';

export const countLimit = 999999;

export function handler(input: string) {
  const [start, delta, ...calls] = input.trim().split(/\s+/);
  const count = integer(start, -countLimit, countLimit);
  const amount = integer(delta, 1, 99);
  check(
    calls.length <= 12 && calls.every(call => /^(5|[cp][1-9]\d?)$/.test(call)),
    '호출은 최대 12개예요. 예시를 확인하세요.'
  );
  const code = calls.map(call =>
    call === '5'
      ? 'setCount(5)'
      : call.startsWith('c')
        ? 'setCount(count + ' + call.slice(1) + ')'
        : 'setCount(prev => prev + ' + call.slice(1) + ')'
  );
  return { count, amount, calls, code };
}

export const snapshot: Lab = {
  label: '현재 count와 새 호출의 증가량, 호출들 · c는 count, p는 prev, 5는 교체',
  samples: ['0 1 c1 p1 c3 p1', '0 1 c1 c1 c1', '0 1 5 c1 c1', '0 1 5 p1 p1', '0 1'],
  sampleLabels: ['교체와 누적 섞기', 'count + 1 세 번', '5 → count + 1 두 번', '5 → prev + 1 두 번', '빈 핸들러'],
  prompt:
    '한 번 클릭한 뒤 화면의 count는? 버튼으로 같은 핸들러에 코드를 추가해요. 일반적인 동기 이벤트를 단순화했어요. 실제 계산 시점과 렌더 횟수는 달라질 수 있어요.',
  run(input, emit) {
    const { count, calls, code } = handler(input);
    let pending = count;
    const queue: string[] = [];
    const diagram = (active?: number) => ({ kind: 'queue' as const, entries: [...queue], active });
    const show = () =>
      '핸들러 ' + count + ' · 화면 ' + count + ' · 큐 계산 ' + pending + '\n큐 [' + queue.join(' · ') + ']';
    emit('핸들러 실행', show(), 'Closure · 이 핸들러는 자신을 만든 렌더의 count를 참조해요.', 2, diagram());
    calls.forEach((call, i) => {
      queue.push(
        call === '5' ? '5' : call.startsWith('c') ? String(count + Number(call.slice(1))) : 'prev + ' + call.slice(1)
      );
      emit(
        '예약 ' + (i + 1) + ' · ' + code[i],
        show(),
        'Snapshot · ' +
          (call.startsWith('p')
            ? '함수를 큐에 넣어요. prev는 아직 받지 않았어요.'
            : '큐에 교체 값 ' + queue[i] + ' 예약 · count는 ' + count + ' 그대로예요.'),
        i + 3,
        diagram(i)
      );
    });
    emit(
      'console.log(count) → ' + count,
      show(),
      'Batching · 핸들러가 끝날 때까지 화면을 유지하고 예약한 변경을 함께 처리해요.',
      calls.length + 3,
      diagram()
    );
    calls.forEach((call, i) => {
      const prev = pending;
      const n = Number(call.slice(1));
      const updater = call.startsWith('p');
      pending = updater ? prev + n : call === '5' ? 5 : count + n;
      queue[i] = queue[i] + ' → ' + pending;
      emit(
        '큐 계산 ' + (i + 1) + ' · ' + code[i],
        show(),
        updater
          ? 'Functional Updater · 직전 계산 결과가 prev예요. ' + prev + ' + ' + n + ' = ' + pending
          : 'Update Queue · ' +
              (call === '5' ? '고정값 5' : '핸들러의 count ' + count + ' + ' + n) +
              '을 사용해요. 계산 중인 값 교체 · ' +
              prev +
              ' → ' +
              pending,
        i + 3,
        diagram(i)
      );
    });
    emit(
      '다음 렌더링',
      '새 count ' + pending + ' · 화면 ' + count,
      'Fiber / Hook · 같은 위치와 타입, key의 컴포넌트에서 Hook 순서가 유지되면 React가 저장한 상태를 읽어요. useState의 초기값은 다시 적용되지 않아요.'
    );
    emit(
      '화면 반영',
      '화면 ' + count + ' → ' + pending + ' · 큐 []',
      '커밋 후 새 핸들러가 보는 값은 ' + pending + '예요. 같은 코드를 다시 실행해 비교하세요.'
    );
    return pending;
  },
};
