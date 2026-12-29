'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Switch } from '@mumak/ui/components/switch';

import {
  APERTURES,
  FOCAL_LENGTHS,
  getBackgroundBlur,
  getDistance,
  getMagnification,
  getSharpRange,
  SENSOR_WIDTH,
  type Shot,
} from '../lib/depth-of-field';

const PHOTO = { width: 320, height: 213 };
/**
 * 먼 불빛의 방향(탄젠트)과 색. 안에서 밖으로 고르게 퍼져 있어 어느 화각으로 봐도 비슷한 수가 담긴다.
 * 삼각함수의 끝자리는 서버와 브라우저가 다를 수 있어 반올림한다.
 */
const LIGHTS = Array.from({ length: 48 }, (_, i) => {
  const radius = 0.018 * 1.085 ** i;
  const angle = i * 2.4;
  const height = Math.sin(angle);
  return {
    x: Number((radius * Math.cos(angle)).toFixed(4)),
    y: Number((radius * height * (height > 0 ? 0.2 : 0.45)).toFixed(4)),
    color: ['#ffd08a', '#ff9f63', '#fff0cc', '#9cc8ff', '#ff8378'][i % 5],
  };
});

/** 가로세로 모두 1m를 29로 그린다. person은 인물이 선 자리, axis는 카메라 높이다. */
const RULER = { width: 324, meter: 29, person: 245, axis: 47, ground: 91 };
const MOVE = 'duration-200 ease-out motion-reduce:transition-none';

interface DepthOfFieldProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function formatLength(mm: number): string {
  if (mm === Infinity) return '∞';
  if (mm >= 1000) return `${(mm / 1000).toFixed(1)}m`;
  return `${(mm / 10).toFixed(mm < 100 ? 1 : 0)}cm`;
}

/** 인물은 배율만큼, 먼 불빛 사이의 간격은 초점거리만큼 커진다. 사진을 흉내 낸 고정 색이라 테마 토큰을 쓰지 않는다. */
function Photo({ shot, label }: { shot: Shot; label: string }) {
  const id = React.useId();
  const center = { x: PHOTO.width / 2, y: PHOTO.height / 2 };
  const perSensorMm = PHOTO.width / SENSOR_WIDTH;
  const blur = getBackgroundBlur(shot);

  return (
    <svg
      viewBox={`0 0 ${PHOTO.width} ${PHOTO.height}`}
      role="img"
      aria-label={label}
      className="block h-auto w-full rounded-md"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141b38" />
          <stop offset="0.42" stopColor="#4a4468" />
          <stop offset="0.62" stopColor="#1f2036" />
          <stop offset="1" stopColor="#14151f" />
        </linearGradient>
      </defs>
      <rect width={PHOTO.width} height={PHOTO.height} fill={`url(#${id})`} />
      {LIGHTS.map(({ x, y, color }) => (
        <circle
          key={x}
          cx={center.x + x * shot.focal * perSensorMm}
          cy={center.y + y * shot.focal * perSensorMm}
          r={1 + (blur * PHOTO.width) / 2}
          fill={color}
          opacity={Math.max(0.45, 0.95 - blur * 6)}
          className={`transition-[cx,cy,r,opacity] ${MOVE}`}
        />
      ))}
      {/* 아래 그림의 단위는 cm이고, 원점은 카메라 높이(바닥에서 약 1.5m)다. */}
      <g
        className={`transition-transform ${MOVE}`}
        style={{
          transform: `translate(${center.x}px, ${center.y}px) scale(${getMagnification(shot) * perSensorMm * 10})`,
        }}
      >
        <path d="M-16 58h32l-2 92h-11l-3-70-3 70h-11z" fill="#2c3550" />
        <path d="M-7 7q-16 2-18 10l-5 50h9l3-26v24h36v-24l3 26h9l-5-50q-2-8-18-10z" fill="#c96f4a" />
        <path d="M-5-4h10v11q-5 6-10 0z" fill="#d9a07c" />
        <path d="M-8-11a1.8 2.6 0 0 0 0 5M8-11a1.8 2.6 0 0 1 0 5" fill="#e0a883" />
        <ellipse cy="-9" rx="8" ry="11" fill="#efbd97" />
        <path d="M-9-7q-2-17 9-17t9 17q-1-7-4-9-7 2-11 0-2 2-3 9z" fill="#2b2027" />
        <path d="M-3.4-9.6v.8M3.4-9.6v.8" stroke="#3d2a2a" strokeWidth="1.3" strokeLinecap="round" />
        <path
          d="M.2-7.4q.9 1.7-.6 1.9M-2.2-3q2.2 1.5 4.4 0"
          stroke="#a8674c"
          strokeWidth=".7"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </svg>
  );
}

