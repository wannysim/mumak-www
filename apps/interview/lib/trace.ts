import type { RunResult } from '@/lib/code-runner';
import type { Replay } from '@/lib/lab/model';

export const freeCode = 'let sum = 0;\nfor (const n of [1, 2, 3]) {\n  sum += n;\n}\nconsole.log(sum);';
export const traceHelp =
  'JavaScript 문장과 조건, 함수 진입과 반환, console.log를 기록해요. 자유 실험은 await, 예제는 solve가 반환한 Promise를 기다려요. 따로 예약된 작업은 빠질 수 있어요. 2초 · 최대 199단계 · 값은 일부만 표시해요.';
export function timeline(code: string, outcome: RunResult): Replay {
  const lines = code.split(/\r\n?|\n|\u2028|\u2029/);
  const steps = (outcome.steps ?? []).map((step, i, history) => {
    const before = history[i - 1]?.state.split('\n') ?? [];
    const fields = step.state.split('\n').filter(row => row.includes(' = '));
    const unchanged = fields.filter(row => before.includes(row)).map(row => row.split(' = ')[0]);
    const changed = fields
      .filter(row => !before.includes(row) && before.some(prev => prev.startsWith(row.split(' = ')[0] + ' = ')))
      .map(row => row.split(' = ')[0]);
    const comparison = [
      changed.length ? '변경 ' + changed.join(', ') : '',
      unchanged.length ? '유지 ' + unchanged.join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      ...step,
      why: comparison ? step.why + ' ' + comparison : step.why,
      action: step.line
        ? step.line + '행 · ' + step.action + '\n' + (lines[step.line - 1] ?? '').trim().slice(0, 300)
        : step.action,
    };
  });
  return { steps, position: steps.length ? 1 : 0 };
}
