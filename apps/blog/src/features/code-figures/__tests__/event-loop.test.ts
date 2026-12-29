import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { PROGRAMS, trace, type ExampleName } from '../lib/event-loop';

const FIGURE = /<EventLoopSteps example="([^"]+)">\s*```js\n([\s\S]*?)```\s*<\/EventLoopSteps>/g;
const CONTENT = path.resolve(import.meta.dirname, '../../../../content');

const figures = globSync('*/garden/**/*.mdx', { cwd: CONTENT }).flatMap(file =>
  [...readFileSync(path.join(CONTENT, file), 'utf8').matchAll(FIGURE)].map(([, example, code]) => ({
    file,
    example: example as ExampleName,
    code: code!,
  }))
);

/** 노트의 코드를 실제로 실행해 콘솔에 찍힌 순서를 얻는다. */
async function run(code: string): Promise<string[]> {
  const output: string[] = [];
  vm.runInNewContext(code, { console: { log: (value: string) => output.push(value) }, setTimeout, queueMicrotask });
  await new Promise(resolve => setTimeout(resolve, 20));
  return output;
}

describe('trace', () => {
  it('should be used by at least one note per example', () => {
    expect(new Set(figures.map(figure => figure.example))).toEqual(new Set(Object.keys(PROGRAMS)));
  });

  it.each(figures)('should print what $file really prints for $example', async ({ example, code }) => {
    const steps = trace(PROGRAMS[example]);
    const lines = code.split('\n');

    expect(steps.at(-1)!.output).toEqual(await run(code));
    for (const step of steps.filter(({ kind }) => kind === 'log')) {
      expect(lines[step.line! - 1]).toContain(`console.log('${step.subject}')`);
    }
  });

  it('should empty the microtask queue before taking one task', () => {
    const steps = trace(PROGRAMS['one-task']);
    const taken = steps.filter(({ kind }) => kind === 'runMicro' || kind === 'runTask');

    expect(taken.map(({ subject }) => subject)).toEqual(['timer → A', 'micro → B', 'timer → C']);
    expect(steps.filter(({ kind }) => kind === 'runTask').every(({ micro }) => micro.length === 0)).toBe(true);
  });

  it('should queue the outer function only after the inner promise settles', () => {
    const steps = trace(PROGRAMS['nested-await']);
    const queued = (kind: string) => steps.find(step => step.kind === kind)!.micro.map(job => job.name);

    expect(queued('awaitPending')).toEqual(['pay()']);
    expect(queued('settle')).toEqual(['order()']);
  });
});
