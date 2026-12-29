'use client';

import { XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { cn } from '@mumak/ui/lib/utils';

import { PROBLEMS, receiveFiles, RESEND_DELAY, SLOW_DELAY, VERSIONS, type Problem } from '../lib/http-versions';

/** 가장 늦게 끝나는 경우까지 담는 칸 수. 모든 상태가 같은 눈금을 써야 늦어진 만큼 밀려 보인다. */
const TICKS = Math.max(
  ...VERSIONS.flatMap(version => PROBLEMS.flatMap(problem => receiveFiles(version, problem).map(file => file.doneAt)))
);
const RECEIVED = 'rounded-xs border border-primary bg-primary';
const HELD = 'rounded-xs border border-primary bg-background';
const SLIDE = 'transition-transform duration-300 ease-out motion-reduce:transition-none';

interface HttpVersionsProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

/** 한 칸 폭의 자리. translateX의 100%가 한 칸이다. */
function Slot({ at, className, children }: { at: number; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn('absolute inset-y-0 left-0 flex items-center px-px', className)}
      style={{ width: `${100 / TICKS}%`, transform: `translateX(${at * 100}%)` }}
    >
      {children}
    </span>
  );
}

function HttpVersions({ children }: HttpVersionsProps) {
  const t = useTranslations('httpVersions');
  const [problem, setProblem] = React.useState<Problem>('none');

  return (
    <figure data-slot="http-versions" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption> : null}
      <div role="group" aria-label={t('problem')} className="flex flex-wrap gap-2">
        {PROBLEMS.map(name => (
          <Button
            key={name}
            variant={name === problem ? 'default' : 'outline'}
            aria-pressed={name === problem}
            onClick={() => setProblem(name)}
            className="h-11 flex-1 px-2 sm:flex-none sm:px-4"
          >
            {t(name)}
          </Button>
        ))}
      </div>

      <div className="mt-3 space-y-2">
        {VERSIONS.map(version => {
          const usual = receiveFiles(version, 'none');
          return (
            <div key={version} className="rounded-md border border-border p-2">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">HTTP/{version}</span>
                {version === '1.1' ? ` · ${t('oneOfMany')}` : null}
              </p>
              <ul aria-label={`HTTP/${version}`} className="mt-1 space-y-1">
                {receiveFiles(version, problem).map(({ file, packets, doneAt }, i) => {
                  const delay = doneAt - usual[i]!.doneAt;
                  return (
                    <li key={file} className="flex items-center gap-2 text-xs">
                      <span className="w-9 shrink-0">{file === 'image' ? t('image') : file.toUpperCase()}</span>
                      <span aria-hidden className="relative h-4 flex-1">
                        <span
                          className="absolute inset-y-0 left-0 box-content flex items-center border-r-2 border-foreground transition-[width] duration-300 ease-out motion-reduce:transition-none"
                          style={{ width: `${(doneAt / TICKS) * 100}%` }}
                        >
                          <span className="w-full border-t border-muted-foreground" />
                        </span>
                        {packets.map(({ arrivesAt, lostAt, isHeld }, j) => (
                          <React.Fragment key={j}>
                            <Slot at={arrivesAt} className={SLIDE}>
                              <span className={cn('h-3 w-full', isHeld ? HELD : RECEIVED)} />
                            </Slot>
                            {lostAt === undefined ? null : (
                              <Slot at={lostAt}>
                                <XIcon
                                  strokeWidth={3}
                                  className="mx-auto h-full w-full max-w-4 bg-background text-destructive-foreground"
                                />
                              </Slot>
                            )}
                          </React.Fragment>
                        ))}
                      </span>
                      <span
                        className={cn('w-16 shrink-0 text-right', delay > 0 ? 'font-medium' : 'text-muted-foreground')}
                      >
                        {problem === 'none' ? null : delay > 0 ? t('late', { count: delay }) : t('onTime')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1">
          <span aria-hidden className={cn('size-3', RECEIVED)} />
          {t('received')}
        </li>
        <li className="flex items-center gap-1">
          <span aria-hidden className="w-3 border-t border-muted-foreground" />
          {t('waiting')}
        </li>
        <li className="flex items-center gap-1">
          <span aria-hidden className="h-3 border-r-2 border-foreground" />
          {t('done')}
        </li>
        {problem === 'loss' ? (
          <>
            <li className="flex items-center gap-1">
              <span aria-hidden className={cn('size-3', HELD)} />
              {t('held')}
            </li>
            <li className="flex items-center gap-1">
              <XIcon aria-hidden strokeWidth={3} className="size-3 text-destructive-foreground" />
              {t('lost')}
            </li>
          </>
        ) : null}
      </ul>

      <p aria-live="polite" className="mt-3 min-h-16 text-sm break-keep sm:min-h-10">
        {t(`why.${problem}`)}
      </p>
      <p className="mt-2 text-xs break-keep text-muted-foreground">
        {t('model', { slow: SLOW_DELAY, resend: RESEND_DELAY })}
      </p>
    </figure>
  );
}

export { HttpVersions };
