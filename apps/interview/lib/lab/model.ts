import { principles } from '@/lib/principles';

import { algorithms } from './algorithms';
import { concepts } from './concepts';
import { eventProgram } from './event-loop';
import type { LabRecord } from './history';
import { practice } from './practice';
import { check, type Lab, type Step } from './scenario';
import { countLimit, handler } from './snapshot';
import { structures } from './structures';
import { windows } from './windows';

export const labs = new Map<string, Lab>();
for (const group of [concepts, windows, algorithms, structures, practice]) {
  for (const [id, lab] of Object.entries(group)) {
    check(!labs.has(id), '중복 실습: ' + id);
    labs.set(id, lab);
  }
}
export type Replay = { steps: Step[]; position: number };
export function move<T extends Replay>(state: T, delta: number): T {
  return { ...state, position: Math.max(0, Math.min(state.steps.length, state.position + delta)) };
}
export type Session = Replay & {
  id: string;
  input: string;
  prediction: string;
  answer: string;
  error?: string;
  initial?: number;
  explanation?: string;
  revealed?: boolean;
};
export function start(id: string, raw = labs.get(id)!.samples[0]!): Session {
  const steps: Step[] = [],
    input = raw.trim();
  const base = { id, input, position: 0, prediction: '' };
  try {
    check(input.length > 0 && input.length <= 80, '조건은 1~80자로 입력하세요.');
    const answer = labs
      .get(id)!
      .run(input, (action, state, why, line, diagram) => steps.push({ action, state, why, line, diagram }));
    check(steps.length, '동작을 하나 이상 입력하세요.');
    return { ...base, steps, answer: String(answer) };
  } catch (error) {
    return {
      ...base,
      steps: [],
      answer: '',
      error: error instanceof Error ? error.message : '입력값을 확인해 주세요.',
    };
  }
}

export function resumeLab(id: string, record?: LabRecord): Session {
  if (!record) return start(id);
  const { input, position, prediction, explanation, initial } = record;
  const session = start(id, input);
  return { ...session, input, position: Math.min(position, session.steps.length), prediction, explanation, initial };
}

export function present(session: Session) {
  const { id, position, steps, prediction, answer, error } = session;
  const input = session.input.trim();
  const lab = labs.get(id)!,
    lesson = principles.get(id)!;
  const done = position > 0 && position === steps.length;
  const step = steps[position - 1];
  const sample = lab.samples[(lab.samples.indexOf(input) + 1) % lab.samples.length]!;
  const controls: { key: string; label: string; apply: () => Session }[] = [];
  function change(key: string, label: string, value: string) {
    controls.push({
      key,
      label,
      apply: () => ({ ...start(id, value), initial: key === 'r' || key === 'v' ? undefined : session.initial }),
    });
  }
  const react = id === 'state-snapshot' && !error ? handler(input) : undefined;
  if (react) {
    const { count, amount, code, calls } = react;
    if (calls.length < 12) {
      change('f', 'setCount(5)', input + ' 5');
      change('c', 'setCount(count + ' + amount + ')', input + ' c' + amount);
      change('p', 'setCount(prev => prev + ' + amount + ')', input + ' p' + amount);
    }
    if (code.length) change('d', '마지막 호출 삭제', [count, amount, ...calls.slice(0, -1)].join(' '));
    change('x', '호출 모두 지우기', count + ' ' + amount);
    if (done && Math.abs(Number(answer)) <= countLimit)
      controls.unshift({
        key: 'n',
        label: '새 렌더에서 다시 클릭',
        apply: () => ({ ...start(id, input.replace(/^-?\d+/, answer)), initial: session.initial ?? count }),
      });
  }
  const events = id === 'event-loop' && !error ? eventProgram(input).lines : undefined;
  if (events && input.length < 77) {
    const next = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find(c => !input.includes(c));
    if (next) {
      change('s', '동기 ' + next + ' 추가', input + ' ' + next);
      change('p', 'Promise ' + next + ' 추가', input + ' p' + next);
      change('t', '타이머 ' + next + ' 추가', input + ' t' + next);
    }
  }
  change('v', '다른 조건', sample);
  change('r', '초기화', lab.samples[0]!);
  const feedback = done
    ? (prediction.trim()
        ? (prediction.trim() === answer ? '예측 일치' : '예측 ' + prediction + ' · 실제 결과와 비교해 보세요.') + ' · '
        : '') +
      '결과 ' +
      answer
    : undefined;
  const nested = events && input.includes('>');
  const prompt = nested ? '안쪽 콜백은 언제 예약되고, 다음 타이머와 어떤 순서로 실행되나요?' : lesson.prompt;
  const example = nested
    ? '안쪽 작업은 바깥 콜백이 해당 줄을 실행할 때 예약됩니다. 타이머 안에서 예약한 Promise 콜백은 다음 타이머보다 먼저 실행되고, Promise 안에서 예약한 0ms 타이머는 먼저 등록된 0ms 타이머 뒤에서 실행됩니다.'
    : lesson.answer;
  const reflect = done
    ? '내 말로 설명하기 · ' + prompt + '\n면접처럼 조건, 바뀐 값, 그 이유를 순서대로 말해 보세요.'
    : undefined;
  return {
    title: lesson.title,
    previous: lesson.previous ? principles.get(lesson.previous) : undefined,
    nextLesson: lesson.next ? principles.get(lesson.next) : undefined,
    label: lab.label,
    prompt: lab.prompt,
    question: react ? lab.prompt.slice(0, lab.prompt.indexOf('?') + 1) : lab.prompt,
    events,
    canCompare: !position && !react && !error,
    examples: lab.samples.map((value, i) => ({
      value,
      label: lab.sampleLabels?.[i] ?? value,
    })),
    step,
    done,
    feedback,
    reflect,
    explanationLabel: '면접 답변 연습',
    example: done && session.revealed ? example : undefined,
    revealLabel: session.revealed ? '예시 접기' : '답변 예시 확인',
    restart: () => ({ ...start(id, input), explanation: '', revealed: false, initial: session.initial }),
    rule: done ? lesson.rule : undefined,
    next: steps[position]?.action.startsWith('다음 렌더링') ? '다음 렌더링' : position ? '다음 단계' : '실험 시작',
    controls,
    react,
    code: react
      ? [
          'const [count, setCount] = useState(' + (session.initial ?? react.count) + ');',
          'const handleClick = () => {',
          ...react.code.map(s => '  ' + s + ';'),
          '  console.log(count);',
          '};',
        ].join('\n')
      : events?.join('\n'),
  };
}
