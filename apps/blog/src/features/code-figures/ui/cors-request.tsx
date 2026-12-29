'use client';

import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { Label } from '@mumak/ui/components/label';
import { Switch } from '@mumak/ui/components/switch';
import { cn } from '@mumak/ui/lib/utils';

import { API_ORIGIN, PAGE_ORIGIN, sendRequest, type CorsSettings } from '../lib/cors-request';

interface CorsRequestProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

/** 첫 화면은 "막혔지만 이미 실행된" 단순 요청이다. */
const INITIAL_SETTINGS: CorsSettings = {
  request: 'form',
  withCookies: false,
  allowOrigin: null,
  allowCredentials: false,
};

interface ChoicesProps<T> {
  label: React.ReactNode;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Choices<T extends string | null>({ label, options, value, onChange }: ChoicesProps<T>) {
  const labelId = React.useId();

  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="text-xs text-muted-foreground">
        {label}
      </p>
      <div className="mt-1.5 flex gap-1">
        {options.map(option => (
          <Button
            key={option.label}
            variant={option.value === value ? 'default' : 'outline'}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className="h-11 flex-auto px-1.5 text-xs"
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** 요청과 응답 한 번. 왼쪽 끝이 브라우저, 오른쪽 끝이 서버다. */
function RoundTrip({ method, status, isBlocked }: { method: string; status: string; isBlocked: boolean }) {
  const t = useTranslations('corsRequest');
  const Result = isBlocked ? X : Check;

  return (
    <li className="h-16 font-mono text-xs">
      <p className="flex h-8 items-center pl-2">
        {method}
        <span className="ml-2 h-px flex-1 bg-foreground" />
        <ChevronRight aria-hidden className="-mr-1 -ml-2.5 size-4" />
      </p>
      <p className="flex h-8 items-center pr-2">
        <span
          className={cn(
            'flex items-center gap-1 pl-1 font-sans font-medium',
            isBlocked && 'text-destructive-foreground'
          )}
        >
          <Result aria-hidden className="size-4" />
          {isBlocked ? t('blocked') : t('passed')}
        </span>
        <ChevronLeft aria-hidden className="-mr-2.5 size-4" />
        <span className="mr-2 h-px flex-1 bg-foreground" />
        {status}
      </p>
    </li>
  );
}

function SkippedTrip({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex h-16 items-center justify-center text-xs text-muted-foreground">
      <span className="rounded-md border border-dashed border-border px-3 py-1.5">{children}</span>
    </li>
  );
}

function Answer({ question, isYes }: { question: string; isYes: boolean }) {
  const t = useTranslations('corsRequest');
  const Icon = isYes ? Check : X;

  return (
    <div className={cn('rounded-md border p-2', isYes ? 'border-primary bg-accent' : 'border-border')}>
      <dt className="text-xs">{question}</dt>
      <dd className="mt-0.5 flex items-center gap-1 text-sm font-medium">
        <Icon aria-hidden className="size-4" />
        {isYes ? t('yes') : t('no')}
      </dd>
    </div>
  );
}

function CorsRequest({ children }: CorsRequestProps) {
  const t = useTranslations('corsRequest');
  const [settings, setSettings] = React.useState(INITIAL_SETTINGS);
  const { method, hasPreflight, error, isSent } = sendRequest(settings);
  const change = (next: Partial<CorsSettings>) => setSettings(current => ({ ...current, ...next }));

  return (
    <figure data-slot="cors-request" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? (
        <figcaption className="mb-3 text-sm text-muted-foreground [&_code]:text-foreground">{children}</figcaption>
      ) : null}

      <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        <div>
          <Choices
            label={t('request')}
            value={settings.request}
            onChange={request => change({ request })}
            options={[
              { value: 'get', label: 'GET' },
              { value: 'form', label: t('form') },
              { value: 'json', label: 'POST JSON' },
              { value: 'delete', label: 'DELETE' },
            ]}
          />
          <Label className="min-h-11 text-xs">
            <Switch checked={settings.withCookies} onCheckedChange={withCookies => change({ withCookies })} />
            {t('cookies')}
          </Label>
        </div>
        <div>
          <Choices
            label={
              <>
                {t('response')} <span className="font-mono">Access-Control-Allow-Origin</span>
              </>
            }
            value={settings.allowOrigin}
            onChange={allowOrigin => change({ allowOrigin })}
            options={[
              { value: null, label: t('none') },
              { value: '*', label: '*' },
              { value: PAGE_ORIGIN, label: PAGE_ORIGIN },
            ]}
          />
          <Label className="min-h-11 font-mono text-xs">
            <Switch
              checked={settings.allowCredentials}
              onCheckedChange={allowCredentials => change({ allowCredentials })}
            />
            Access-Control-Allow-Credentials: true
          </Label>
        </div>
      </div>

      <div className="mt-2 flex justify-between text-xs">
        <p>
          {t('browser')} <span className="font-mono text-muted-foreground">{PAGE_ORIGIN}</span>
        </p>
        <p>
          {t('server')} <span className="font-mono text-muted-foreground">{API_ORIGIN}</span>
        </p>
      </div>
      <ol className="mt-1 border-x-2 border-muted-foreground/50">
        {hasPreflight ? (
          <RoundTrip method="OPTIONS" status="204" isBlocked={!isSent} />
        ) : (
          <SkippedTrip>{t('noPreflight')}</SkippedTrip>
        )}
        {isSent ? (
          <RoundTrip method={method} status="200" isBlocked={error !== null} />
        ) : (
          <SkippedTrip>{t('notSent', { method })}</SkippedTrip>
        )}
      </ol>

      <dl className="mt-2 grid grid-cols-2 gap-2">
        <Answer question={t('read')} isYes={!error} />
        <Answer question={t('ran')} isYes={isSent} />
      </dl>
      <p aria-live="polite" className="mt-3 min-h-16 text-sm sm:min-h-10">
        {error ? `${t(`why.${error}`)} ${t(isSent ? 'why.unread' : 'why.unsent')}` : t('why.ok')}
      </p>
    </figure>
  );
}

export { CorsRequest };
