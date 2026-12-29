'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { countSteps, getSkyBands, MAX_LIFT, SKY_WIDTH, STEPS, type Format } from '../lib/raw-vs-jpeg';

const FORMATS: Format[] = ['jpeg', 'raw'];
/** 줄무늬가 눈에 띄기 시작하는 양. 어두운 쪽에서 이웃한 JPEG 단계가 화면 값(0~255)으로 5 넘게 벌어진다. */
const BANDING_FROM = 2.5;

interface RawVsJpegProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function RawVsJpeg({ children }: RawVsJpegProps) {
  const t = useTranslations('rawVsJpeg');
  const [lift, setLift] = React.useState(0);
  const result = lift === 0 ? 'same' : lift < BANDING_FROM ? 'holds' : 'banded';

  return (
    <figure data-slot="raw-vs-jpeg" className="not-prose my-6 rounded-lg border border-border p-4">
      <div className="space-y-3">
        {FORMATS.map(format => (
          <div key={format}>
            <p className="flex items-baseline justify-between text-xs text-muted-foreground">
              <span className="text-sm font-medium text-foreground">{t(format)}</span>
              {t('steps', { total: STEPS[format], used: countSteps(format, MAX_LIFT) })}
            </p>
            <svg
              viewBox={`0 0 ${SKY_WIDTH} 200`}
              role="img"
              aria-label={t('scene', { format: t(format) })}
              className="mt-1 block h-auto w-full rounded-md border border-border"
            >
              <g shapeRendering="crispEdges">
                {getSkyBands(format, lift).map(({ x, shade }) => (
                  // 다음 띠가 덮으므로 끝까지 칠한다. 띠 사이에 틈이 생기지 않는다.
                  <rect key={x} x={x} width={SKY_WIDTH - x} height="180" fill={`rgb(${shade} ${shade} ${shade})`} />
                ))}
              </g>
              <path
                d="M0 168q80-22 180-6t190-8q90-26 160-4t110 0v50H0zM452 160l12-46 12 46zM474 162l16-66 16 66zM504 162l11-40 11 40zM540 164l13-52 13 52zM92 166l10-36 10 36zM112 168l8-26 8 26z"
                fill="#000"
              />
            </svg>
          </div>
        ))}
      </div>

      <label className="mt-2 flex items-center gap-3 text-sm">
        {t('lift')}
        <input
          type="range"
          min={0}
          max={MAX_LIFT}
          step={0.5}
          value={lift}
          aria-valuetext={t('stops', { stops: lift })}
          onChange={event => setLift(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 accent-primary"
        />
        <span className="w-18 text-right whitespace-nowrap tabular-nums" aria-hidden="true">
          {t('stops', { stops: lift })}
        </span>
      </label>
      <p aria-live="polite" className="mt-1 min-h-10 text-sm break-keep">
        {t(result)}
      </p>

      {children ? <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
    </figure>
  );
}

export { RawVsJpeg };
