'use client';

import dynamic from 'next/dynamic';

// mdxComponents는 모든 글·노트가 공유한다. 직접 등록하면 이 도식을 쓰지 않는 페이지도 코드를 받는다.
const LazyToneCurve = dynamic(() => import('./tone-curve').then(m => ({ default: m.ToneCurve })));
const LazyCurveEndpoints = dynamic(() => import('./tone-curve').then(m => ({ default: m.CurveEndpoints })));
const LazyRgbCurve = dynamic(() => import('./rgb-curve').then(m => ({ default: m.RgbCurve })));
const LazyHistogram = dynamic(() => import('./histogram').then(m => ({ default: m.Histogram })));

export { LazyCurveEndpoints, LazyHistogram, LazyRgbCurve, LazyToneCurve };
