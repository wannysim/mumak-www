'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { cn } from '@mumak/ui/lib/utils';

import {
  BUILDING_GAP,
  BUILDING_HEIGHT,
  getHeightRatio,
  getScale,
  getViewSlope,
  MAX_GROWTH,
  METHODS,
  PERSON_HEIGHT,
  START,
  takeShot,
  type Method,
} from '../lib/subject-distance';

interface SubjectDistanceProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

// 카메라 높이와, 카메라 정면에서 옆으로 벗어난 거리(m). 가장 크게 담아도 인물과 건물이 모두 화면에 들어온다.
const CAMERA_HEIGHT = 0.65;
const PERSON_X = -0.8;
const BUILDING_X = 0.75;
const BUILDING_WIDTH = 3;
const TREES_GAP = 40;
// 위에서 본 그림이 담는 범위(m).
const MAP = { left: -3, width: 27, height: 7.4 };
const PERSON_AT = START.distance;
const BUILDING_AT = START.distance + BUILDING_GAP;
// 방법을 바꿀 때만 부드럽게 옮긴다. 슬라이더를 끄는 동안에는 손을 바로 따라간다.
const MOVE = 'duration-300 ease-out group-has-[input:active]:transition-none motion-reduce:transition-none';

/** 위에서 본 그림에서 카메라 출발점부터 meters만큼 떨어진 가로 위치. */
function toMapLeft(meters: number): string {
  return `${((meters - MAP.left) / MAP.width) * 100}%`;
}

/** 땅에 선 물체를 m 단위로 그리면 센서에 맺힌 자리와 크기로 옮긴다. */
function Standing({ x, scale, children }: { x: number; scale: number; children: React.ReactNode }) {
  return (
    <g
      className={cn('transition-transform', MOVE)}
      style={{ transform: `translate(${x * scale}px, ${CAMERA_HEIGHT * scale}px) scale(${scale})` }}
    >
      {children}
    </g>
  );
}

/** 사진 속 높이를 재는 자. */
function HeightMark({ x, height }: { x: number; height: number }) {
  return (
    <path
      d={`M${x - 0.1} 0h.2M${x - 0.1} ${-height}h.2M${x} 0V${-height}`}
      fill="none"
      stroke="#1d2733"
      strokeWidth="1.5"
      vectorEffect="non-scaling-stroke"
    />
  );
}

