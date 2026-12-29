import vm from 'node:vm';
import { createTestApp } from 'tui';
import { it, expect, vi } from 'vitest';

import { codeProblems, questions } from '../curriculum';
import { labs, move, present, start } from '../lab/model';
import { createTerminalLab } from '../terminal-lab';

it('registers every exercise once and replays two different outcomes without revealing them early', () => {
  const ids = [...questions, ...codeProblems].map(p => p.id);
  expect([...labs.keys()].toSorted()).toEqual(ids.toSorted());
  for (const [id, lab] of labs) {
    const answers = new Set<string>();
    for (const input of lab.samples) {
      const state = start(id, input);
      expect(state.error).toBeUndefined();
      expect(state.steps.length).toBeGreaterThan(0);
      expect(state.steps.every(s => s.action && s.state && s.why)).toBe(true);
      expect(present(state).feedback).toBeUndefined();
      const end = move({ ...state, prediction: state.answer }, state.steps.length);
      expect(present(end).feedback).toContain('예측 일치');
      expect(move(end, -1).steps).toBe(state.steps);
      expect(present(move(end, -1)).feedback).toBeUndefined();
      expect(
        present(end)
          .controls.find(c => c.key === 'r')!
          .apply()
      ).toEqual(start(id));
      answers.add(state.answer);
    }
    expect(answers.size).toBeGreaterThan(1);
  }
});

it.each([
  ['0 1 c1 c1 c1', [1, 1, 1]],
  ['0 1 5 c1 c1', [5, 1, 1]],
  ['0 1 5 p1 p1', [5, 6, 7]],
  ['0 1 c1 p1 c3 p1', [1, 2, 3, 4]],
  ['4 1 c1 p1 c3 p1', [5, 6, 7, 8]],
] as const)('keeps the handler snapshot fixed and folds %s in order', (input, expected) => {
  const state = start('state-snapshot', input);
  const count = input[0]!;
  expect(
    state.steps.filter(s => s.action.startsWith('큐 계산')).map(s => Number(s.state.match(/큐 계산 (\d+)/)?.[1]))
  ).toEqual(expected);
  expect(state.steps.find(s => s.action.startsWith('console'))?.action).toBe('console.log(count) → ' + count);
  expect(state.steps.at(-2)?.state).toBe('새 count ' + expected.at(-1) + ' · 화면 ' + count);
  expect(state.answer).toBe(String(expected.at(-1)));
});

it('composes a single event and reuses its calls after committing', () => {
  let session = start('state-snapshot');
  function action(key: string) {
    session = present(session)
      .controls.find(c => c.key === key)!
      .apply();
  }
  session = move(session, 12);
  action('n');
  expect(session.input).toBe('4 1 c1 p1 c3 p1');
  expect(session.answer).toBe('8');
  action('x');
  action('f');
  action('c');
  action('p');
  action('d');
  expect(session.input).toBe('4 1 5 c1');
  expect(session.answer).toBe('5');
});

it.each([
  ['event-loop', 'A tB pC D', 'A D C B'],
  ['event-loop', 'A tB tC D', 'A D B C'],
  ['await-order', 'await 3', '1 3 6 2 5 4'],
  ['await-order', 'call 3', '1 3 2 6 5 4'],
  ['await-order', 'await 3 null 7', '1 3 6 7 5 2 4'],
  ['await-order', 'await null 3', '1 6 3 5 2 4'],
  ['closures', '1 read 2 call', '2'],
  ['closures', '1 read call 2 call', '1, 2'],
  ['window-cover', 'BAACB AAC', 'AAC'],
  ['window-min-sum', '2,1,5 5', '1'],
  ['debounce-log', '0,100 100', '100,200'],
  ['prefix-sum', '1,-1,1 1', '3'],
  ['lower-bound', '1,3,3,5 3', '1'],
  ['moving-marker', '2,3 5', '1'],
  ['list-cycle', 'ABC B', 'B'],
  ['heap-kth', '4,1,6,5 2', '5'],
])('%s computes %s', (id, input, answer) => {
  expect(start(id, input).answer).toBe(answer);
});

