// Capture the operands when the simulation runs. Renderers never need to infer them from Korean text.
type Diagram =
  | { kind: 'queue'; entries: string[]; active?: number }
  | { kind: 'range'; values: readonly (string | number)[]; left: number; right: number }
  | { kind: 'lanes'; lanes: [label: string, values: string[]][] };

export type Step = { action: string; state: string; why: string; line?: number; diagram?: Diagram };
type Emit = (action: string, state: string, why: string, line?: number, diagram?: Diagram) => void;
export type Lab = {
  label: string;
  samples: string[];
  sampleLabels?: string[];
  prompt: string;
  /** The program these inputs describe. Both surfaces show it and highlight each step's `line` in it. */
  code?: (input: string) => string[];
  run: (input: string, emit: Emit) => string | number;
};

export function check(valid: unknown, message = '입력 형식과 범위를 확인해 주세요.'): asserts valid {
  if (!valid) throw new Error(message);
}
export function integer(value: string | undefined, min = 0, max = 999) {
  check(value && /^-?\d+$/.test(value) && +value >= min && +value <= max, min + '~' + max + ' 정수를 입력하세요.');
  return Number(value);
}
export function numbers(input: string, min = 0) {
  const parts = input.split(',');
  check(parts.length <= 16, '숫자는 최대 16개까지 입력하세요.');
  return parts.map(v => integer(v, min));
}
export function pair(input: string) {
  const [left, right, ...extra] = input.split(/\s+/);
  check(left && right && !extra.length, '두 항목을 공백으로 구분하세요.');
  return [left, right] as const;
}
