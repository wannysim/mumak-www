import { logCall, queueFrame } from './event-loop';
import { check, type Lab } from './scenario';

type Job = { label: string; run: () => void };

// Emit the displayed source together with the line numbers the replay highlights.
function awaitProgram(input: string) {
  const [mode, ...body] = input.split(' ');
  check(
    (mode === 'await' || mode === 'call') &&
      body.length > 0 &&
      body.length <= 6 &&
      body.every(token => /^([37-9A-Z]|null)$/.test(token)),
    'await 3 또는 call 3처럼 써요. save 안에는 3, 7, 8, 9나 영문 대문자, null을 6개까지 넣을 수 있어요.'
  );
  const awaited = mode === 'await';
  const lines = [
    'async function load() {',
    '  ' + logCall('1') + ';',
    awaited ? '  await save();' : '  save();',
    '  ' + logCall('2') + ';',
    '}',
    'async function save() {',
    ...body.map(token => (token === 'null' ? '  await null;' : '  ' + logCall(token) + ';')),
    '}',
    'setTimeout(() => ' + logCall('4') + ', 0);',
    'load();',
    'Promise.resolve().then(() => ' + logCall('5') + ');',
    logCall('6') + ';',
  ];
  return { lines, body, awaited, main: body.length + 8 };
}

export const awaitOrder: Lab = {
  label: 'save를 await 또는 call(기다리지 않고 호출) · save에서 출력할 글자 · null은 await null (공백 구분)',
  samples: ['await 3', 'call 3', 'await 3 null 7', 'await null 3'],
  sampleLabels: ['await로 기다리기', 'await 없이 호출', 'save 안에도 await', 'save가 먼저 멈추기'],
  prompt: '콘솔에 어떤 순서로 출력될까요?',
  code: input => awaitProgram(input).lines,
  run(input, emit) {
    const { lines, body, awaited, main } = awaitProgram(input);
    const micro: Job[] = [],
      timers: Job[] = [],
      output: string[] = [];
    function record(action: string, stack: string[], why: string, line?: number) {
      const { state, diagram } = queueFrame(
        stack,
        micro.map(job => job.label),
        timers.map(job => job.label),
        output
      );
      emit(action, state, why, line, diagram);
    }
    function print(value: string, stack: string[], why: string, line: number) {
      output.push(value);
      record(logCall(value), stack, why, line);
    }
    function resumeLoad() {
      print('2', ['load'], 'load가 await 다음 줄부터 이어서 실행돼요.', 4);
    }
    // Runs save up to its next await and reports whether it reached the end.
    function runSave(from: number, stack: string[]) {
      for (let i = from; i < body.length; i++) {
        const value = body[i]!;
        const line = i + 7;
        if (value !== 'null') {
          const why = from ? 'save가 await 다음 줄부터 이어서 실행돼요.' : '첫 await를 만나기 전까지는 바로 실행해요.';
          print(value, stack, why, line);
          continue;
        }
        micro.push({ label: 'save 나머지', run: () => resumeSave(i + 1) });
        record(
          'await null; // save를 빠져나감',
          stack.slice(0, -1),
          '값이 이미 준비됐어도 await는 save를 빠져나가요. 다음 줄부터는 마이크로태스크로 줄을 서요.',
          line
        );
        return false;
      }
      return true;
    }
    function resumeSave(from: number) {
      if (!runSave(from, ['save']) || !awaited) return;
      micro.push({ label: 'load 나머지', run: resumeLoad });
      record('save() 완료', [], '기다리던 save()가 끝났으니 이제야 load의 나머지가 마이크로태스크로 줄을 서요.');
    }

    timers.push({
      label: '4',
      run: () => print('4', ['4'], '대기 중인 마이크로태스크가 없어 타이머를 처리해요.', main),
    });
    record(
      lines[main - 1]! + ' // 타이머 등록',
      ['script'],
      '지연 0인 타이머도 현재 스크립트가 끝나야 실행할 수 있어요.',
      main
    );
    record(
      'load(); // 지금 바로 호출',
      ['script', 'load'],
      'async가 붙어도 호출하면 바로 스택에 올라가 실행돼요.',
      main + 1
    );
    print('1', ['script', 'load'], '첫 await를 만나기 전까지는 바로 실행해요.', 2);
    record(
      'save(); // 지금 바로 호출',
      ['script', 'load', 'save'],
      awaited ? 'await보다 save() 호출이 먼저예요. 호출은 미뤄지지 않아요.' : 'await가 없어도 save()는 바로 호출돼요.',
      3
    );
    const finished = runSave(0, ['script', 'load', 'save']);
    if (awaited) {
      if (finished) micro.push({ label: 'load 나머지', run: resumeLoad });
      record(
        'await save(); // load를 빠져나감',
        ['script'],
        finished
          ? 'save()가 이미 끝났어도 await는 load를 빠져나가요. 다음 줄부터는 마이크로태스크로 줄을 서요.'
          : 'save()가 아직 끝나지 않았어요. load의 나머지는 save()가 끝나야 줄을 설 수 있어요.',
        3
      );
    } else print('2', ['script', 'load'], 'await가 없으니 load는 멈추지 않고 다음 줄로 가요.', 4);
    const ahead = micro.at(-1)?.label;
    micro.push({ label: '5', run: () => print('5', ['5'], '마이크로태스크를 등록 순서로 처리해요.', main + 2) });
    record(
      lines[main + 1]! + ' // 마이크로태스크 등록',
      ['script'],
      '이행된 Promise의 콜백은 마이크로태스크로 등록돼요.' +
        (ahead ? ' 먼저 줄을 선 ' + ahead + ' 다음 차례예요.' : ''),
      main + 2
    );
    print('6', ['script'], 'load를 호출한 쪽의 다음 줄이에요. 아직 스크립트가 실행 중이에요.', main + 3);
    record('스크립트 종료', [], '스택이 비면 마이크로태스크를 먼저 비워요.');
    while (micro.length || timers.length) (micro.length ? micro : timers).shift()!.run();
    return output.join(' ');
  },
};
