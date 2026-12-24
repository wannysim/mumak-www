import { check, integer, pair, type Lab } from './scenario';

function nodes(value: string) {
  check(
    /^[A-Z]{1,12}$/.test(value) && new Set(value).size === value.length,
    '서로 다른 영문 대문자 1~12개를 입력하세요.'
  );
  return [...value];
}

export const structures: Record<string, Lab> = {
  'list-basic': {
    label: '꼬리 추가 +A · 앞 삽입 ^A · 삭제 -A',
    samples: ['+A +B +C -B', '+A ^B -A'],
    prompt: '마지막 tail은?',
    run(input, emit) {
      const list: string[] = [];
      for (const op of input.split(' ')) {
        check(/^[+^-][A-Z]$/.test(op));
        const id = op[1]!,
          i = list.indexOf(id);
        if (op[0] === '+') list.push(id);
        else if (op[0] === '^') list.unshift(id);
        else if (i >= 0) list.splice(i, 1);
        emit(
          op,
          [...list, 'null'].join(' → ') + ' · head ' + (list[0] ?? 'null') + ' · tail ' + (list.at(-1) ?? 'null'),
          op[0] === '-'
            ? i < 0
              ? '찾지 못해 그대로 둬요.'
              : '첫 일치를 건너뛰고 끝점도 확인해요.'
            : op[0] === '+'
              ? '기존 꼬리가 새 노드를 가리켜요. 빈 목록이면 양 끝이 같아요.'
              : '새 노드가 기존 head를 가리켜요.'
        );
      }
      return list.at(-1) ?? 'null';
    },
  },
  'list-reverse': {
    label: '원래 노드 순서',
    samples: ['ABC', 'BCA'],
    prompt: '뒤집은 후 head는?',
    run(input, emit) {
      const list = nodes(input),
        reversed: string[] = [];
      list.forEach((node, i) => {
        const next = list[i + 1] ?? 'null';
        emit(
          '다음 노드 보관',
          'prev ' + (reversed[0] ?? 'null') + ' · current ' + node + ' · next ' + next,
          '연결을 바꾸기 전에 남은 목록의 시작을 기억해요.'
        );
        reversed.unshift(node);
        emit(
          '연결 전환',
          [...reversed, 'null'].join(' → ') + ' · 남은 노드 [' + list.slice(i + 1) + ']',
          'current.next를 prev에 연결한 뒤 저장한 next로 이동해요.'
        );
      });
      return reversed[0]!;
    },
  },
  'list-cycle': {
    label: '노드 순서와 꼬리가 가리킬 노드 (없으면 -)',
    samples: ['ABC B', 'ABC -', 'ABC A'],
    prompt: '순환이 시작되는 노드는?',
    run(input, emit) {
      const [order, end] = pair(input),
        list = nodes(order);
      check(end === '-' || list.includes(end));
      const next = (i: number) => (i < 0 ? -1 : i === list.length - 1 ? list.indexOf(end) : i + 1);
      let slow = 0,
        fast = 0;
      do {
        slow = next(slow);
        fast = next(next(fast));
        emit(
          '속도 차 벌리기',
          'slow ' + (list[slow] ?? 'null') + ' · fast ' + (list[fast] ?? 'null'),
          '한 칸과 두 칸씩 이동해요. 끝에 닿으면 순환이 없어요.'
        );
        if (fast < 0) return '없음';
      } while (slow !== fast);
      slow = 0;
      emit('시작점으로 복귀', 'slow ' + list[0] + ' · fast ' + list[fast], '만난 뒤 한 포인터를 head로 옮겨요.');
      while (slow !== fast) {
        slow = next(slow);
        fast = next(fast);
        emit(
          '한 칸씩 이동',
          'slow ' + list[slow] + ' · fast ' + list[fast],
          '같은 속도로 다시 만나는 지점이 입구예요.'
        );
      }
      return list[slow]!;
    },
  },
  'list-deque': {
    label: '앞 F 또는 뒤 B · 문자를 붙이면 삽입, 없으면 삭제',
    samples: ['FA BB F', 'FA BB B'],
    prompt: '제거된 값의 순서는?',
    run(input, emit) {
      const list: string[] = [],
        removed: string[] = [];
      for (const op of input.split(' ')) {
        check(/^[FB][A-Z]?$/.test(op));
        const front = op[0] === 'F';
        if (op[1]) {
          if (front) list.unshift(op[1]);
          else list.push(op[1]);
        } else removed.push((front ? list.shift() : list.pop()) ?? 'null');
        emit(
          op,
          'null ⇄ ' + [...list, 'null'].join(' ⇄ ') + ' · 제거 [' + removed + ']',
          (front ? 'head' : 'tail') + ' 쪽 연결을 바꿔요. 양 끝의 바깥 참조는 null이에요.'
        );
      }
      return removed.join(',') || '없음';
    },
  },
  'lru-cache': {
    label: '용량 · +A 저장 · A 조회',
    samples: ['2 +A +B A +C', '2 +A +B B +C'],
    prompt: '오래된 순으로 어떤 키가 남을까요?',
    run(input, emit) {
      const [size, ...ops] = input.split(' '),
        cap = integer(size, 1, 9),
        keys = new Set<string>();
      for (const op of ops) {
        check(/^\+?[A-Z]$/.test(op));
        const key = op.at(-1)!,
          hit = keys.delete(key);
        if (hit || op.startsWith('+')) keys.add(key);
        const victim = keys.size > cap ? [...keys][0] : undefined;
        if (victim) keys.delete(victim);
        emit(
          op,
          '오래됨 → ' + [...keys].join(' → ') + ' · 최근',
          victim
            ? victim + '가 가장 오래돼 퇴출해요.'
            : hit
              ? '기존 키를 최근 위치로 옮겨요.'
              : op.startsWith('+')
                ? '새 키를 끝에 넣어요.'
                : '없는 키라 순서가 같아요.'
        );
      }
      return [...keys].join('') || '없음';
    },
  },
  'list-random': {
    label: '노드 순서와 각 random 대상 (-는 null)',
    samples: ['AB BA', 'AB A-'],
    prompt: '첫 복사 노드의 random은? 복사본은 소문자예요.',
    run(input, emit) {
      const [order, refs] = pair(input),
        list = nodes(order);
      check(order.length === refs.length);
      const copies = new Map<string, string>();
      for (const id of list) {
        copies.set(id, id.toLowerCase());
        emit(
          '복사 ' + id,
          JSON.stringify([...copies]),
          '모든 복사 노드를 먼저 만들어 앞으로 향하는 참조도 찾을 수 있어요.'
        );
      }
      const targets = list.map((id, i) => {
        const ref = refs[i]!;
        check(ref === '-' || copies.has(ref));
        const target = copies.get(ref) ?? 'null';
        emit(
          '연결 ' + id,
          copies.get(id) + '.next → ' + (copies.get(list[i + 1]!) ?? 'null') + ' · random → ' + target,
          '원본 ' + ref + '에 대응하는 복사본으로 연결해요. 빈 참조는 유지해요.'
        );
        return target;
      });
      return targets[0]!;
    },
  },
  'tree-level': {
    label: '완전 이진 트리의 배열 표현 (-는 빈 노드)',
    samples: ['ABC-D', 'AB-C'],
    prompt: '두 번째 레벨의 노드는?',
    run(input, emit) {
      check(
        /^[A-Z][A-Z-]{0,14}$/.test(input) && [...input].every((v, i) => !i || v === '-' || input[(i - 1) >> 1] !== '-')
      );
      const queue = [0],
        levels: string[] = [];
      while (queue.length) {
        const width = queue.length;
        let row = '';
        for (let i = 0; i < width; i++) {
          const current = queue.shift()!;
          row += input[current];
          for (const c of [current * 2 + 1, current * 2 + 2]) if (input[c] && input[c] !== '-') queue.push(c);
          emit(
            '깊이 ' + levels.length,
            '현재 ' + row + ' · 큐 [' + queue.map(index => input[index]) + ']',
            '시작할 때의 폭 ' + width + '개만 처리해 자식과 섞이지 않아요.'
          );
        }
        levels.push(row);
      }
      return levels[1] ?? '없음';
    },
  },
  'graph-distance': {
    label: '방향 간선 목록 (AB는 A → B)',
    samples: ['AB BC CD CA', 'AB BC AC CD'],
    prompt: 'A에서 D까지 최소 간선 수는?',
    run(input, emit) {
      const edges = input.split(' ');
      check(edges.every(e => /^[A-Z]{2}$/.test(e)));
      const queue = ['A'],
        distance = new Map([['A', 0]]);
      while (queue.length) {
        const id = queue.shift()!,
          d = distance.get(id)!;
        for (const edge of edges)
          if (edge[0] === id && !distance.has(edge[1]!)) {
            distance.set(edge[1]!, d + 1);
            queue.push(edge[1]!);
          }
        emit(
          id + ' 방문',
          '큐 [' + queue + '] · 거리 ' + JSON.stringify(Object.fromEntries(distance)),
          '너비 우선이라 처음 발견한 이웃의 거리는 ' + d + ' + 1로 확정돼요.'
        );
      }
      return distance.get('D') ?? -1;
    },
  },
  'dependency-cycle': {
    label: '선행 관계 (AB는 A 후 B)',
    samples: ['AB BC AC', 'AB BC CB'],
    prompt: '모든 작업을 완료할 수 있을까요?',
    run(input, emit) {
      const edges = input.split(' ');
      check(edges.every(e => /^[A-Z]{2}$/.test(e)));
      const degree = new Map([...edges.join('')].map(id => [id, 0]));
      for (const edge of edges) degree.set(edge[1]!, degree.get(edge[1]!)! + 1);
      const show = () => JSON.stringify(Object.fromEntries(degree));
      emit('진입 차수 계산', show(), '선행 작업이 없는 정점부터 처리해요.');
      while (degree.size) {
        const ready = [...degree].find(([, d]) => d === 0);
        if (!ready) {
          emit('중단', show(), '남은 정점에 모두 선행 작업이 있어 순환해요.');
          return '불가능';
        }
        degree.delete(ready[0]);
        for (const edge of edges) if (edge[0] === ready[0]) degree.set(edge[1]!, degree.get(edge[1]!)! - 1);
        emit(ready[0] + ' 완료', show(), '나가는 간선을 제거해 후속 작업의 진입 차수를 줄여요.');
      }
      return '가능';
    },
  },
};