/** 인물을 고정하고 카메라를 움직인다. 눈금이 늘 같아서 또렷한 구간의 길이를 그대로 견줄 수 있다. */
function Ruler({ shot, label, tick }: { shot: Shot; label: string; tick: string }) {
  const { width, meter, person, axis, ground } = RULER;
  const toX = (distance: number) => person + ((distance - shot.distance) / 1000) * meter;
  const { near, far } = getSharpRange(shot);
  const cameraX = toX(0);
  const nearX = toX(near);
  const isBeyond = toX(far) > width;
  const frameHeight = (24 / getMagnification(shot) / 1000) * meter;

  return (
    <svg viewBox={`0 0 ${width} 108`} role="img" aria-label={label} className="block h-auto w-full">
      {/* 눈금을 벗어나는 쪽의 테두리는 그림 밖으로 밀어 열린 구간으로 보이게 한다. */}
      <rect
        x={nearX}
        y="-2"
        width={Math.min(toX(far), width + 2) - nearX}
        height={ground + 2}
        strokeWidth="1.5"
        className={`fill-primary/25 stroke-primary transition-[x,width] ${MOVE}`}
      />
      {isBeyond && (
        <text x={width - 4} y="16" textAnchor="end" className="fill-foreground text-sm font-medium">
          {far === Infinity ? '∞' : '→'}
        </text>
      )}
      <path
        d="M0 0L1-.5V.5z"
        className={`fill-foreground/10 stroke-muted-foreground transition-transform ${MOVE}`}
        vectorEffect="non-scaling-stroke"
        style={{ transform: `translate(${cameraX}px, ${axis}px) scale(${person - cameraX}, ${frameHeight})` }}
      />
      <path d={`M${person} 40.5a3.5 3.5 0 1 0 .1 0zM${person - 4} 50h8l-1 41h-6z`} className="fill-foreground" />
      <g
        className={`fill-foreground stroke-foreground transition-transform ${MOVE}`}
        style={{ transform: `translate(${cameraX}px, 0)` }}
      >
        <path d={`M-13 ${axis - 5}h9v2h4v6h-4v2h-9z`} stroke="none" />
        <path d={`M-8 ${axis + 5}L-13 ${ground}M-8 ${axis + 5}L-3 ${ground}`} />
      </g>
      <path
        d={`M0 ${ground}H${width}${Array.from({ length: 11 }, (_, i) => `M${person + (i - 8) * meter} ${ground}v4`).join('')}`}
        className="stroke-muted-foreground"
      />
      <rect
        x={cameraX}
        y={ground - 1}
        width={person - cameraX}
        height="2"
        className={`fill-foreground transition-[x,width] ${MOVE}`}
      />
      <g fontSize="13" className="fill-muted-foreground">
        <text x={(cameraX + person) / 2} y="106" textAnchor="middle" className="fill-foreground">
          {`${shot.distance / 1000}m`}
        </text>
        <text x={width} y="106" textAnchor="end">
          {tick}
        </text>
      </g>
    </svg>
  );
}

function Reading({ label, value, reference }: { label: React.ReactNode; value: string; reference?: string }) {
  return (
    <p className="mt-1.5 flex items-baseline gap-1.5 text-sm tabular-nums">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
      <span className="ml-auto text-xs text-muted-foreground">{reference}</span>
    </p>
  );
}

function StopSlider({
  label,
  stops,
  value,
  format,
  onChange,
}: {
  label: string;
  stops: number[];
  value: number;
  format: (stop: number) => string;
  onChange: (stop: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={stops.length - 1}
        value={stops.indexOf(value)}
        aria-valuetext={format(value)}
        onChange={event => onChange(stops[Number(event.target.value)]!)}
        className="h-11 min-w-0 flex-1 accent-primary"
      />
      <span className="w-14 text-right tabular-nums" aria-hidden="true">
        {format(value)}
      </span>
    </label>
  );
}

function DepthOfField({ children }: DepthOfFieldProps) {
  const t = useTranslations('depthOfField');
  const switchId = React.useId();
  const [focal, setFocal] = React.useState(FOCAL_LENGTHS[0]!);
  const [aperture, setAperture] = React.useState(2.8);
  const [keepsSize, setKeepsSize] = React.useState(false);

  const measure = (lens: number) => {
    const shot = { focal: lens, aperture, distance: getDistance(lens, keepsSize) };
    const { near, far } = getSharpRange(shot);
    return {
      shot,
      near: formatLength(near),
      isEndless: far === Infinity,
      sharp: formatLength(far - near),
      blur: `${(getBackgroundBlur(shot) * 100).toFixed(1)}%`,
    };
  };
  const { shot, near, isEndless, sharp, blur } = measure(focal);
  const widest = FOCAL_LENGTHS[0]!;
  const reference = measure(widest);
  const toReference = (value: string) => (focal === widest ? undefined : t('reference', { focal: widest, value }));

  return (
    <figure data-slot="depth-of-field" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
      <div className="@container">
        <div className="mx-auto grid max-w-md gap-3 *:min-w-0 @2xl:max-w-none @2xl:grid-cols-2 @2xl:gap-4">
          <div>
            <Photo shot={shot} label={t('photo')} />
            <Reading label={t('blur')} value={t('ofWidth', { value: blur })} reference={toReference(reference.blur)} />
          </div>
          <div>
            <Ruler shot={shot} label={t('ruler', { distance: shot.distance / 1000 })} tick={t('tick')} />
            <Reading
              label={
                <>
                  <span aria-hidden className="mr-1.5 inline-block h-3 w-2.5 border-x-2 border-primary bg-primary/25" />
                  {t('sharp')}
                </>
              }
              value={sharp}
              reference={toReference(reference.sharp)}
            />
            <div className="mt-1">
              <StopSlider
                label={t('focal')}
                stops={FOCAL_LENGTHS}
                value={focal}
                format={stop => `${stop}mm`}
                onChange={setFocal}
              />
              <StopSlider
                label={t('aperture')}
                stops={APERTURES}
                value={aperture}
                format={stop => `f/${stop}`}
                onChange={setAperture}
              />
              <label htmlFor={switchId} className="flex h-11 items-center gap-3 text-sm">
                {t('keepSize')}
                <Switch id={switchId} checked={keepsSize} onCheckedChange={setKeepsSize} />
              </label>
            </div>
          </div>
        </div>
        <p
          aria-live="polite"
          className="mx-auto mt-1 min-h-10 max-w-md text-sm break-keep @2xl:mt-3 @2xl:min-h-5 @2xl:max-w-none"
        >
          {isEndless ? t('endless', { near }) : t(keepsSize ? 'sameSize' : 'samePlace')}
        </p>
      </div>
    </figure>
  );
}

export { DepthOfField };
