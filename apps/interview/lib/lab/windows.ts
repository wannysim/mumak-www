import { check, integer, numbers, pair, type Lab } from './scenario';

function numeric(fixed: boolean): Lab {
  return {
    label: fixed ? '매출 목록과 k' : '양의 정수 목록과 목표 합',
    samples: fixed ? ['4,-2,3,1 2', '4,-2,3,1 3', '1,2 3'] : ['2,1,5 5', '2,1,5 7', '1,2 5'],
    prompt: fixed ? '연속 k일 최대 합은?' : '목표 이상인 최단 길이는?',
    run(input, emit) {
      const [list, param] = pair(input);
      const values = numbers(list, fixed ? -999 : 1),
        target = integer(param, 1);
      let left = 0,
        sum = 0,
        best: number | undefined;
      values.forEach((v, right) => {
        function show(action: string, why: string) {
          emit(
            action,
            'L ' +
              left +
              ' · R ' +
              right +
              ' · [' +
              values.slice(left, right + 1) +
              '] · 합 ' +
              sum +
              ' · 최적 ' +
              (best ?? '—'),
            why,
            undefined,
            { kind: 'range', values, left, right }
          );
        }
        sum += v;
        if (fixed && right - left + 1 === target) best = Math.max(best ?? sum, sum);
        show(
          v + ' 추가',
          fixed ? '길이가 ' + target + '일 때만 최대 합을 갱신해요.' : '양수라 오른쪽을 늘리면 합이 커져요.'
        );
        while (fixed ? right - left + 1 === target : sum >= target) {
          if (!fixed) {
            best = Math.min(best ?? Infinity, right - left + 1);
            show('후보 비교', '합이 목표 이상이라 더 짧은 구간을 찾아요.');
          }
          const old = values[left++]!;
          sum -= old;
          show(old + ' 제외', fixed ? '다음 값이 들어올 자리를 만들어요.' : '왼쪽 값을 빼고 목표를 다시 확인해요.');
        }
      });
      return best ?? (fixed ? 'null' : 0);
    },
  };
}

function letters(mode: 'unique' | 'distinct' | 'cover'): Lab {
  const cover = mode === 'cover',
    unique = mode === 'unique';
  return {
    label: unique ? '영문 문자열' : cover ? '영문 문자열과 필요한 문자' : '영문 문자열과 최대 종류 수',
    samples: unique ? ['abba', 'abca'] : cover ? ['BAACB AC', 'BAACB AAC', 'abc zz'] : ['aabc 1', 'aabc 2'],
    prompt: cover
      ? '필요한 문자를 모두 담는 최소 구간은?'
      : unique
        ? '중복 없는 최장 길이는?'
        : '종류 제한을 만족하는 최장 길이는?',
    run(input, emit) {
      const [text, param] = unique ? [input, ''] : pair(input);
      check(/^[a-zA-Z]{1,24}$/.test(text) && (!cover || /^[a-zA-Z]{1,24}$/.test(param)));
      const k = mode === 'distinct' ? integer(param) : 0;
      const counts = new Map<string, number>();
      let left = 0,
        best = '';
      for (let right = 0; right < text.length; right++) {
        const c = text[right]!;
        function show(action: string, why: string) {
          emit(
            action,
            'L ' +
              left +
              ' · R ' +
              right +
              ' · [' +
              text.slice(left, right + 1) +
              '] · ' +
              [...counts].map(([key, n]) => key + ':' + n).join(' ') +
              ' · 최적 ' +
              (best || '∅') +
              ' (' +
              best.length +
              ')',
            why,
            undefined,
            { kind: 'range', values: [...text], left, right }
          );
        }
        counts.set(c, (counts.get(c) ?? 0) + 1);
        show(c + ' 추가', '들어온 문자의 빈도를 하나 늘려요.');
        const covered = () => [...param].every(ch => (counts.get(ch) ?? 0) >= param.split(ch).length - 1);
        while (cover ? covered() : unique ? (counts.get(c) ?? 0) > 1 : counts.size > k) {
          const candidate = text.slice(left, right + 1);
          if (cover && (!best || candidate.length < best.length)) {
            best = candidate;
            show('최소 갱신', '필요한 빈도를 모두 채웠어요.');
          }
          const old = text[left++]!,
            n = counts.get(old)! - 1;
          if (n === 0) counts.delete(old);
          else counts.set(old, n);
          show(
            old + ' 제외',
            cover
              ? '더 줄여도 필요한 빈도를 채우는지 확인해요.'
              : unique
                ? '중복이 사라질 때까지 왼쪽을 옮겨요.'
                : '빈도가 0이 되어야 종류 수가 줄어요.'
          );
        }
        if (!cover && right - left + 1 > best.length) {
          best = text.slice(left, right + 1);
          show('최대 갱신', '유효한 구간 중 가장 길어요.');
        }
      }
      return cover ? best || '빈 문자열' : best.length;
    },
  };
}

export const windows = {
  'window-fixed': numeric(true),
  'window-min-sum': numeric(false),
  'window-unique': letters('unique'),
  'window-cover': letters('cover'),
  'window-k-distinct': letters('distinct'),
};
