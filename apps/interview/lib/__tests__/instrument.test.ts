import vm from 'node:vm';
import { expect, it } from 'vitest';

import type { RunResult } from '../code-runner';
import { workerSource } from '../code-worker';
import { codeProblems, type CodeTest } from '../curriculum';
import { instrument } from '../instrument';
import { timeline } from '../trace';

// Checked-in fixtures only, as in curriculum.test.ts. Never accept a user draft here.
async function fixture(source: string, tests: CodeTest[] = []): Promise<RunResult> {
  const payload = { ...instrument(source, !tests.length), tests };
  return new Promise(resolve => {
    const context = vm.createContext({ structuredClone, setTimeout, self: { postMessage: resolve }, payload });
    new vm.Script(workerSource + '\nself.onmessage({data:payload});').runInContext(context, { timeout: 1500 });
  });
}
it.each(codeProblems)('$id runs its instrumented reference against the first real input', async p => {
  const result = await fixture(p.solution, [p.tests[0]!]);
  expect(result.error).toBeUndefined();
  expect(result.steps?.length).toBeGreaterThan(0);
  // Run the same transformed statements through the original grader, keeping receiver and return values.
  const transformed = instrument(p.solution);
  const graded = await new Promise<RunResult>(resolve => {
    const code = 'const ' + transformed.hook + '=(_line,_kind,_reads,value)=>value;\n' + transformed.code;
    const context = vm.createContext({
      structuredClone,
      setTimeout,
      self: { postMessage: resolve },
      payload: { code, tests: p.tests },
    });
    new vm.Script(workerSource + '\nself.onmessage({data:payload});').runInContext(context, { timeout: 1500 });
  });
  expect(graded.error).toBeUndefined();
  expect(graded.results.map(r => r.passed)).toEqual(p.tests.map(() => true));
});

it('preserves short circuit, receiver, destructuring, getter and increment semantics', async () => {
  const result = await fixture(`let hits=0;
 const obj={x:2, get value(){ hits++; return this.x; }, inc(){return this.x++;}};
 const {value}=obj;
 if(false && obj.inc()) hits++;
 const old=obj.inc();
 console.log(value,old,obj.x,hits);`);
  expect(result.error).toBeUndefined();
  expect(result.steps?.find(s => s.action === 'console.log')?.state).toContain('[2, 2, 3, 1]');
  expect(result.steps?.find(s => s.action === '조건')?.line).toBe(4);
});
it('takes detached snapshots, including cycles, while preserving loop iterations', async () => {
  const result = await fixture('const a=[];\nfor(let i=0;i<2;i++){a.push(i);}\na.push(a);');
  const snapshots = result.steps?.filter(s => s.action === '실행').map(s => s.state);
  expect(snapshots?.[0]).toContain('a = [0]');
  expect(snapshots?.[1]).toContain('a = [0, 1]');
  expect(snapshots?.[2]).toContain('a = [0, 1, ↻]');
});
it('shows awaited errors, bounded output and invalid code', async () => {
  const test = codeProblems[0]!.tests[0]!;
  const result = await fixture("async function solve(){await Promise.resolve();throw Error('rejected')}", [test]);
  expect(result.error).toBe('rejected');
  expect(result.steps?.at(-1)?.action).toBe('실행 오류');
  const long = await fixture('let n=0; while(n<200)n++;');
  expect(long.steps).toHaveLength(200);
  expect(long.steps?.at(-1)?.action).toBe('기록 제한');
  expect(() => instrument('let =')).toThrow(SyntaxError);
  expect(() => instrument('x'.repeat(20001))).toThrow(/20,000/);
});

it('shows collection entries and holes without inventing values', async () => {
  const result = await fixture("const a=[,1]; const m=new Map([['x', 3]]); const s=new Set([4]);");
  const state = result.steps?.at(-1)?.state;
  expect(state).toContain('[<빈 칸>, 1]');
  expect(state).toContain('Map {"x" → 3}');
  expect(state).toContain('Set {4}');
  expect(() => instrument('new Proxy({}, {})')).toThrow(/Proxy/);
});

it('records awaited free-script values before an asynchronous failure', async () => {
  const outcome = await fixture("const a=await Promise.resolve(2);await Promise.reject(Error('awaited'));");
  expect(outcome.steps?.[0]?.state).toBe('a = 2');
  expect(outcome.error).toBe('awaited');
});

it('uses source positions and distinguishes changed and retained values', async () => {
  const source = 'let n=1, k=4;\nn++;';
  const replay = timeline(source, await fixture(source));
  expect(replay.steps[1]?.action).toContain('2행 · 실행\nn++;');
  expect(replay.steps[1]?.why).toContain('변경 n · 유지 k');
});
