interface CurvePoint {
  /** 원본 밝기(0~1) */
  x: number;
  /** 보정 후 밝기(0~1) */
  y: number;
}

/** 입력이 작은 점부터 늘어놓은 조절점. */
type Curve = readonly CurvePoint[];

/** 끝점을 안쪽으로 당겨도 이웃한 점과 겹치지 않게 남기는 간격. */
const MIN_GAP = 0.05;

/** 출력값만으로 커브를 만든다. 입력은 0부터 1까지 고르게 나뉜다. */
function toCurve(outputs: readonly number[]): Curve {
  return outputs.map((y, i) => ({ x: i / (outputs.length - 1), y }));
}

function clamp(value: number, min = 0, max = 1): number {
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}

/** 점 하나를 옮긴다. 가로로는 양 끝점만 움직인다. */
function movePoint(curve: Curve, index: number, target: CurvePoint): Curve {
  const last = curve.length - 1;

  return curve.map((point, i) => {
    if (i !== index) return point;
    const y = clamp(target.y);
    if (i === 0) return { x: clamp(target.x, 0, curve[1]!.x - MIN_GAP), y };
    if (i === last) return { x: clamp(target.x, curve[last - 1]!.x + MIN_GAP, 1), y };
    return { x: point.x, y };
  });
}

function getTangents(curve: Curve): number[] {
  const slopes = curve.slice(1).map((point, i) => (point.y - curve[i]!.y) / (point.x - curve[i]!.x));

  return curve.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined) return after!;
    if (after === undefined) return before;
    // 방향이 바뀌는 점에서 접선을 눕혀야 곡선이 조절점 밖으로 튀지 않는다.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/**
 * 조절점을 모두 지나고, 이웃한 두 점의 출력 범위를 벗어나지 않는 곡선(monotone cubic).
 * 끝점 바깥의 입력은 끝점의 출력으로 고정된다.
 */
function evaluateCurve(curve: Curve, input: number): number {
  const first = curve[0]!;
  const last = curve.at(-1)!;
  if (input <= first.x) return first.y;
  if (input >= last.x) return last.y;

  const tangents = getTangents(curve);
  const end = curve.findIndex(point => input <= point.x);
  const from = curve[end - 1]!;
  const to = curve[end]!;
  const width = to.x - from.x;
  const t = (input - from.x) / width;

  return (
    (1 + 2 * t) * (1 - t) ** 2 * from.y +
    t * (1 - t) ** 2 * width * tangents[end - 1]! +
    t ** 2 * (3 - 2 * t) * to.y +
    t ** 2 * (t - 1) * width * tangents[end]!
  );
}

/** 점이 1% 단위로 움직이므로 100등분하면 끝점의 꺾임이 그대로 남는다. */
function sampleCurve(curve: Curve, steps = 100): number[] {
  return Array.from({ length: steps + 1 }, (_, i) => Number(evaluateCurve(curve, i / steps).toFixed(4)));
}

function isSameCurve(a: Curve, b: Curve): boolean {
  return a.length === b.length && a.every((point, i) => point.x === b[i]!.x && point.y === b[i]!.y);
}

export { evaluateCurve, isSameCurve, movePoint, sampleCurve, toCurve };
export type { Curve, CurvePoint };