it('rejects invalid input without retaining a partial trace', () => {
  for (const [id, input] of [
    ['window-fixed', '1,2 0'],
    ['event-loop', 'A ?'],
    ['await-order', 'await'],
    ['await-order', '3'],
    ['await-order', 'await 2'],
    ['await-order', 'await 3 null 3 null 3 null 3'],
    ['closures', 'call'],
    ['state-snapshot', '9 0 p2'],
    ['list-cycle', 'ABC X'],
    ['coin-change', '1,2 999'],
    ['cart', 'a'.repeat(81)],
  ] as const) {
    const result = start(id, input);
    expect(result.error).toBeTruthy();
    expect(result.steps).toEqual([]);
  }
});

it('renders the same handler, log and preview in the terminal and steps back', () => {
  const app = createTestApp({ ...createTerminalLab('state-snapshot', vi.fn()), columns: 110, rows: 35 });
  const state = start('state-snapshot');
  for (const step of state.steps) {
    app.press('enter');
    const screen = app.screen().join('\n');
    expect(screen).toContain(step.action);
    expect(screen).toContain(step.state.split('\n')[0]);
    expect(screen.replace(/\s+/g, ' ')).toContain(step.why);
  }
  app.press('left');
  expect(app.screen().join('\n')).toContain('새 count 4 · 화면 0');
  app.press('right');
  app.press('n');
  app.press('enter');
  expect(app.screen().join('\n')).toContain('핸들러 4 · 화면 4');
});
it('edits the same handler from a narrow terminal and scrolls help', () => {
  const close = vi.fn();
  const app = createTestApp({ ...createTerminalLab('state-snapshot', close), columns: 32, rows: 16 });
  const screen = () => app.screen().join('\n');
  app.press('x');
  app.press('f');
  app.press('p');
  app.press('enter');
  app.press('enter');
  expect(screen()).toContain('setCount(5)');
  expect(screen()).toContain('예약 1');
  app.press('down');
  expect(screen()).not.toContain('예약 1');
  expect(screen()).toContain('교체와 누적');
  app.press('?');
  expect(screen()).toContain('단계 이동');
  app.press('pagedown');
  expect(screen()).toContain('답변 예시');
  app.press('escape');
  expect(screen()).toContain('예약 1');
  expect(close).not.toHaveBeenCalled();
  app.press('r');
  expect(screen()).toContain('0/12');
  app.press('escape');
  expect(close).toHaveBeenCalledWith(false);
});

it('keeps the initializer and highlights only one call across renders', () => {
  const session = start('state-snapshot');
  expect(present({ ...session, input: session.input + ' ' }).react?.count).toBe(0);
  expect(session.steps[2]?.line).toBe(4);
  expect(session.steps[4]?.line).toBe(6);
  const second = present(move(session, 12))
    .controls.find(c => c.key === 'n')!
    .apply();
  expect(present(second).code).toBe(present(session).code);
  expect(present(second).react?.count).toBe(4);
});

it('keeps explanation and model answer private until requested, then clears them on restart', () => {
  const end = { ...move(start('event-loop'), 99), explanation: '나의 답변' };
  expect(present(end).example).toBeUndefined();
  const revealed = { ...end, revealed: true };
  expect(present(revealed).example).toContain('A D C E B');
  expect(present(move(revealed, -1)).example).toBeUndefined();
  const restart = present(revealed).restart();
  expect(restart.explanation).toBe('');
  expect(restart.position).toBe(0);
  expect(
    present(restart)
      .controls.find(c => c.key === 'p')!
      .apply().answer
  ).toBe('A D C E B');
});