function SubjectDistance({ children }: SubjectDistanceProps) {
  const t = useTranslations('subjectDistance');
  const id = React.useId();
  const [method, setMethod] = React.useState<Method>('zoom');
  const [growth, setGrowth] = React.useState(MAX_GROWTH);

  const shot = takeShot(method, growth);
  const { distance, focalLength } = shot;
  const cameraAt = PERSON_AT - distance;
  const ratio = getHeightRatio(shot).toFixed(2);
  const shotText = { focalLength: Math.round(focalLength), distance: distance.toFixed(1) };

  return (
    <figure
      data-slot="subject-distance"
      className="group @container not-prose my-6 rounded-lg border border-border p-4"
    >
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
      <div className="grid gap-x-4 gap-y-3 @lg:grid-cols-2">
        <div>
          {/* 1칸이 센서의 1mm다. y=0이 지평선이다. */}
          <svg viewBox="-18 -15.4 36 24" role="img" aria-label={t('photo')} className="block h-auto w-full rounded-md">
            <defs>
              <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8fb2cf" />
                <stop offset="1" stopColor="#f0e6d6" />
              </linearGradient>
              <linearGradient id={`${id}-ground`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#b9bd8f" />
                <stop offset="1" stopColor="#7f8f60" />
              </linearGradient>
            </defs>
            <rect x="-18" y="-15.4" width="36" height="15.4" fill={`url(#${id}-sky)`} />
            <rect x="-18" width="36" height="8.6" fill={`url(#${id}-ground)`} />
            <Standing x={0} scale={getScale(distance + TREES_GAP, focalLength)}>
              <rect x="-80" y="-1.6" width="160" height="1.8" fill="#7e9476" />
            </Standing>
            <Standing x={BUILDING_X} scale={getScale(distance + BUILDING_GAP, focalLength)}>
              <rect x={-BUILDING_WIDTH / 2} y="-2.1" width={BUILDING_WIDTH} height="2.1" fill="#f3e6cf" />
              <path d={`M-1.7 -2.05L0 ${-BUILDING_HEIGHT}L1.7 -2.05z`} fill="#b4553f" />
              <path d="M-1.1 -1.6h.8v.8h-.8z" fill="#5d7f96" />
              <path d="M-.7 -1.6v.8M-1.1 -1.2h.8" stroke="#f3e6cf" strokeWidth=".06" />
              <path d="M.3 -1.6h.75V0H.3z" fill="#7a4f38" />
              <circle cx=".9" cy="-.78" r=".05" fill="#f3e6cf" />
              <HeightMark x={1.9} height={BUILDING_HEIGHT} />
            </Standing>
            <Standing x={PERSON_X} scale={getScale(distance, focalLength)}>
              <ellipse rx=".32" ry=".035" fill="#4d5a38" opacity=".5" />
              <path d="M-.15 -.7h.3L.13 0H.02L0 -.5L-.02 0h-.11z" fill="#2c3240" />
              <path
                d="M-.19 -1.05L-.23 -.68M.19 -1.05L.23 -.68"
                stroke="#b9721f"
                strokeWidth=".09"
                strokeLinecap="round"
              />
              <path d="M-.18 -1.08q0-.14.13-.14h.1q.13 0 .13.14v.45h-.36z" fill="#d98a2b" />
              <circle cy={-PERSON_HEIGHT + 0.13} r=".12" fill="#e0b08e" />
              <path d="M-.13 -1.35a.13.15 0 0 1 .26 0q-.13-.07-.26 0z" fill="#33241d" />
              <HeightMark x={-0.4} height={PERSON_HEIGHT} />
            </Standing>
          </svg>
          <p className="mt-2 text-center text-sm font-medium tabular-nums">{t('ratio', { ratio })}</p>
        </div>

        <div>
          <div className="relative">
            <svg
              viewBox={`${MAP.left} ${-MAP.height / 2} ${MAP.width} ${MAP.height}`}
              aria-hidden
              className="block h-auto w-full rounded-md bg-muted"
            >
              <g className={cn('transition-transform', MOVE)} style={{ transform: `translate(${cameraAt}px, 0px)` }}>
                <path
                  d="M0 0L30 -30V30z"
                  vectorEffect="non-scaling-stroke"
                  className={cn('fill-primary/15 stroke-primary transition-transform', MOVE)}
                  style={{ transform: `scale(1, ${getViewSlope(focalLength)})` }}
                />
                <path d="M0 -.35L-.5 -.2V-.6H-1.6V.6H-.5V.2L0 .35z" className="fill-foreground" />
              </g>
              <circle cx={PERSON_AT} cy={PERSON_X} r=".35" className="fill-foreground" />
              <rect
                x={BUILDING_AT}
                y={BUILDING_X - BUILDING_WIDTH / 2}
                width="2.4"
                height={BUILDING_WIDTH}
                className="fill-muted-foreground"
              />
            </svg>
            <span
              aria-hidden
              className={cn(
                'absolute top-1.5 -translate-x-1/2 text-xs font-medium tabular-nums transition-[left]',
                MOVE
              )}
              style={{ left: toMapLeft(cameraAt - 0.8) }}
            >
              {shotText.focalLength}mm
            </span>
          </div>
          <p className="relative mt-1 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{t('topView')}</span>
            <span className="absolute -translate-x-1/2" style={{ left: toMapLeft(PERSON_AT) }}>
              {t('person', { distance: shotText.distance })}
            </span>
            <span>{t('building', { distance: (distance + BUILDING_GAP).toFixed(1) })}</span>
          </p>

          <div role="group" aria-label={t('method')} className="mt-3 flex gap-2">
            {METHODS.map(name => (
              <Button
                key={name}
                variant={name === method ? 'default' : 'outline'}
                aria-pressed={name === method}
                onClick={() => setMethod(name)}
                className="h-11 flex-1 px-2"
              >
                {t(name)}
              </Button>
            ))}
          </div>
          <label className="mt-1 flex items-center gap-3 text-sm">
            {t('size')}
            <input
              type="range"
              min={1}
              max={MAX_GROWTH}
              step={0.25}
              value={growth}
              aria-valuetext={t('shot', shotText)}
              onChange={event => setGrowth(Number(event.target.value))}
              className="h-11 min-w-0 flex-1 accent-primary"
            />
          </label>
          <p aria-live="polite" className="mt-1 min-h-10 text-sm break-keep">
            {t(`why.${growth === 1 ? 'start' : method}`, { ratio })}
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs break-keep text-muted-foreground">{t('model')}</p>
    </figure>
  );
}

export { SubjectDistance };
