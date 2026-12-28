/** 조절점의 입력 위치. 톤 커브의 네 영역을 나누는 기본 경계와 같다. */
const CURVE_INPUTS = [0, 0.25, 0.5, 0.75, 1] as const;

type CurveOutputs = readonly number[];

const TONE_CURVE_PRESETS = {
  linear: [0, 0.25, 0.5, 0.75, 1],
  's-curve': [0, 0.15, 0.5, 0.85, 1],
  fade: [0.2, 0.34, 0.54, 0.77, 1],
} satisfies Record<string, CurveOutputs>;

type ToneCurvePreset = keyof typeof TONE_CURVE_PRESETS;

function clampOutput(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}

function getTangents(outputs: CurveOutputs): number[] {
  const slopes = CURVE_INPUTS.slice(1).map((x, i) => (outputs[i + 1]! - outputs[i]!) / (x - CURVE_INPUTS[i]!));

  return CURVE_INPUTS.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined) return after!;
    if (after === undefined) return before;
    // 방향이 바뀌는 점에서 접선을 눕혀야 곡선이 조절점 밖으로 튀지 않는다.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/** 조절점을 모두 지나고, 이웃한 두 점의 출력 범위를 벗어나지 않는 곡선(monotone cubic). */
function evaluateCurve(outputs: CurveOutputs, input: number): number {
  const tangents = getTangents(outputs);
  const next = CURVE_INPUTS.findIndex((x, i) => i > 0 && input <= x);
  const end = next === -1 ? CURVE_INPUTS.length - 1 : next;
  const start = end - 1;
  const width = CURVE_INPUTS[end]! - CURVE_INPUTS[start]!;
  const t = (input - CURVE_INPUTS[start]!) / width;

  return (
    (1 + 2 * t) * (1 - t) ** 2 * outputs[start]! +
    t * (1 - t) ** 2 * width * tangents[start]! +
    t ** 2 * (3 - 2 * t) * outputs[end]! +
    t ** 2 * (t - 1) * width * tangents[end]!
  );
}

function sampleCurve(outputs: CurveOutputs, steps = 32): number[] {
  return Array.from({ length: steps + 1 }, (_, i) => Number(evaluateCurve(outputs, i / steps).toFixed(4)));
}

function findPreset(outputs: CurveOutputs): ToneCurvePreset | undefined {
  return (Object.keys(TONE_CURVE_PRESETS) as ToneCurvePreset[]).find(name =>
    TONE_CURVE_PRESETS[name].every((value, i) => value === outputs[i])
  );
}

export { CURVE_INPUTS, TONE_CURVE_PRESETS, clampOutput, evaluateCurve, findPreset, sampleCurve };
export type { CurveOutputs, ToneCurvePreset };
