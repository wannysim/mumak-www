import { check, type Lab, type Step } from './scenario';

type Call = {
  kind: 'sync' | 'promise' | 'timer';
  value: string;
  line: number;
  nested?: Call;
};

export function logCall(value: string) {
  return `console.log('${value}')`;
}

/** One moment of the runtime, as text and as the lanes both surfaces draw. */
export function queueFrame(stack: string[], micro: string[], tasks: string[], output: string[]) {
  const state =
    '스택 ' +
    (stack.join(' → ') || '[]') +
    ' · 마이크로 [' +
    micro +
    '] · 태스크 [' +
    tasks +
    '] · 콘솔 ' +
    output.join(' ');
  const diagram: Step['diagram'] = {
    kind: 'lanes',
    lanes: [
      ['콜 스택', stack],
      ['마이크로태스크', micro],
      ['타이머', tasks],
      ['콘솔', [...output]],
    ],
  };
  return { state, diagram };
}

// Emit the displayed source and its line references together, even for repeated labels.
function eventProgram(input: string) {
  const lines: string[] = [];
  function call(token: string, inner?: string, indent = ''): Call {
    const value = token.at(-1)!;
    const line = lines.length + 1;
    if (token.length === 1) {
      lines.push(logCall(value) + '; // 동기 출력');
      return { kind: 'sync', value, line };
    }
    const promise = token[0] === 'p';
    const kind = promise ? 'promise' : 'timer';
    const open = promise ? 'Promise.resolve().then(() => ' : 'setTimeout(() => ';
    const close = promise ? ');' : ', 0);';
    const comment = promise ? ' // 마이크로태스크 등록' : ' // 타이머 등록';
    if (!inner) {
      lines.push(indent + open + logCall(value) + close + comment);
      return { kind, value, line };
    }
    lines.push(open + '{' + comment, '  ' + logCall(value) + ';');
    const nested = call(inner, undefined, '  ');
    lines.push('}' + close);
    return { kind, value, line, nested };
  }
  const script = input.split(' ').map(token => {
    check(
      /^([A-Z]|[pt][A-Z](>[pt][A-Z])?)$/.test(token),
      'A, pB, tC처럼 공백으로 구분해요. 한 번 중첩할 때는 pB>tC 또는 tB>pC처럼 써요.'
    );
    const [outer, inner] = token.split('>');
    return call(outer!, inner);
  });
  return { lines, script };
}

export const eventLoop: Lab = {
  label: '동기 A · Promise pB · 타이머 tC · 콜백 안에서 예약 pB>tC 또는 tB>pC (공백 구분)',
  samples: ['A tB pC D', 'A tB tC D', 'A pB pC tD E', 'A pB>tC tD E', 'A tB>pC tD E', 'A pB>tC tD>pE F'],
  sampleLabels: [
    '타이머와 Promise',
    '타이머 두 개',
    'Promise 두 개와 타이머',
    'Promise 안의 타이머',
    '타이머 안의 Promise',
    '두 중첩 함께 보기',
  ],
  prompt: '콘솔에 어떤 순서로 출력될까요?',
  code: input => eventProgram(input).lines,
  run(input, emit) {
    const { lines, script } = eventProgram(input);
    const micro: Call[] = [],
      timers: Call[] = [],
      output: string[] = [];
    function record(action: string, stack: string[], why: string, line?: number) {
      const { state, diagram } = queueFrame(
        stack,
        micro.map(item => item.value),
        timers.map(item => item.value),
        output
      );
      emit(action, state, why, line, diagram);
    }
    function register(item: Call, parent?: string) {
      const { kind, value, line, nested } = item;
      let why: string;
      if (kind === 'sync') {
        output.push(value);
        why = '동기 코드는 바로 출력해요.';
      } else {
        const promise = kind === 'promise';
        const queue = promise ? micro : timers;
        const ahead = queue.at(-1)?.value;
        queue.push(item);
        why = promise
          ? '이행된 Promise의 콜백은 마이크로태스크로 등록돼요.'
          : '지연 0인 타이머도 현재 스크립트가 끝나야 실행할 수 있어요.';
        if (nested) why = value + ' 콜백만 예약해요. 안쪽 ' + nested.value + '는 이 콜백이 실행돼야 예약할 수 있어요.';
        if (parent) {
          why =
            parent + ' 콜백 안에서 지금 ' + value + '를 ' + (promise ? '마이크로태스크로' : '타이머로') + ' 예약해요. ';
          if (ahead) why += '먼저 예약된 ' + ahead + ' 뒤에 줄을 서요. ';
          if (promise) why += parent + ' 콜백이 끝나면 다음 타이머보다 마이크로태스크를 먼저 실행해요.';
          else why += '지연이 0이어도 현재 콜백과 남은 마이크로태스크가 끝나야 실행할 수 있어요.';
        }
      }
      record(lines[line - 1]!.trimStart(), [parent ?? 'script'], why, line);
    }
    for (const item of script) register(item);
    record('스크립트 종료', [], '스택이 비면 마이크로태스크를 먼저 비워요.');
    while (micro.length || timers.length) {
      const promise = !!micro.length;
      const { value, line, nested } = (promise ? micro : timers).shift()!;
      output.push(value);
      let why = promise
        ? '마이크로태스크를 등록 순서로 처리해요.'
        : '대기 중인 마이크로태스크가 없어 다음 타이머를 처리해요.';
      if (nested) why += ' ' + value + '를 출력했지만 콜백 안에 아직 실행할 코드가 남아 있어요.';
      record(
        logCall(value) + (promise ? '; // Promise 콜백 실행' : '; // 타이머 콜백 실행'),
        [value],
        why,
        nested ? line + 1 : line
      );
      if (nested) register(nested, value);
    }
    return output.join(' ');
  },
};
