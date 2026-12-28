import type { Preview } from '@storybook/nextjs-vite';
import { NextIntlClientProvider } from 'next-intl';

import en from '@/messages/en.json';
import ko from '@/messages/ko.json';
import { LabThemeContext } from '@/stories/lab-theme';
import labEn from '@/stories/messages/en.json';
import labKo from '@/stories/messages/ko.json';

import '@mumak/ui/globals.css';
import './preview.css';

// 실습 문구는 제품 번들에 실리지 않도록 stories/messages에 따로 두고 여기서만 합친다.
const messages = { ko: { ...ko, ...labKo }, en: { ...en, ...labEn } };

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Component theme',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    locale: {
      toolbar: {
        title: 'Language',
        items: [
          { value: 'ko', title: '한국어' },
          { value: 'en', title: 'English' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: 'ko', theme: 'light' },
  parameters: {
    layout: 'fullscreen',
    options: { storySort: { order: ['Start', 'Foundations', 'Components', 'Learning'] } },
    nextjs: { appDirectory: true, navigation: { pathname: '/ko/blog' } },
    // 비교 실습의 의도적인 위반도 표시한다. 포커스와 필수 axe 검증은 Playwright 스펙에서 실행한다.
    a11y: { test: 'todo' },
  },
  decorators: [
    (Story, context) => {
      const locale = context.globals.locale === 'en' ? 'en' : 'ko';
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
      return (
        <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Seoul">
          <LabThemeContext value={theme}>
            <div lang={locale} className={theme === 'dark' ? 'dark' : undefined} style={{ colorScheme: theme }}>
              <Story />
            </div>
          </LabThemeContext>
        </NextIntlClientProvider>
      );
    },
  ],
};

export default preview;