it('supports terminal input, mouse stepping and prediction feedback without saving attempts', () => {
  const app = createTestApp({ ...createTerminalLab('state-snapshot', vi.fn()), columns: 96, rows: 44 });
  const screen = () => app.screen().join('\n');
  app.press('g');
  app.press('4');
  app.press('ctrl+s');
  const enter = app.find('Enter 실험 시작')!;
  app.click(enter.x, enter.y);
  expect(screen()).toContain('핸들러 실행');
  for (let i = 1; i < 12; i++) app.press('enter');
  expect(screen()).toContain('예측 일치 · 결과 4');
  app.press('m');
  app.press('a');
  app.press('ctrl+s');
  app.press('a');
  expect(screen()).toContain('5 → 6 → 7');
  app.press('enter');
  expect(screen()).not.toContain('5 → 6 → 7');
});

it('restores the original lab when returning from a related concept', () => {
  const app = createTestApp({ ...createTerminalLab('state-snapshot', vi.fn()), columns: 84, rows: 38 });
  app.press('enter');
  app.press('[');
  expect(app.screen().join('\n')).toContain('함수가 읽는 변수');
  app.press('o');
  expect(app.screen().join('\n')).toContain('핸들러 실행');
});

it('maps repeated event labels to distinct source lines, including deferred callbacks', () => {
  const session = start('event-loop', 'tA pA A pA');
  expect(present(session).code?.split('\n')).toEqual([
    "setTimeout(() => console.log('A'), 0); // 타이머 등록",
    "Promise.resolve().then(() => console.log('A')); // 마이크로태스크 등록",
    "console.log('A'); // 동기 출력",
    "Promise.resolve().then(() => console.log('A')); // 마이크로태스크 등록",
  ]);
  expect(session.steps.map(step => step.line)).toEqual([1, 2, 3, 4, undefined, 2, 4, 1]);
  expect(session.steps[1]?.state).toContain('마이크로 [A] · 태스크 [A]');
  expect(session.answer).toBe('A A A A');
});

it.each([
  ['A pB>tC tD E', '마이크로 [] · 태스크 [D,C]', 'A E B D C', [6, 4]],
  ['A tB>pC tD E', '마이크로 [C] · 태스크 [D]', 'A E B C D', [4, 6]],
] as const)('registers the inner callback only when reached in %s', (input, queues, answer, lastLines) => {
  const session = start('event-loop', input);
  const atLog = move(session, 6);
  const registration = move(atLog, 1);
  const log = present(atLog).step!;
  const nested = present(registration).step!;
  expect(log.state).toBe('스택 B · 마이크로 [] · 태스크 [D] · 콘솔 A E B');
  expect(nested.state).toBe('스택 B · ' + queues + ' · 콘솔 A E B');
  expect(nested.why).toContain('B 콜백 안에서 지금 C');
  expect(present(registration).feedback).toBeUndefined();
  expect(present(move(registration, -1)).step).toEqual(log);
  expect(session.steps.map(s => s.line)).toEqual([1, 2, 6, 7, undefined, 3, 4, ...lastLines]);
  expect(present(registration).code?.split('\n')[3]?.trim()).toBe(nested.action);
  expect(session.answer).toBe(answer);
  const end = move(registration, 2);
  expect(present({ ...end, revealed: true }).example).toContain('바깥 콜백');
});

it('keeps nested callbacks in FIFO order and rejects incomplete or deeper nesting', () => {
  expect(start('event-loop', 'A pB>tC tD>pE F').answer).toBe('A F B D E C');
  expect(start('event-loop', 'pA>pB pC tD').answer).toBe('A C B D');
  expect(start('event-loop', 'tA>tB tC').answer).toBe('A C B');
  for (const input of ['A>tC', 'pB>', 'pB>C', 'pB>tC>pD', 'pB>>tC']) {
    const invalid = start('event-loop', input);
    expect(invalid.error).toContain('중첩');
    expect(invalid.steps).toHaveLength(0);
  }
});

// Only the source generated by the lab and the authored question run here, never learner code.
async function consoleOrder(code: string) {
  const output: string[] = [];
  vm.runInNewContext(code, { console: { log: (value: string) => output.push(value) }, setTimeout });
  await new Promise(resolve => setTimeout(resolve, 5));
  return output.join(' ');
}

