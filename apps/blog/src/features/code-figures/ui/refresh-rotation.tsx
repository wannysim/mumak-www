'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { Switch } from '@mumak/ui/components/switch';
import { cn } from '@mumak/ui/lib/utils';

import { replay, SENDERS, type Sender } from '../lib/refresh-rotation';

interface RefreshRotationProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function RefreshRotation({ children }: RefreshRotationProps) {
  const t = useTranslations('refreshRotation');
  const switchId = React.useId();
  const [arrivals, setArrivals] = React.useState<Sender[]>([]);
  const [takesTurns, setTakesTurns] = React.useState(false);

  // 스위치를 바꾸면 같은 순서를 다시 돌린 결과가 바로 나온다.
  const { issued, held, lastRequest, isCut } = replay(arrivals, takesTurns);

  const toStatus = (sender: Sender) => {
    if (isCut) return 'cut';
    if (sender !== 'attacker') return 'loggedIn';
    return arrivals.includes(sender) ? 'intruded' : 'stolen';
  };
  const toVerdict = () => {
    if (!lastRequest) return t('verdict.empty');
    return t(isCut ? 'verdict.reused' : 'verdict.rotated', { used: lastRequest.token, issued });
  };

  return (
    <figure data-slot="refresh-rotation" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
      <p className="min-h-10 text-sm lg:min-h-5">{t(takesTurns ? 'promptTurns' : 'prompt')}</p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {SENDERS.map(sender => {
          const order = arrivals.indexOf(sender) + 1;
          const isDone = isCut || order > 0;
          return (
            <li
              key={sender}
              className={cn(
                'relative min-w-0 rounded-md border p-1.5 text-center',
                lastRequest?.sender === sender ? 'border-primary bg-accent' : 'border-border'
              )}
            >
              {order > 0 ? (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full border border-border bg-background px-2 text-xs whitespace-nowrap">
                  {t('arrival', { order })}
                </span>
              ) : null}
              <Button
                variant={isDone ? 'ghost' : 'default'}
                aria-disabled={isDone}
                onClick={() => {
                  if (!isDone) setArrivals([...arrivals, sender]);
                }}
                className="h-11 w-full px-1 aria-disabled:pointer-events-none"
              >
                {t(sender)}
              </Button>
              <p className={cn('mt-1 font-mono text-lg', isCut && 'line-through')}>{`R${held[sender]}`}</p>
              <p className={cn('text-xs', isCut && 'font-semibold')}>{t(toStatus(sender))}</p>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 rounded-md bg-muted p-3">
        <p className="text-xs font-medium">{t('server')}</p>
        <ul aria-label={t('server')} className="mt-1.5 flex gap-2">
          {Array.from({ length: issued }, (_, i) => i + 1).map(token => {
            const isActive = token === issued && !isCut;
            return (
              <li
                key={token}
                className={cn(
                  'rounded-sm border bg-background px-2 py-1 text-xs',
                  isActive ? 'border-primary' : 'border-dashed border-muted-foreground/60 text-muted-foreground'
                )}
              >
                <span className={cn('font-mono', !isActive && 'line-through')}>{`R${token}`}</span>{' '}
                {t(isActive ? 'active' : 'retired')}
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className="mt-2 min-h-16 text-sm sm:min-h-10">
          {toVerdict()}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <Button variant="outline" size="lg" onClick={() => setArrivals([])} className="h-11 px-4">
          {t('reset')}
        </Button>
        <div className="flex items-center gap-3">
          <label htmlFor={switchId} className="flex h-11 items-center text-sm">
            {t('takeTurns')}
          </label>
          <Switch id={switchId} checked={takesTurns} onCheckedChange={setTakesTurns} />
        </div>
      </div>
    </figure>
  );
}

export { RefreshRotation };
