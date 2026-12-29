'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { cn } from '@mumak/ui/lib/utils';

import { correctLight, getCast, KELVIN, LIGHTS, NOON, type Light, type Rgb } from '../lib/white-balance';

const LIGHT_NAMES = Object.keys(LIGHTS) as Light[];
// 기본 손잡이와 트랙은 주황(accent)이라 사진에 더해지는 색으로 보인다. 손잡이 지름(20px)은 눈금을 들인 폭의 두 배다.
const THUMB =
  '[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-foreground [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-foreground';

function toCss(rgb: Rgb): string {
  return `color(srgb-linear ${rgb.map(channel => channel.toFixed(3)).join(' ')})`;
}

/** 적는 값마다 사진에 더해지는 색. Lightroom의 Temp 슬라이더처럼 왼쪽이 파랑, 오른쪽이 주황이다. */
const ADDED_COLORS = `linear-gradient(to right, ${Array.from(
  { length: (KELVIN.max - KELVIN.min) / KELVIN.step + 1 },
  (_, i) => toCss(correctLight(NOON, KELVIN.min + i * KELVIN.step))
).join(', ')})`;

interface WhiteBalanceProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

/** 벽과 컵이 무채색인 장면에 빛의 색을 입힌다. 사진을 흉내 낸 고정 색이라 테마 토큰을 쓰지 않는다. */
function Scene({ color: [red, green, blue], label }: { color: Rgb; label: string }) {
  const t = useTranslations('whiteBalance');
  const id = React.useId();

  return (
    <div className="relative overflow-hidden rounded-md">
      <svg viewBox="0 0 200 170" role="img" aria-label={`${t('scene')}, ${label}`} className="block h-auto w-full">
        <filter
          id={id}
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="200"
          height="170"
          colorInterpolationFilters="linearRGB"
        >
          <feColorMatrix values={`${red} 0 0 0 0  0 ${green} 0 0 0  0 0 ${blue} 0 0  0 0 0 1 0`} />
        </filter>
        <g filter={`url(#${id})`}>
          <rect width="200" height="170" fill="#bebebe" />
          <path d="M18 0h62l34 114H52z" fill="#cfcfcf" />
          <rect y="114" width="200" height="56" fill="#a87a52" />
          <path d="M0 114h200v5H0z" fill="#c2946a" />
          <path
            d="M150 84C146 62 132 52 118 52c2 18 14 30 32 32zM154 84c-6-26 2-46 14-56 8 18 4 42-14 56z"
            fill="#4f8f55"
          />
          <path
            d="M156 84c4-20 18-30 36-30-2 18-16 30-36 30zM151 84c-14-10-20-28-16-46 14 8 20 26 16 46z"
            fill="#3b7345"
          />
          <ellipse cx="154" cy="128" rx="28" ry="5" fill="#7c5636" />
          <path d="M132 82h44l-6 46h-32z" fill="#bf6243" />
          <path d="M129 80h50v10h-50z" fill="#d2775a" />
          <ellipse cx="66" cy="142" rx="38" ry="6" fill="#7c5636" />
          <path d="M88 88h8a15 15 0 0 1 0 34h-10" fill="none" stroke="#ededed" strokeWidth="7" />
          <path d="M34 74h56v56a12 12 0 0 1-12 12H46a12 12 0 0 1-12-12z" fill="#fafafa" />
          <path d="M76 74h14v56a12 12 0 0 1-12 12h-8q6-4 6-14z" fill="#dedede" />
          <ellipse cx="62" cy="74" rx="28" ry="6" fill="#ececec" />
          <ellipse cx="62" cy="75" rx="23" ry="4" fill="#5b3a29" />
          <ellipse cx="118" cy="148" rx="17" ry="4" fill="#7c5636" />
          <path d="M100 138q2-12 17-12 14 0 17 10l4 2-4 3q-4 8-17 8-14 0-17-11z" fill="#f0cb3c" />
        </g>
      </svg>
      <span className="absolute top-2 left-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">{label}</span>
    </div>
  );
}

function WhiteBalance({ children }: WhiteBalanceProps) {
  const t = useTranslations('whiteBalance');
  const [light, setLight] = React.useState<Light>('shade');
  const [entered, setEntered] = React.useState<number>(LIGHTS.shade);

  const actual = LIGHTS[light];
  const corrected = correctLight(actual, entered);

  return (
    <figure data-slot="white-balance" className="not-prose my-6 rounded-lg border border-border p-4">
      <p className="text-sm">{t('light')}</p>
      <div role="group" aria-label={t('light')} className="mt-1.5 grid grid-cols-3 gap-2">
        {LIGHT_NAMES.map(name => (
          <Button
            key={name}
            variant={name === light ? 'secondary' : 'outline'}
            aria-pressed={name === light}
            onClick={() => setLight(name)}
            className="h-14 flex-col gap-0.5 px-1 aria-pressed:border-foreground"
          >
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-3 rounded-full border border-foreground/40"
                style={{ backgroundColor: toCss(correctLight(LIGHTS[name], NOON)) }}
              />
              {t(name)}
            </span>
            <span className="text-xs font-normal">{LIGHTS[name]}K</span>
          </Button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Scene color={correctLight(actual, NOON)} label={t('before')} />
        <Scene color={corrected} label={t('after')} />
      </div>
      <p aria-live="polite" className="mt-3 min-h-10 text-sm break-keep lg:min-h-5">
        {t(`verdict.${getCast(corrected)}`)}
      </p>

      <label className="mt-3 block text-sm">
        <span className="flex justify-between">
          {t('entered')}
          <span className="font-medium tabular-nums" aria-hidden>
            {entered}K
          </span>
        </span>
        <span className="relative mt-1 block h-16">
          <span aria-hidden className="absolute inset-x-2.5 top-0 bottom-4.5 text-xs">
            <span
              className="absolute inset-x-0 bottom-0 h-2 rounded-full border border-muted-foreground/50 bg-origin-border"
              style={{ backgroundImage: ADDED_COLORS }}
            />
            <span
              className="absolute inset-y-0 border-l-2 border-foreground pl-1"
              style={{ left: `${((actual - KELVIN.min) / (KELVIN.max - KELVIN.min)) * 100}%` }}
            >
              {t('actual')}
            </span>
          </span>
          <input
            type="range"
            {...KELVIN}
            value={entered}
            aria-valuetext={`${entered}K`}
            onChange={event => setEntered(Number(event.target.value))}
            className={cn('absolute inset-x-0 bottom-0 h-11 w-full appearance-none bg-transparent', THUMB)}
          />
        </span>
      </label>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{t('addBlue')}</span>
        <span>{t('addOrange')}</span>
      </div>

      {children ? <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
    </figure>
  );
}

export { WhiteBalance };
