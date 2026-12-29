'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { FRAME_RATES, getLook, getOpenRatio, getShutterSpeed, getBlurs, STRIP_PART } from '../lib/shutter-angle';

interface ShutterAngleProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

const RADIUS = 47;
// 빛을 막는 원판과 빛을 받지 못한 필름. 두 테마에서 모두 어두워야 하므로 테마 색을 쓰지 않는다.
const DARK = '#2b2b30';
const FRAME_LINE = '#a3a3ab';

/** 12시에서 시계 방향으로 각도만큼 뚫린 부채꼴. 시작과 끝이 겹치면 호가 사라지므로 360°는 조금 덜 돌린다. */
function getOpeningPath(angle: number): string {
  const end = (Math.min(angle, 359.99) * Math.PI) / 180;
  const x = (Math.sin(end) * RADIUS).toFixed(2);
  const y = (-Math.cos(end) * RADIUS).toFixed(2);
  return `M0 0V${-RADIUS}A${RADIUS} ${RADIUS} 0 ${angle > 180 ? 1 : 0} 1 ${x} ${y}z`;
}

function toPercent(share: number): string {
  return `${share * 100}%`;
}

function ShutterAngle({ children }: ShutterAngleProps) {
  const t = useTranslations('shutterAngle');
  const [angle, setAngle] = React.useState(180);

  return (
    <figure data-slot="shutter-angle" className="not-prose my-6 rounded-lg border border-border p-4">
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-8">
        <div className="flex items-center gap-4 sm:flex-col sm:text-center">
          <svg
            viewBox="-50 -50 100 100"
            role="img"
            aria-label={t('disc', { angle })}
            className="size-28 shrink-0 sm:size-36"
          >
            <circle r="50" fill={DARK} />
            <path d={getOpeningPath(angle)} className="fill-primary" />
            <circle r="5" fill={DARK} />
          </svg>
          <div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:justify-center">
              <span aria-hidden className="size-2 rounded-xs bg-primary" />
              {t('ratio')}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {`${angle} ÷ 360 = ${Number((getOpenRatio(angle) * 100).toFixed(1))}%`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{t('turn')}</p>
          </div>
        </div>

        <div>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-4 rounded-xs bg-primary" />
              {t('blur')}
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="h-3 w-2.5 border-x border-muted-foreground" />
              {t('scale', { part: STRIP_PART })}
            </span>
          </p>
          <ul className="mt-2 space-y-2">
            {FRAME_RATES.map(fps => (
              <li key={fps} className="text-xs">
                <p className="flex justify-between tabular-nums">
                  <span>{fps}fps</span>
                  <span className="font-medium">
                    {t('speed', { denominator: Math.round(1 / getShutterSpeed(angle, fps)) })}
                  </span>
                </p>
                <svg aria-hidden="true" className="mt-1 block h-5 w-full">
                  <rect width="100%" height="100%" fill={DARK} />
                  {getBlurs(angle, fps).map(({ start, length }) => (
                    <React.Fragment key={start}>
                      <rect x={toPercent(start)} width="1" height="100%" fill={FRAME_LINE} />
                      <rect
                        x={toPercent(start)}
                        y="6"
                        width={toPercent(length)}
                        height="8"
                        rx="1.5"
                        className="fill-primary"
                      />
                    </React.Fragment>
                  ))}
                </svg>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <label className="mt-3 flex items-center gap-3 text-sm">
        {t('angle')}
        <input
          type="range"
          min={45}
          max={360}
          step={15}
          value={angle}
          aria-valuetext={`${angle}°`}
          onChange={event => setAngle(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 accent-primary"
        />
        <span className="w-10 text-right tabular-nums" aria-hidden="true">
          {angle}°
        </span>
      </label>
      <p aria-live="polite" className="mt-2 min-h-10 text-sm break-keep lg:min-h-5">
        {t(`look.${getLook(angle)}`)}
      </p>
      <p className="mt-2 text-xs break-keep text-muted-foreground">{t('model')}</p>

      {children ? <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
    </figure>
  );
}

export { ShutterAngle };
