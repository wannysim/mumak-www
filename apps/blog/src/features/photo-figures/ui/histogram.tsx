'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';

import {
  applyExposure,
  BIN_COUNT,
  exposeHistogram,
  getClipping,
  SCENE_HISTOGRAM,
  smoothHistogram,
} from '../lib/exposure';
import { ToneScene } from './tone-scene';

interface HistogramProps {
  /** 처음 노출(stop). MDX에서는 문자열로 들어온다. */
  exposure?: number | string;
  /** 잘린 곳 표시를 켠 채로 시작한다. */
  clipping?: boolean;
  /** 그림 설명. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

const MAX_STOPS = 3;
const DISPLAY_HISTOGRAM = smoothHistogram(SCENE_HISTOGRAM);
const DISPLAY_PEAK = Math.max(...exposeHistogram(DISPLAY_HISTOGRAM, 0));
// Lightroom이 잘린 곳을 칠하는 색(검정은 파랑, 흰색은 빨강). 테마가 아니라 앱의 표시 규칙을 따른다.
const SHADOW_COLOR = { css: '#2f6bff', channels: [0.18, 0.42, 1] };
const HIGHLIGHT_COLOR = { css: '#e5322d', channels: [0.9, 0.2, 0.18] };
const LUMA = [0.2126, 0.7152, 0.0722];
const MASK_GAIN = 255;

/** 밝기가 경계를 넘은 픽셀만 한 색으로 칠하는 feColorMatrix 값. */
function getMask(channels: number[], threshold: number, side: 'above' | 'below'): string {
  const gain = side === 'above' ? MASK_GAIN : -MASK_GAIN;
  const color = channels.map(channel => `0 0 0 0 ${channel}`).join(' ');
  return `${color} ${LUMA.map(weight => weight * gain).join(' ')} 0 ${-threshold * gain}`;
}

function getHistogramPath(stops: number): string {
  const bins = exposeHistogram(DISPLAY_HISTOGRAM, stops);
  const peak = Math.max(...bins.slice(1, -1), DISPLAY_PEAK / 2) * 1.1;
  const steps = bins.map((amount, i) => {
    const y = (100 - Math.min(1, amount / peak) * 100).toFixed(1);
    return `L${i} ${y}L${i + 1} ${y}`;
  });
  return `M0 100${steps.join('')}L${BIN_COUNT} 100z`;
}

function formatStops(stops: number): string {
  return `${stops > 0 ? '+' : stops < 0 ? '−' : ''}${Math.abs(stops)}`;
}

function Histogram({ exposure = 0, clipping = false, children }: HistogramProps) {
  const t = useTranslations('histogram');
  const id = React.useId();
  const [stops, setStops] = React.useState(Number(exposure));
  const [showClipping, setShowClipping] = React.useState(clipping);

  const { shadows, highlights } = getClipping(stops);
  const clippedText = t('clipped', {
    shadows: Math.round(shadows * 100),
    highlights: Math.round(highlights * 100),
  });
  const exposureTable = Array.from({ length: BIN_COUNT + 1 }, (_, i) =>
    Math.min(1, applyExposure(i / BIN_COUNT, stops)).toFixed(4)
  ).join(' ');

  return (
    <figure data-slot="histogram" className="not-prose my-6 rounded-lg border border-border p-4">
      <div className="grid items-center gap-4 sm:grid-cols-2">
        <svg viewBox="0 0 320 240" role="img" aria-label={t('scene')} className="block h-auto w-full rounded-md">
          <defs>
            <filter
              id={`${id}-filter`}
              filterUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="320"
              height="240"
              colorInterpolationFilters="sRGB"
            >
              <feComponentTransfer in="SourceGraphic" result="exposed">
                <feFuncR type="table" tableValues={exposureTable} />
                <feFuncG type="table" tableValues={exposureTable} />
                <feFuncB type="table" tableValues={exposureTable} />
              </feComponentTransfer>
              {showClipping && (
                <>
                  <feColorMatrix
                    in="SourceGraphic"
                    result="shadows"
                    values={getMask(SHADOW_COLOR.channels, applyExposure(1 / BIN_COUNT, -stops), 'below')}
                  />
                  <feColorMatrix
                    in="SourceGraphic"
                    result="highlights"
                    values={getMask(HIGHLIGHT_COLOR.channels, applyExposure(1 - 1 / BIN_COUNT, -stops), 'above')}
                  />
                  <feMerge>
                    <feMergeNode in="exposed" />
                    <feMergeNode in="shadows" />
                    <feMergeNode in="highlights" />
                  </feMerge>
                </>
              )}
            </filter>
          </defs>
          <g filter={`url(#${id}-filter)`}>
            <ToneScene id={id} />
          </g>
        </svg>

        <div className="text-xs text-muted-foreground">
          <svg
            viewBox={`0 0 ${BIN_COUNT} 100`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`${t('graph')}. ${clippedText}`}
            className="block h-32 w-full border border-b-0 border-border bg-muted/40"
          >
            <path d={getHistogramPath(stops)} className="fill-muted-foreground" />
            {shadows > 0 && <rect width="1" height="100" fill={SHADOW_COLOR.css} />}
            {highlights > 0 && <rect x={BIN_COUNT - 1} width="1" height="100" fill={HIGHLIGHT_COLOR.css} />}
          </svg>
          <div className="h-2 border border-border bg-linear-to-r from-black to-white" />
          <div className="mt-1 flex justify-between" aria-hidden="true">
            <span>{t('black')}</span>
            <span>{t('white')}</span>
          </div>
          <p className="mt-1 text-center tabular-nums">{clippedText}</p>

          <label className="mt-3 flex items-center gap-3 text-sm text-foreground">
            {t('exposure')}
            <input
              type="range"
              min={-MAX_STOPS}
              max={MAX_STOPS}
              step={0.25}
              value={stops}
              aria-valuetext={t('stops', { stops: formatStops(stops) })}
              onChange={event => setStops(Number(event.target.value))}
              className="h-11 min-w-0 flex-1 accent-primary"
            />
            <span className="w-12 text-right tabular-nums" aria-hidden="true">
              {formatStops(stops)}
            </span>
          </label>
          <Button
            size="sm"
            variant={showClipping ? 'secondary' : 'outline'}
            aria-pressed={showClipping}
            onClick={() => setShowClipping(current => !current)}
            className="mt-2 text-foreground"
          >
            {t('showClipping')}
          </Button>
        </div>
      </div>

      {children && <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption>}
    </figure>
  );
}

export { Histogram };
