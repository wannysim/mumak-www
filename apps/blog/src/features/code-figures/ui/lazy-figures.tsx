'use client';

import dynamic from 'next/dynamic';

// photo-figures와 같은 이유로 나눈다. 이 도식을 쓰지 않는 페이지는 코드를 받지 않는다.
const LazyEventLoopSteps = dynamic(() => import('./event-loop-steps').then(m => ({ default: m.EventLoopSteps })));
const LazyStateQueue = dynamic(() => import('./state-queue').then(m => ({ default: m.StateQueue })));
const LazyCorsRequest = dynamic(() => import('./cors-request').then(m => ({ default: m.CorsRequest })));
const LazyRefreshRotation = dynamic(() => import('./refresh-rotation').then(m => ({ default: m.RefreshRotation })));
const LazyHttpVersions = dynamic(() => import('./http-versions').then(m => ({ default: m.HttpVersions })));
const LazyRenderPipeline = dynamic(() => import('./render-pipeline').then(m => ({ default: m.RenderPipeline })));
const LazyListKeys = dynamic(() => import('./list-keys').then(m => ({ default: m.ListKeys })));

export {
  LazyEventLoopSteps,
  LazyStateQueue,
  LazyCorsRequest,
  LazyRefreshRotation,
  LazyHttpVersions,
  LazyRenderPipeline,
  LazyListKeys,
};
