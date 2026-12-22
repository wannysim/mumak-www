import { check, integer, numbers, pair, type Lab } from './scenario';

export const algorithms: Record<string, Lab> = {
  'prefix-sum': {
    label: '정수 목록과 목표 합',
    samples: ['1,-1,1 0', '1,-1,1 1'],
    prompt: '목표 합을 만드는 연속 구간 수는?',
    run(input, emit) {
      const [list, param] = pair(input),
        target = integer(param, -999);
      const freq = new Map([[0, 1]]),
        prefix = [0];
      let count = 0;
      emit('초기화', '누적 [0] · 0:1', '첫 원소에서 시작하는 구간도 세기 위해 빈 구간을 넣어요.');
      for (const value of numbers(list, -999)) {
        const sum = prefix.at(-1)! + value;
        prefix.push(sum);
        const hits = freq.get(sum - target) ?? 0;
        count += hits;
        freq.set(sum, (freq.get(sum) ?? 0) + 1);
        emit(
          value + ' 누적',
          '누적 [' + prefix + '] · 빈도 ' + JSON.stringify(Object.fromEntries(freq)) + ' · 총 ' + count,
          '현재 합을 기록하기 전 ' + (sum - target) + '이 ' + hits + '번 나왔어요. 그만큼 새 구간이 생겨요.'
        );
      }
      return count;
    },
  },
  intervals: {
    label: '닫힌 구간들 (시작,끝)',
    samples: ['3,5 1,3 2,3', '4,5 1,3'],
    prompt: '병합 후 구간 수는?',
    run(input, emit) {
      const ranges = input
        .split(' ')
        .map(s => {
          const [start, end, ...extra] = numbers(s);
          check(start !== undefined && end !== undefined && start <= end && !extra.length);
          return { start, end };
        })
        .toSorted((a, b) => a.start - b.start);
      const result: typeof ranges = [];
      for (const range of ranges) {
        const tail = result.at(-1),
          merge = tail && tail.end >= range.start;
        const label = '[' + range.start + ', ' + range.end + '] 비교';
        if (merge) tail.end = Math.max(tail.end, range.end);
        else result.push(range);
        emit(
          label,
          result.map(r => '[' + r.start + ', ' + r.end + ']').join(' '),
          merge ? '경계가 닿거나 겹쳐 더 큰 끝점을 남겨요.' : '시작점 순으로 보며 새 구간을 열어요.'
        );
      }
      return result.length;
    },
  },
  'lower-bound': {
    label: '정렬된 숫자 목록과 target',
    samples: ['1,3,3,5 3', '1,3,3,5 4', '1,3,3,5 6'],
    prompt: 'target 이상인 첫 인덱스는?',
    run(input, emit) {
      const [list, param] = pair(input),
        values = numbers(list),
        target = integer(param);
      check(
        values.every((v, i) => !i || v >= values[i - 1]!),
        '오름차순으로 입력하세요.'
      );
      let left = 0,
        right = values.length;
      while (left < right) {
        const mid = Math.floor((left + right) / 2),
          v = values[mid]!;
        const before = '[' + left + ', ' + right + ')';
        if (v < target) left = mid + 1;
        else right = mid;
        emit(
          before + ' · mid ' + mid,
          '값 ' + v + ' → left ' + left + ' · right ' + right,
          v < target ? '중앙까지 모두 작아 건너뛰어요.' : '같은 값이 더 왼쪽에 있을 수 있어 경계를 좁혀요.',
          undefined,
          { kind: 'range', values, left, right: right - 1 }
        );
      }
      return left;
    },
  },
  brackets: {
    label: '괄호 문자열',
    samples: ['([])', '([)]', '(('],
    prompt: '올바르게 닫힐까요?',
    run(input, emit) {
      check(/^[()[\]{}]+$/.test(input));
      const stack: string[] = [];
      for (const c of input) {
        const i = ')]}'.indexOf(c);
        if (i < 0) stack.push(c);
        else if (stack.at(-1) !== '([{'[i]) {
          emit(c + ' 불일치', '스택 [' + stack + ']', '가장 최근에 연 괄호와 짝이 맞지 않아요.');
          return 'false';
        } else stack.pop();
        emit(
          c + (i < 0 ? ' push' : ' pop'),
          '스택 [' + stack + ']',
          i < 0 ? '여는 순서를 보관해요.' : '최근에 연 짝부터 제거해요.'
        );
      }
      return String(stack.length === 0);
    },
  },
  'next-warmer': {
    label: '날짜별 기온',
    samples: ['20,20,21', '20,21,21'],
    prompt: '처음 더 따뜻한 날까지 각 날짜의 대기 일수는?',
    run(input, emit) {
      const values = numbers(input, -99),
        stack: number[] = [],
        days = values.map(() => 0);
      values.forEach((v, i) => {
        while (stack.length && values[stack.at(-1)!]! < v) {
          const index = stack.pop()!;
          days[index] = i - index;
          emit(
            index + ' 해결',
            '스택 [' + stack + '] · 거리 [' + days + ']',
            '처음 더 높은 값이라 인덱스 차이를 기록해요.'
          );
        }
        stack.push(i);
        emit(v + '도 추가', '미해결 [' + stack + '] · 거리 [' + days + ']', '같은 온도도 대기를 계속해요.');
      });
      return days.join(',');
    },
  },
  'heap-kth': {
    label: '숫자 목록과 k',
    samples: ['4,1,6,5 2', '4,1,6,5 3'],
    prompt: '마지막 k번째 큰 값은?',
    run(input, emit) {
      const [list, param] = pair(input),
        k = integer(param, 1);
      const heap: number[] = [];
      function swap(i: number, j: number) {
        [heap[i], heap[j]] = [heap[j]!, heap[i]!];
      }
      for (const v of numbers(list, -999)) {
        let i = heap.push(v) - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p]! <= heap[i]!) break;
          swap(i, p);
          i = p;
        }
        emit(v + ' 삽입', '최소 힙 [' + heap + ']', '부모보다 작으면 위로 올려요.');
        if (heap.length > k) {
          const min = heap[0];
          heap[0] = heap.pop()!;
          i = 0;
          while (2 * i + 1 < heap.length) {
            let c = 2 * i + 1;
            if (heap[c + 1] !== undefined && heap[c + 1]! < heap[c]!) c++;
            if (heap[i]! <= heap[c]!) break;
            swap(i, c);
            i = c;
          }
          emit(min + ' 제거', '최소 힙 [' + heap + ']', '상위 k개만 남기고 작은 자식 쪽으로 내려가요.');
        }
        emit('루트 확인', 'k번째 ' + (heap.length < k ? 'null' : heap[0]), 'k개가 모이면 루트가 그중 가장 작아요.');
      }
      return heap.length < k ? 'null' : heap[0]!;
    },
  },
  'coin-change': {
    label: '동전 목록과 목표액 (1~24)',
    samples: ['1,3,4 6', '1,4 6', '2 5'],
    prompt: '필요한 최소 동전 수는?',
    run(input, emit) {
      const [list, param] = pair(input),
        coins = numbers(list, 1),
        amount = integer(param, 1, 24);
      const dp = [0];
      for (let n = 1; n <= amount; n++) {
        let best = Infinity;
        const candidates = coins
          .filter(c => c <= n)
          .map(c => {
            const next = dp[n - c]! + 1;
            best = Math.min(best, next);
            return c + '원 → ' + next;
          });
        dp.push(best);
        emit(
          n + '원 후보 비교',
          'dp [' + dp + ']',
          candidates.length
            ? '마지막 동전별 이전 최솟값 + 1 중 최소를 골라요. ' + candidates.join(' · ')
            : '쓸 수 있는 동전이 없어요.'
        );
      }
      return Number.isFinite(dp[amount]) ? dp[amount]! : -1;
    },
  },
  combinations: {
    label: 'n과 k (1 ≤ k ≤ n ≤ 6)',
    samples: ['4 2', '4 3', '3 3'],
    prompt: '몇 가지 조합이 만들어질까요?',
    run(input, emit) {
      const [a, b] = pair(input),
        n = integer(a, 1, 6),
        k = integer(b, 1, n),
        path: number[] = [];
      let count = 0;
      function visit(start: number) {
        if (path.length === k) {
          emit('조합 저장', '경로 [' + path + '] · 총 ' + ++count, '목표 깊이에 도달했어요.');
          return;
        }
        for (let i = start; i <= n; i++) {
          if (n - i + 1 < k - path.length) {
            emit('가지치기', '경로 [' + path + '] · 후보 ' + i + '~' + n, '남은 후보로 목표 깊이를 채울 수 없어요.');
            break;
          }
          path.push(i);
          emit(i + ' 선택', '루트 → ' + path.join(' → '), '다음 호출은 더 큰 수부터 시작해요.');
          visit(i + 1);
          path.pop();
          emit(i + ' 복원', '경로 [' + path + ']', '부모 호출로 돌아가 다음 가지를 탐색해요.');
        }
      }
      visit(1);
      return count;
    },
  },
};
