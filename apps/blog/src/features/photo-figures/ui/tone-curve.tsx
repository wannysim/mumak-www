'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { isSameCurve, movePoint, toCurve, type Curve } from '../lib/curve';
import { CurvePlot } from './curve-plot';
import { PresetButtons } from './preset-buttons';
import { SplitScene } from './split-scene';

interface CurveFigureProps<Name extends string> {
  presets: Record<Name, Curve>;
  preset: Name;
  movableEnds?: boolean;
  /** 그림 설명. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

const TONE_PRESETS = {
  linear: toCurve([0, 0.25, 0.5, 0.75, 1]),
  's-curve': toCurve([0, 0.15, 0.5, 0.85, 1]),
  fade: toCurve([0.2, 0.34, 0.54, 0.77, 1]),
};

// 점이 둘뿐이라 끝점을 옮기면 선 전체가 함께 기운다.
const ENDPOINT_PRESETS = {
  linear: toCurve([0, 1]),
  'lift-black': toCurve([0.15, 1]),
  'crush-black': [
    { x: 0.15, y: 0 },
    { x: 1, y: 1 },
  ],
  'lower-white': toCurve([0, 0.85]),
  'clip-white': [
    { x: 0, y: 0 },
    { x: 0.85, y: 1 },
  ],
} satisfies Record<string, Curve>;

// Lightroom Parametric Curve의 영역 이름. 앱 안에서 찾는 이름이라 번역하지 않는다.
const REGIONS = ['Shadows', 'Darks', 'Lights', 'Highlights'];

function CurveFigure<Name extends string>({ presets, preset, movableEnds = false, children }: CurveFigureProps<Name>) {
  const t = useTranslations('toneCurve');
  const [curve, setCurve] = React.useState<Curve>(presets[preset]);
  const names = Object.keys(presets) as Name[];

  return (
    <figure data-slot="tone-curve" className="not-prose my-6 rounded-lg border border-border p-4">
      <PresetButtons
        names={names}
        active={names.find(name => isSameCurve(presets[name], curve))}
        onSelect={name => setCurve(presets[name])}
      />
      <div className="grid items-center gap-4 sm:grid-cols-2">
        <SplitScene red={curve} green={curve} blue={curve} />
        <div className="mt-2 mr-2 ml-6 text-xs text-muted-foreground">
          <CurvePlot
            lines={[{ key: 'curve', curve }]}
            active={curve}
            movableEnds={movableEnds}
            onMove={(index, target) => setCurve(current => movePoint(current, index, target))}
          />
          <div className="mt-1 grid grid-cols-4 text-center" aria-hidden="true">
            {REGIONS.map(region => (
              <span key={region}>{region}</span>
            ))}
          </div>
          <p className="mt-2 text-center">
            {t('axes')} {t(movableEnds ? 'dragEnds' : 'drag')}
          </p>
        </div>
      </div>
      {children && <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption>}
    </figure>
  );
}

type FigureProps<Presets> = { preset?: keyof Presets; children?: React.ReactNode };

function ToneCurve({ preset = 'linear', children }: FigureProps<typeof TONE_PRESETS>) {
  return (
    <CurveFigure presets={TONE_PRESETS} preset={preset}>
      {children}
    </CurveFigure>
  );
}

function CurveEndpoints({ preset = 'linear', children }: FigureProps<typeof ENDPOINT_PRESETS>) {
  return (
    <CurveFigure presets={ENDPOINT_PRESETS} preset={preset} movableEnds>
      {children}
    </CurveFigure>
  );
}

export { CurveEndpoints, ToneCurve };
