'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';

import {
  clampOutput,
  CURVE_INPUTS,
  findPreset,
  sampleCurve,
  TONE_CURVE_PRESETS,
  type CurveOutputs,
  type ToneCurvePreset,
} from '../lib/curve';
import { ToneScene } from './tone-scene';

interface ToneCurveProps {
  preset?: ToneCurvePreset;
  /** 그림 설명. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

const PRESET_NAMES = Object.keys(TONE_CURVE_PRESETS) as ToneCurvePreset[];
// Lightroom Parametric Curve의 영역 이름. 앱 안에서 찾는 이름이라 번역하지 않는다.
const REGIONS = ['Shadows', 'Darks', 'Lights', 'Highlights'];
const STEP = 0.02;
const LARGE_STEP = 0.1;

function getKeyboardOutput(key: string, output: number): number | undefined {
  switch (key) {
    case 'ArrowUp':
    case 'ArrowRight':
      return output + STEP;
    case 'ArrowDown':
    case 'ArrowLeft':
      return output - STEP;
    case 'PageUp':
      return output + LARGE_STEP;
    case 'PageDown':
      return output - LARGE_STEP;
    case 'Home':
      return 0;
    case 'End':
      return 1;
    default:
      return undefined;
  }
}

function ToneCurve({ preset = 'linear', children }: ToneCurveProps) {
  const t = useTranslations('toneCurve');
  const id = React.useId();
  const plotRef = React.useRef<HTMLDivElement>(null);
  const [outputs, setOutputs] = React.useState<CurveOutputs>(TONE_CURVE_PRESETS[preset]);

  const samples = sampleCurve(outputs);
  const tableValues = samples.join(' ');
  const curvePath = samples
    .map((y, i) => `${i ? 'L' : 'M'}${(i / (samples.length - 1)) * 100} ${100 - y * 100}`)
    .join('');
  const activePreset = findPreset(outputs);

  function setOutput(index: number, value: number) {
    setOutputs(current => current.map((output, i) => (i === index ? clampOutput(value) : output)));
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>, index: number) {
    const plot = plotRef.current;
    if (!plot || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { top, height } = plot.getBoundingClientRect();
    setOutput(index, 1 - (event.clientY - top) / height);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>, index: number) {
    const next = getKeyboardOutput(event.key, outputs[index]!);
    if (next === undefined) return;
    event.preventDefault();
    setOutput(index, next);
  }

  return (
    <figure data-slot="tone-curve" className="not-prose my-6 rounded-lg border border-border p-4">
      <div role="group" aria-label={t('presets')} className="mb-4 flex flex-wrap gap-2">
        {PRESET_NAMES.map(name => (
          <Button
            key={name}
            size="sm"
            variant={activePreset === name ? 'secondary' : 'ghost'}
            aria-pressed={activePreset === name}
            onClick={() => setOutputs(TONE_CURVE_PRESETS[name])}
          >
            {t(`preset.${name}`)}
          </Button>
        ))}
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-2">
        <div className="relative overflow-hidden rounded-md">
          <svg viewBox="0 0 320 240" role="img" aria-label={t('scene')} className="block h-auto w-full">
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
                <feComponentTransfer>
                  <feFuncR type="table" tableValues={tableValues} />
                  <feFuncG type="table" tableValues={tableValues} />
                  <feFuncB type="table" tableValues={tableValues} />
                </feComponentTransfer>
              </filter>
              <clipPath id={`${id}-adjusted`}>
                <rect x="160" width="160" height="240" />
              </clipPath>
            </defs>
            <g id={`${id}-scene`}>
              <ToneScene id={id} />
            </g>
            <g clipPath={`url(#${id}-adjusted)`}>
              <g filter={`url(#${id}-filter)`}>
                <use href={`#${id}-scene`} />
              </g>
            </g>
            <path d="M160 0v240" stroke="white" strokeWidth="1.5" />
          </svg>
          <span className="absolute bottom-2 left-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">
            {t('original')}
          </span>
          <span className="absolute right-2 bottom-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">
            {t('adjusted')}
          </span>
        </div>

        <div className="mt-2 mr-2 ml-6 text-xs text-muted-foreground">
          <div ref={plotRef} className="relative aspect-square">
            <div className="absolute inset-y-0 -left-6 w-2 border border-border bg-linear-to-t from-black to-white" />
            <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
              <rect
                width="100"
                height="100"
                className="fill-muted/40 stroke-border"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M25 0v100M50 0v100M75 0v100M0 25h100M0 50h100M0 75h100"
                className="stroke-border"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M0 100L100 0"
                className="stroke-muted-foreground"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={curvePath}
                className="stroke-primary"
                strokeWidth="4"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {/* 조작점은 HTML 요소로 둔다. SVG <g>에 건 touch-action은 듣지 않아 끌 때 페이지가 스크롤됐다. */}
            {CURVE_INPUTS.map((input, index) => {
              const output = outputs[index]!;
              const percent = Math.round(output * 100);
              return (
                <div
                  key={input}
                  role="slider"
                  tabIndex={0}
                  aria-orientation="vertical"
                  aria-label={t('point', { input: input * 100 })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  aria-valuetext={t('value', { output: percent })}
                  className="group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize touch-none place-items-center outline-none"
                  style={{ left: `${input * 100}%`, top: `${100 - output * 100}%` }}
                  onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
                  onPointerMove={event => handlePointerMove(event, index)}
                  onKeyDown={event => handleKeyDown(event, index)}
                >
                  <span className="size-4 rounded-full border-[3px] border-primary bg-background outline-offset-2 outline-ring group-focus-visible:outline-2" />
                </div>
              );
            })}
          </div>
          <div className="mt-6 h-2 border border-border bg-linear-to-r from-black to-white" />
          <div className="mt-1 grid grid-cols-4 text-center" aria-hidden="true">
            {REGIONS.map(region => (
              <span key={region}>{region}</span>
            ))}
          </div>
          <p className="mt-2 text-center">{t('axes')}</p>
        </div>
      </div>

      {children && <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption>}
    </figure>
  );
}

export { ToneCurve };
