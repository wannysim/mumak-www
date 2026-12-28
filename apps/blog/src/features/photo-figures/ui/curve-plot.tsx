import { useTranslations } from 'next-intl';
import * as React from 'react';

import { sampleCurve, type Curve, type CurvePoint } from '../lib/curve';

interface CurveLine {
  key: string;
  curve: Curve;
  /** 지정하지 않으면 테마의 기본색으로 그린다. */
  color?: string;
  dash?: string;
}

interface CurvePlotProps {
  lines: CurveLine[];
  /** 조작점을 보여줄 커브 */
  active: Curve;
  /** 양 끝점을 가로로도 움직일 수 있는지 */
  movableEnds?: boolean;
  onMove: (index: number, target: CurvePoint) => void;
}

const STEP = 0.02;
const LARGE_STEP = 0.1;

function getKeyboardTarget(key: string, { x, y }: CurvePoint, movesSideways: boolean): CurvePoint | undefined {
  switch (key) {
    case 'ArrowUp':
      return { x, y: y + STEP };
    case 'ArrowDown':
      return { x, y: y - STEP };
    case 'ArrowRight':
      return movesSideways ? { x: x + STEP, y } : { x, y: y + STEP };
    case 'ArrowLeft':
      return movesSideways ? { x: x - STEP, y } : { x, y: y - STEP };
    case 'PageUp':
      return { x, y: y + LARGE_STEP };
    case 'PageDown':
      return { x, y: y - LARGE_STEP };
    case 'Home':
      return { x, y: 0 };
    case 'End':
      return { x, y: 1 };
    default:
      return undefined;
  }
}

function getPath(curve: Curve): string {
  const samples = sampleCurve(curve);
  return samples.map((y, i) => `${i ? 'L' : 'M'}${(i / (samples.length - 1)) * 100} ${100 - y * 100}`).join('');
}

function CurvePlot({ lines, active, movableEnds = false, onMove }: CurvePlotProps) {
  const t = useTranslations('toneCurve');
  const plotRef = React.useRef<HTMLDivElement>(null);

  function getLabel(index: number, point: CurvePoint): string {
    if (movableEnds && index === 0) return t('blackPoint');
    if (movableEnds && index === active.length - 1) return t('whitePoint');
    return t('point', { input: Math.round(point.x * 100) });
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>, index: number) {
    const plot = plotRef.current;
    if (!plot || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { left, top, width, height } = plot.getBoundingClientRect();
    onMove(index, {
      x: movableEnds ? (event.clientX - left) / width : active[index]!.x,
      y: 1 - (event.clientY - top) / height,
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>, index: number, movesSideways: boolean) {
    const target = getKeyboardTarget(event.key, active[index]!, movesSideways);
    if (!target) return;
    event.preventDefault();
    onMove(index, target);
  }

  return (
    <>
      <div ref={plotRef} className="relative aspect-square">
        <div className="absolute inset-y-0 -left-6 w-2 border border-border bg-linear-to-t from-black to-white" />
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
          <rect width="100" height="100" className="fill-muted/40 stroke-border" vectorEffect="non-scaling-stroke" />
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
          {lines.map(line => (
            <path
              key={line.key}
              d={getPath(line.curve)}
              className={line.color ? undefined : 'stroke-primary'}
              stroke={line.color}
              strokeWidth="4"
              strokeDasharray={line.dash}
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {/* 조작점은 HTML 요소로 둔다. SVG <g>에 건 touch-action은 듣지 않아 끌 때 페이지가 스크롤됐다. */}
        {active.map((point, index) => {
          const movesSideways = movableEnds && (index === 0 || index === active.length - 1);
          const values = { input: Math.round(point.x * 100), output: Math.round(point.y * 100) };
          return (
            <div
              key={index}
              role="slider"
              tabIndex={0}
              aria-orientation={movesSideways ? undefined : 'vertical'}
              aria-label={getLabel(index, point)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={values.output}
              aria-valuetext={movesSideways ? t('pointValue', values) : t('value', values)}
              className={`group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center outline-none ${movesSideways ? 'cursor-move' : 'cursor-ns-resize'}`}
              style={{ left: `${point.x * 100}%`, top: `${100 - point.y * 100}%` }}
              onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
              onPointerMove={event => handlePointerMove(event, index)}
              onKeyDown={event => handleKeyDown(event, index, movesSideways)}
            >
              <span className="size-4 rounded-full border-[3px] border-primary bg-background outline-offset-2 outline-ring group-focus-visible:outline-2" />
            </div>
          );
        })}
      </div>
      <div className="mt-6 h-2 border border-border bg-linear-to-r from-black to-white" />
    </>
  );
}

export { CurvePlot };
export type { CurveLine };
