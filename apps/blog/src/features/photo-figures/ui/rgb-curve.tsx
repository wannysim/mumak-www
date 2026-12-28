'use client';

import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';

import {
  CHANNELS,
  findRgbPreset,
  getGrayGradient,
  moveChannels,
  RGB_PRESETS,
  type Channel,
  type ChannelCurves,
  type RgbPresetName,
} from '../lib/rgb';
import { CurvePlot } from './curve-plot';
import { PresetButtons } from './preset-buttons';
import { SplitScene } from './split-scene';

interface RgbCurveProps {
  preset?: RgbPresetName;
  /** 그림 설명. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

const PRESET_NAMES = Object.keys(RGB_PRESETS) as RgbPresetName[];
// 채널의 실제 색이라 테마 토큰을 쓰지 않는다. 점선 간격을 달리해 겹쳐도, 색을 구분하기 어려워도 갈린다.
const CHANNEL_LINES: Record<Channel, { color: string; dash?: string }> = {
  red: { color: '#e5322d' },
  green: { color: '#1f9d3a', dash: '14 14' },
  blue: { color: '#2f6bff', dash: '5 9' },
};

function RgbCurve({ preset = 'linear', children }: RgbCurveProps) {
  const t = useTranslations('toneCurve');
  const [curves, setCurves] = React.useState<ChannelCurves>(RGB_PRESETS[preset].curves);
  const [selected, setSelected] = React.useState<Channel[]>(RGB_PRESETS[preset].selected);

  function selectPreset(name: RgbPresetName) {
    setCurves(RGB_PRESETS[name].curves);
    setSelected(RGB_PRESETS[name].selected);
  }

  function toggleChannel(channel: Channel) {
    setSelected(current => {
      const next = CHANNELS.filter(name => (name === channel ? !current.includes(name) : current.includes(name)));
      // 고른 채널이 없으면 움직일 점도 없다.
      return next.length > 0 ? next : current;
    });
  }

  return (
    <figure data-slot="rgb-curve" className="not-prose my-6 rounded-lg border border-border p-4">
      <PresetButtons names={PRESET_NAMES} active={findRgbPreset(curves)} onSelect={selectPreset} />
      <div className="grid items-center gap-4 sm:grid-cols-2">
        <SplitScene {...curves} />
        <div className="text-xs text-muted-foreground">
          <div role="group" aria-label={t('channels')} className="mb-4 flex flex-wrap gap-2">
            {CHANNELS.map(channel => (
              <Button
                key={channel}
                size="sm"
                variant={selected.includes(channel) ? 'secondary' : 'ghost'}
                aria-pressed={selected.includes(channel)}
                onClick={() => toggleChannel(channel)}
                className="text-foreground"
              >
                <svg viewBox="0 0 24 4" aria-hidden="true" className="h-1 w-6">
                  <path
                    d="M0 2h24"
                    stroke={CHANNEL_LINES[channel].color}
                    strokeWidth="4"
                    strokeDasharray={CHANNEL_LINES[channel].dash && (channel === 'green' ? '10 4' : '4 3')}
                  />
                </svg>
                {t(`channel.${channel}`)}
              </Button>
            ))}
          </div>
          <div className="mr-2 ml-6">
            <CurvePlot
              lines={CHANNELS.map(channel => ({ key: channel, curve: curves[channel], ...CHANNEL_LINES[channel] }))}
              active={curves[selected[0]!]}
              movableEnds
              onMove={(index, target) => setCurves(current => moveChannels(current, selected, index, target))}
            />
            <div className="mt-1 h-4 border border-border" style={{ background: getGrayGradient(curves) }} />
            <p className="mt-1 text-center">{t('grayResult')}</p>
            <p className="mt-2 text-center">{t('dragChannels')}</p>
          </div>
        </div>
      </div>
      {children && <figcaption className="mt-4 text-sm text-muted-foreground [&>p]:my-0">{children}</figcaption>}
    </figure>
  );
}

export { RgbCurve };
