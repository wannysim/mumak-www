/** 노트의 코드 블록을 옮긴 작은 프로그램. line은 코드 블록의 줄 번호다. */
type Op =
  | { type: 'log'; line: number; value: string }
  | { type: 'timer'; line: number; label: string; body: Op[] }
  | { type: 'micro'; line: number; label: string; body: Op[] }
  | { type: 'call'; line: number; name: string; body: Op[] }
  | { type: 'await'; line: number }
  | { type: 'await-call'; line: number; name: string; body: Op[] };

type StepKind =
  | 'start'
  | 'log'
  | 'timer'
  | 'micro'
  | 'call'
  | 'await'
  | 'awaitPending'
  | 'scriptEnd'
  | 'settle'
  | 'runMicro'
  | 'runTask'
  | 'end';

/** resumed는 await에서 나갔다가 이어서 실행할 함수다. */
interface Job {
  name: string;
  resumed: boolean;
}

interface Step {
  kind: StepKind;
  line?: number;
  subject: string;
  stack: string[];
  micro: Job[];
  tasks: Job[];
  output: string[];
}

interface Frame extends Job {
  ops: Op[];
  position: number;
  done: boolean;
  waiter?: Frame;
}

const PROGRAMS = {
  quiz: [
    { type: 'log', line: 1, value: '1' },
    { type: 'timer', line: 3, label: 'timer → 2', body: [{ type: 'log', line: 3, value: '2' }] },
    { type: 'micro', line: 5, label: 'then → 3', body: [{ type: 'log', line: 6, value: '3' }] },
    {
      type: 'call',
      line: 14,
      name: 'run()',
      body: [
        { type: 'log', line: 10, value: '4' },
        { type: 'await', line: 11 },
        { type: 'log', line: 12, value: '5' },
      ],
    },
    { type: 'log', line: 16, value: '6' },
  ],
  'one-task': [
    {
      type: 'timer',
      line: 1,
      label: 'timer → A',
      body: [
        { type: 'log', line: 2, value: 'A' },
        { type: 'micro', line: 3, label: 'micro → B', body: [{ type: 'log', line: 3, value: 'B' }] },
      ],
    },
    { type: 'timer', line: 5, label: 'timer → C', body: [{ type: 'log', line: 5, value: 'C' }] },
  ],
  'nested-await': [
    { type: 'timer', line: 11, label: 'timer → E', body: [{ type: 'log', line: 11, value: 'E' }] },
    {
      type: 'call',
      line: 12,
      name: 'order()',
      body: [
        { type: 'log', line: 2, value: 'A' },
        {
          type: 'await-call',
          line: 3,
          name: 'pay()',
          body: [
            { type: 'log', line: 7, value: 'C' },
            { type: 'await', line: 8 },
            { type: 'log', line: 9, value: 'D' },
          ],
        },
        { type: 'log', line: 4, value: 'B' },
      ],
    },
    { type: 'log', line: 13, value: 'F' },
  ],
} satisfies Record<string, Op[]>;

type ExampleName = keyof typeof PROGRAMS;

function createFrame(name: string, ops: Op[]): Frame {
  return { name, ops, position: 0, resumed: false, done: false };
}

/** 프로그램을 끝까지 돌리며 스택과 큐가 바뀌는 순간을 모두 기록한다. */
function trace(program: Op[]): Step[] {
  const steps: Step[] = [];
  const stack: Frame[] = [];
  const micro: Frame[] = [];
  const tasks: Frame[] = [];
  const output: string[] = [];

  function record(kind: StepKind, subject = '', line?: number) {
    const toJob = ({ name, resumed }: Frame): Job => ({ name, resumed });
    steps.push({
      kind,
      line,
      subject,
      stack: stack.map(frame => frame.name),
      micro: micro.map(toJob),
      tasks: tasks.map(toJob),
      output: [...output],
    });
  }

  function leave(frame: Frame) {
    stack.pop();
    frame.resumed = true;
  }

  function execute(frame: Frame) {
    while (frame.position < frame.ops.length) {
      const op = frame.ops[frame.position++]!;
      if (op.type === 'log') {
        output.push(op.value);
        record('log', op.value, op.line);
      } else if (op.type === 'timer' || op.type === 'micro') {
        (op.type === 'timer' ? tasks : micro).push(createFrame(op.label, op.body));
        record(op.type, op.label, op.line);
      } else if (op.type === 'await') {
        leave(frame);
        micro.push(frame);
        record('await', frame.name, op.line);
        return;
      } else {
        const callee = createFrame(op.name, op.body);
        stack.push(callee);
        record('call', op.name, op.line);
        execute(callee);
        if (op.type === 'await-call') {
          leave(frame);
          if (callee.done) micro.push(frame);
          else callee.waiter = frame;
          record(callee.done ? 'await' : 'awaitPending', frame.name, op.line);
          return;
        }
      }
    }
    stack.pop();
    frame.done = true;
    if (frame.waiter) {
      micro.push(frame.waiter);
      record('settle', frame.name);
    }
  }

  const script = createFrame('script', program);
  stack.push(script);
  record('start');
  execute(script);
  record('scriptEnd');

  for (;;) {
    const kind = micro.length > 0 ? 'runMicro' : 'runTask';
    const next = micro.shift() ?? tasks.shift();
    if (!next) break;
    stack.push(next);
    record(kind, next.name);
    execute(next);
  }
  record('end');
  return steps;
}

export { PROGRAMS, trace };
export type { ExampleName, Job, Step, StepKind };
