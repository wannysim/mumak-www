import { useEffect, useRef, useState } from 'react';

import { photoSourceOf } from '@/content/pages';
import { PERSON_NAME } from '@/content/temporary';
import { useFrameLoop } from '@/hooks/use-frame-loop';

import { sampleHistogram } from './photo-histogram';

import './photo-intro.css';

const preset = { page: 3, exposure: 0.5, warmth: 12, saturation: -16 };

function progress(time: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function Adjustment({
  label,
  value,
  range = 60,
  tone,
}: {
  label: string;
  value: number;
  range?: number;
  tone?: 'exposure' | 'warmth' | 'tint' | 'vibrance' | 'saturation';
}) {
  const formatted = Number(value.toFixed(tone === 'exposure' ? 2 : 0));
  return (
    <div className="adjustment" data-tone={tone}>
      <span>{label}</span>
      <span>
        {formatted > 0 ? '+' : ''}
        {formatted.toFixed(tone === 'exposure' ? 2 : 0)}
      </span>
      <div>
        <i style={{ left: `${50 + (50 * value) / range}%` }} />
      </div>
    </div>
  );
}

function ToneCurve({ amount, histogram }: { amount: number; histogram: ReturnType<typeof sampleHistogram> }) {
  const lift = 25 * amount;
  return (
    <svg viewBox="0 0 164 104" fill="none" className="tone-curve">
      <path
        d="M2 2H162V102H2Z M2 27H162M2 52H162M2 77H162 M42 2V102M82 2V102M122 2V102"
        stroke="currentColor"
        opacity=".16"
      />
      <g transform={`translate(2 2) scale(${0.55 + 0.45 * amount} 1)`}>
        {histogram.map(({ color, path }) => (
          <path
            key={color}
            d={path}
            fill={color}
            fillOpacity=".14"
            stroke={color}
            strokeOpacity=".55"
            strokeWidth=".65"
          />
        ))}
      </g>
      <path d="M2 102L162 2" stroke="currentColor" strokeDasharray="3 3" opacity=".3" />
      <path d={`M2 102 C42 ${77 + lift} 122 ${27 - lift} 162 2`} stroke="currentColor" strokeWidth="1.6" />
      {[0, 0.28, 0.72, 1].map(t => {
        const x = 2 + 120 * t + 120 * t * t - 80 * t * t * t;
        const y = 102 - (x - 2) * 0.625 + 3 * t * (1 - t) * (1 - 2 * t) * lift;
        return (
          <circle key={t} cx={x} cy={y} r="2.5" fill="var(--intro-paper)" stroke="currentColor" strokeWidth="1.4" />
        );
      })}
    </svg>
  );
}

// 비교 화면은 보정값이 모두 도착한 프레임에서 멈춘다.
const DEVELOPED_MS = 1060;
const FINISH_MS = 2900;

function PhotoIntro({
  hold,
  reducedMotion,
  onFinish,
}: {
  hold: boolean;
  reducedMotion: boolean;
  onFinish: () => void;
}) {
  const start = useRef<number | null>(null);
  const [frame, setFrame] = useState(0);
  const [histogram, setHistogram] = useState<ReturnType<typeof sampleHistogram>>([]);
  const time = reducedMotion ? DEVELOPED_MS : frame;
  useFrameLoop(!reducedMotion && (!hold || time < DEVELOPED_MS), now => {
    start.current ??= now;
    const elapsed = now - start.current;
    if (!hold && elapsed >= FINISH_MS) onFinish();
    else setFrame(hold ? Math.min(elapsed, DEVELOPED_MS) : elapsed);
  });

  // 인트로는 장식이다. 책을 바로 잡거나 키로 여는 입력을 가로채지 않는다.
  useEffect(() => {
    window.addEventListener('pointerdown', onFinish, true);
    window.addEventListener('keydown', onFinish, true);
    return () => {
      window.removeEventListener('pointerdown', onFinish, true);
      window.removeEventListener('keydown', onFinish, true);
    };
  }, [onFinish]);

  // 프리셋 한 번을 적용하듯 모든 표시와 사진을 같은 시계로 움직인다.
  const amount = progress(time, 180, DEVELOPED_MS);
  const fade = progress(time, 2230, 2790);
  return (
    <div className="photo-intro" aria-hidden="true" style={{ opacity: 1 - progress(time, 2460, FINISH_MS) }}>
      <div className="photo-intro__layout" style={{ opacity: 1 - fade }}>
        <div className="photo-intro__print">
          <img
            src={photoSourceOf(preset.page) ?? undefined}
            alt=""
            onLoad={event => setHistogram(sampleHistogram(event.currentTarget))}
            style={{
              filter: `brightness(${0.55 + 0.45 * amount}) saturate(${0.08 + amount * (0.92 + preset.saturation / 100)}) contrast(${0.76 + amount * 0.28})`,
            }}
          />
          <div
            className="photo-intro__temperature"
            style={{
              backgroundColor: '#ffad56',
              opacity: (Math.abs(preset.warmth) * amount) / 360,
            }}
          />
          <div
            className="photo-intro__type"
            style={{ filter: `blur(${(1 - amount) * 10}px)`, opacity: 0.18 + 0.82 * amount }}
          >
            <span>Photobook</span>
            <span>{PERSON_NAME}</span>
          </div>
        </div>
        <div className="photo-intro__panel">
          <div className="photo-intro__curve">
            <strong>톤 곡선</strong>
            <ToneCurve amount={amount} histogram={histogram} />
          </div>
          <div className="photo-intro__light">
            <strong>빛</strong>
            <Adjustment label="노출" value={preset.exposure * amount} range={2} tone="exposure" />
            <Adjustment label="대비" value={28 * amount} />
            <Adjustment label="밝은 영역" value={-39 * amount} />
            <Adjustment label="어두운 영역" value={35 * amount} />
            <Adjustment label="흰색 계열" value={18 * amount} />
            <Adjustment label="검정 계열" value={-24 * amount} />
          </div>
          <div className="photo-intro__color">
            <strong>색상</strong>
            <Adjustment label="색온도" value={preset.warmth * amount} range={40} tone="warmth" />
            <Adjustment label="색조" value={-13 * amount} tone="tint" />
            <Adjustment label="생동감" value={32 * amount} tone="vibrance" />
            <Adjustment label="채도" value={preset.saturation * amount} range={50} tone="saturation" />
          </div>
        </div>
      </div>
    </div>
  );
}

export { PhotoIntro };