it('orders every short await program the way the JavaScript engine does', async () => {
  const bodies = [['3'], ['7'], ['null']];
  for (const body of bodies) if (body.length < 4) bodies.push(...['3', '7', 'null'].map(token => [...body, token]));
  expect(bodies).toHaveLength(120);
  const inputs = bodies.flatMap(body => [['await', ...body].join(' '), ['call', ...body].join(' ')]);
  const sessions = inputs.map(input => start('await-order', input));
  const actual = await Promise.all(sessions.map(session => consoleOrder(present(session).code!)));
  expect(sessions.map(({ input, answer }) => [input, answer])).toEqual(inputs.map((input, i) => [input, actual[i]]));
});

it('asks about the program that the await lab opens with, and marks its real order as the answer', async () => {
  const question = questions.find(item => item.id === 'await-order')!;
  const session = start('await-order');
  expect(present(session).code).toBe(question.code);
  expect(question.choices[question.answer]).toBe(session.answer);
  expect(await consoleOrder(question.code!)).toBe(session.answer);
  expect(new Set(question.choices).size).toBe(question.choices.length);
  // The followup is the third example.
  expect(start('await-order', 'await 3 null 7').answer).toBe('1 3 6 7 5 2 4');
});

it('calls the awaited function at once and always leaves the caller at await', () => {
  const { steps } = start('await-order');
  expect(steps.map(step => step.line)).toEqual([9, 10, 2, 3, 7, 3, 11, 12, undefined, 4, 11, 9]);
  const states = steps.map(step => step.state);
  expect(states[4]).toBe('스택 script → load → save · 마이크로 [] · 태스크 [4] · 콘솔 1 3');
  // save() has already finished, yet load gives way to the line after its call.
  expect(states[5]).toBe('스택 script · 마이크로 [load 나머지] · 태스크 [4] · 콘솔 1 3');
  expect(steps[5]!.why).toContain('이미 끝났어도');
  expect(states[7]).toBe('스택 script · 마이크로 [load 나머지,5] · 태스크 [4] · 콘솔 1 3 6');
  // Without await, load keeps going instead.
  const call = start('await-order', 'call 3').steps;
  expect(call[5]!.state).toBe('스택 script → load · 마이크로 [] · 태스크 [4] · 콘솔 1 3 2');
});

it('queues the rest of the caller only after an unfinished awaited function completes', () => {
  const { steps } = start('await-order', 'await 3 null 7');
  const six = steps.findIndex(step => step.action === "console.log('6')");
  expect(steps[six]!.state).toBe('스택 script · 마이크로 [save 나머지,5] · 태스크 [4] · 콘솔 1 3 6');
  const queued = steps.findIndex(step => step.state.includes('load 나머지'));
  expect(steps[queued]!.action).toBe('save() 완료');
  expect(steps[queued]!.state).toBe('스택 [] · 마이크로 [5,load 나머지] · 태스크 [4] · 콘솔 1 3 6 7');
  expect(steps[queued]!.line).toBeUndefined();
});

it('shows the await program with aligned line numbers and follows the active line in the terminal', () => {
  const app = createTestApp({ ...createTerminalLab('await-order', vi.fn()), columns: 110, rows: 40 });
  const screen = () => app.screen().join('\n');
  expect(screen()).toContain("  7    console.log('3');");
  expect(screen()).toContain(" 12  console.log('6');");
  expect(screen()).toContain('1  await로 기다리기');
  app.press('2');
  expect(screen()).toContain('  3    save();');
  app.press('1');
  for (let i = 0; i < 6; i++) app.press('enter');
  expect(screen()).toContain('▸  3    await save();');
  expect(screen()).toContain('load 나머지');
  expect(screen().replace(/\s+/g, ' ')).toContain('save()가 이미 끝났어도 await는 load를 빠져나가요.');
});
