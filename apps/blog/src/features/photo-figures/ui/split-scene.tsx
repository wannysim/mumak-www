import { useTranslations } from 'next-intl';
import * as React from 'react';

import { sampleCurve, type Curve } from '../lib/curve';
import { ToneScene } from './tone-scene';

/** 왼쪽 절반은 원본, 오른쪽 절반은 채널별 커브를 적용한 장면. */
function SplitScene({ red, green, blue }: { red: Curve; green: Curve; blue: Curve }) {
  const t = useTranslations('toneCurve');
  const id = React.useId();

  return (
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
              <feFuncR type="table" tableValues={sampleCurve(red).join(' ')} />
              <feFuncG type="table" tableValues={sampleCurve(green).join(' ')} />
              <feFuncB type="table" tableValues={sampleCurve(blue).join(' ')} />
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
      <span className="absolute bottom-2 left-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">{t('original')}</span>
      <span className="absolute right-2 bottom-2 rounded bg-background/85 px-1.5 py-0.5 text-xs">{t('adjusted')}</span>
    </div>
  );
}

export { SplitScene };
