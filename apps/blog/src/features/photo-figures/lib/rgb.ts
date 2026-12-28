import { evaluateCurve, isSameCurve, movePoint, toCurve, type Curve, type CurvePoint } from './curve';

const CHANNELS = ['red', 'green', 'blue'] as const;
type Channel = (typeof CHANNELS)[number];
type ChannelCurves = Record<Channel, Curve>;

interface RgbPreset {
  curves: ChannelCurves;
  /** 이 예시에서 함께 움직이는 채널 */
  selected: Channel[];
}

const NEUTRAL = toCurve([0, 0.25, 0.5, 0.75, 1]);

const RGB_PRESETS = {
  linear: { curves: { red: NEUTRAL, green: NEUTRAL, blue: NEUTRAL }, selected: ['red', 'green'] },
  'add-yellow': {
    curves: { red: toCurve([0, 0.3, 0.6, 0.8, 1]), green: toCurve([0, 0.3, 0.6, 0.8, 1]), blue: NEUTRAL },
    selected: ['red', 'green'],
  },
  'cut-blue': {
    curves: { red: NEUTRAL, green: NEUTRAL, blue: toCurve([0, 0.2, 0.4, 0.7, 1]) },
    selected: ['blue'],
  },
  'teal-orange': {
    curves: {
      red: toCurve([0, 0.17, 0.5, 0.84, 1]),
      green: toCurve([0, 0.26, 0.5, 0.76, 1]),
      blue: toCurve([0.08, 0.33, 0.5, 0.67, 0.9]),
    },
    selected: ['blue'],
  },
  'cross-process': {
    curves: { red: NEUTRAL, green: NEUTRAL, blue: toCurve([0.15, 0.32, 0.5, 0.68, 0.85]) },
    selected: ['blue'],
  },
} satisfies Record<string, RgbPreset>;

type RgbPresetName = keyof typeof RGB_PRESETS;

/** 첫 번째로 고른 채널이 목표로 간 만큼 나머지 채널도 같이 옮긴다. 채널 사이의 차이는 남는다. */
function moveChannels(curves: ChannelCurves, selected: Channel[], index: number, target: CurvePoint): ChannelCurves {
  const leadCurve = curves[selected[0]!];
  const lead = leadCurve[index]!;
  // 목표가 아니라 실제로 옮겨진 거리를 쓴다. 앞 채널이 끝에 닿은 뒤에도 나머지가 계속 밀리지 않는다.
  const moved = movePoint(leadCurve, index, target)[index]!;
  const dx = moved.x - lead.x;
  const dy = moved.y - lead.y;

  return Object.fromEntries(
    CHANNELS.map(channel => {
      const curve = curves[channel];
      const point = curve[index]!;
      return [
        channel,
        selected.includes(channel) ? movePoint(curve, index, { x: point.x + dx, y: point.y + dy }) : curve,
      ];
    })
  ) as ChannelCurves;
}

function findRgbPreset(curves: ChannelCurves): RgbPresetName | undefined {
  return (Object.keys(RGB_PRESETS) as RgbPresetName[]).find(name =>
    CHANNELS.every(channel => isSameCurve(RGB_PRESETS[name].curves[channel], curves[channel]))
  );
}

/** 검정부터 흰색까지의 회색이 커브를 지난 뒤 어떤 색이 되는지 CSS 그라디언트로 만든다. */
function getGrayGradient(curves: ChannelCurves, steps = 20): string {
  const stops = Array.from({ length: steps + 1 }, (_, i) => {
    const channels = CHANNELS.map(channel => Math.round(evaluateCurve(curves[channel], i / steps) * 255));
    return `rgb(${channels.join(' ')})`;
  });
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

export { CHANNELS, findRgbPreset, getGrayGradient, moveChannels, RGB_PRESETS };
export type { Channel, ChannelCurves, RgbPresetName };
