'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { Switch } from '@mumak/ui/components/switch';
import { cn } from '@mumak/ui/lib/utils';

import { blockMainThread, LANES } from '../lib/render-pipeline';

const BLOCK_MS = 1000;
/** 막기 전에 바뀐 문구가 그려지고, 두 상자가 함께 움직이는 모습이 보일 만큼 기다린다. */
const LEAD_MS = 300;

// 100cqw는 상자가 오가는 칸의 너비다. translateX의 %는 상자 너비를 가리켜 쓸 수 없다.
const KEYFRAMES = `
@keyframes render-pipeline-left { to { left: calc(100cqw - 2rem); } }
@keyframes render-pipeline-transform { to { transform: translateX(calc(100cqw - 2rem)); } }
`;

interface RenderPipelineProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function RenderPipeline({ children }: RenderPipelineProps) {
  const t = useTranslations('renderPipeline');
  const switchId = React.useId();
  const figureRef = React.useRef<HTMLElement>(null);
  const [isMoving, setIsMoving] = React.useState(false);
  const [phase, setPhase] = React.useState<'ready' | 'blocking' | 'done'>('ready');
  const isBlocking = phase === 'blocking';

  React.useEffect(() => {
    if (!isBlocking) return;
    const timer = setTimeout(() => {
      blockMainThread(BLOCK_MS);
      setPhase('done');
    }, LEAD_MS);
    return () => clearTimeout(timer);
  }, [isBlocking]);

  // 화면 밖에서는 움직이지 않는다.
  React.useEffect(() => {
    if (!isMoving || !figureRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) setIsMoving(false);
    });
    observer.observe(figureRef.current);
    return () => observer.disconnect();
  }, [isMoving]);

  const block = () => {
    setIsMoving(true);
    setPhase('blocking');
  };

  return (
    <figure ref={figureRef} data-slot="render-pipeline" className="not-prose my-6 rounded-lg border border-border p-4">
      <style>{KEYFRAMES}</style>
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}

      <div className="space-y-2">
        {LANES.map(({ property, main, animation }) => (
          <div key={property} className="rounded-md border border-border p-2">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="mr-auto font-mono text-sm">{property}</span>
              {main ? (
                <>
                  <p
                    className={cn(
                      'rounded-sm border px-2 py-1',
                      isBlocking ? 'border-destructive bg-destructive/10' : 'border-border'
                    )}
                  >
                    <span className={cn('block', isBlocking ? 'font-medium' : 'text-muted-foreground')}>
                      {isBlocking ? t('mainBlocked') : t('main')}
                    </span>
                    {main}
                  </p>
                  <span aria-hidden>→</span>
                </>
              ) : null}
              <p className="rounded-sm border border-border px-2 py-1">
                <span className="block text-muted-foreground">{t('compositor')}</span>
                Composite
              </p>
            </div>
            <div aria-hidden className="@container relative mt-2 h-8 rounded-sm bg-muted">
              <div
                className={cn(
                  'absolute left-0 size-8 rounded-sm bg-primary',
                  animation,
                  // 막는 중에 꺼도 끝난 뒤에 멈춘다. 그래야 아래 설명이 본 것과 맞는다.
                  !isMoving && !isBlocking && '[animation-play-state:paused]'
                )}
              />
            </div>
          </div>
        ))}
      </div>

      <p aria-live="polite" className="mt-3 min-h-16 text-sm">
        {t(phase)}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor={switchId} className="flex h-11 items-center gap-2 text-sm">
          {t('move')}
          <Switch id={switchId} checked={isMoving} onCheckedChange={setIsMoving} />
        </label>
        <Button size="lg" aria-disabled={isBlocking} onClick={block} className="h-11 px-4 aria-disabled:opacity-50">
          {t('block')}
        </Button>
      </div>
    </figure>
  );
}

export { RenderPipeline };
