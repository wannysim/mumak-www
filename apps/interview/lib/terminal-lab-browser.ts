import { Input, matchesShortcut, paint, text, truncate, widthOf, wrap, type AppOptions } from 'tui';

import { questions, codeProblems } from '@/lib/curriculum';
import { labDetail, labStatus, labSummary } from '@/lib/lab/history';
import { present, start } from '@/lib/lab/model';
import { principles } from '@/lib/principles';
import { drawTerminalHints, createTerminalPointer } from '@/lib/terminal-hints';
import { createTerminalLab } from '@/lib/terminal-lab';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { eventLines } from '@/lib/terminal-lab-view';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalPalette as colors, terminalTheme } from '@/lib/terminal-theme';

const exercises = [...questions, ...codeProblems].map(item => {
  const topic = 'topic' in item ? item.topic : item.category;
  const lesson = principles.get(item.id)!;
  return {
    id: item.id,
    title: item.title,
    topic,
    search: [item.id, item.title, topic, lesson.title, lesson.chapter].join(' ').toLowerCase(),
  };
});

export function createLabBrowser(close: () => void, history?: LabHistory): AppOptions {
  let active: ReturnType<typeof createTerminalLab> | undefined;
  let query = '',
    selected = 0,
    offset = 0,
    page = 1;
  let visible = exercises;
  const pointer = createTerminalPointer();
  let listWidth = 0;
  const top = 4;
  function search(value: string) {
    query = value;
    const needle = value.trim().toLowerCase();
    visible = exercises.filter(item => item.search.includes(needle));
    selected = offset = 0;
  }
  function open() {
    const item = visible[selected];
    if (item)
      active = createTerminalLab(
        item.id,
        interrupted => {
          active = undefined;
          if (interrupted) close();
        },
        history
      );
  }
  return {
    theme: terminalTheme,
    mouse: true,
    view(frame) {
      if (active) return active.view(frame);
      const { columns, rows } = frame.rect;
      const wide = columns >= 72 && rows >= 17;
      const width = Math.max(1, columns - 2);
      listWidth = wide ? Math.floor(width * 0.51) : width;
      paint(frame, frame.rect, { bg: colors.background, fg: colors.text });
      const count = visible.length + ' / ' + exercises.length;
      text(
        frame,
        1,
        0,
        truncate('직접 실험  ·  문제 찾기', Math.max(1, width - widthOf(count) - 1)),
        frame.theme.heading
      );
      text(frame, columns - 1 - widthOf(count), 0, count, frame.theme.primary);
      if (history) {
        const summary = labSummary(history.labs, exercises.length);
        text(frame, 1, 1, truncate(summary.text + (wide ? '   ·   ' + history.status : ''), width), frame.theme.muted);
        if (!wide) text(frame, 1, 3, truncate(history.status, width), frame.theme.muted);
      }
      paint(frame, { x: 1, y: 2, columns: listWidth, rows: 1 }, terminalTheme.surface);
      text(frame, 2, 2, '›', frame.theme.primary);
      Input.Root(
        frame,
        {
          id: 'lab-filter',
          autoFocus: true,
          value: query,
          maxLength: 60,
          placeholder: '문제, 개념, 주제 검색',
          onValueChange: search,
          onSubmit: open,
        },
        root => Input.Field(root, { x: 4, y: 2, columns: Math.max(1, listWidth - 4), rows: 1 })
      );
      const footer = drawTerminalHints(
        frame,
        [
          ['↑/↓', '선택'],
          ['Enter', '실험 열기'],
          ['Esc', query ? '검색 지우기' : '종료'],
        ],
        1,
        pointer
      );
      page = Math.max(1, footer - top);
      offset = Math.max(0, Math.min(offset, visible.length - page, selected));
      if (selected >= offset + page) offset = selected - page + 1;
      if (!visible.length) {
        text(frame, 1, top, truncate('검색 결과가 없어요.', width), frame.theme.muted);
        return;
      }
      visible.slice(offset, offset + page).forEach(({ title, topic, id }, i) => {
        const on = i + offset === selected;
        const y = top + i;
        const bg = on ? colors.panel : colors.background;
        if (on) paint(frame, { x: 1, y, columns: listWidth, rows: 1 }, terminalTheme.surface);
        const tag = history ? labStatus(history.labs[id]) : listWidth >= 46 ? truncate(topic, 16) : '';
        text(frame, 1, y, on ? '▸' : ' ', { fg: colors.route, bg, bold: true });
        text(frame, 3, y, truncate(title, listWidth - widthOf(tag) - 4), {
          fg: on ? colors.route : colors.text,
          bg,
          bold: on,
        });
        if (tag) text(frame, listWidth - widthOf(tag), y, tag, { fg: colors.muted, bg });
      });
      if (!wide) return;
      const item = visible[selected]!;
      const model = present(start(item.id));
      const x = listWidth + 4,
        w = columns - x - 2;
      paint(frame, { x: x - 1, y: 2, columns: w + 2, rows: Math.max(1, footer - 2) }, terminalTheme.surface);
      let y = 3;
      function line(value: string, fg: (typeof colors)[keyof typeof colors] = colors.text, bold = false) {
        for (const part of wrap(value, w)) {
          if (y >= footer) break;
          text(frame, x, y++, part, { fg, bg: colors.panel, bold });
        }
      }
      line(item.topic + '   /   ' + model.title, colors.route, true);
      y++;
      line(item.title, colors.text, true);
      if (history) line(labDetail(history.labs[item.id]), colors.review);
      line(model.question, colors.text);
      y++;
      line(model.examples.length + '가지 예제   ·   직접 입력 가능', colors.review);
      if (model.react) {
        for (const call of model.react.code) line(call);
      } else if (model.events) {
        const events = model.events.map(event => eventLines(event, w));
        for (const [index, parts] of events.entries()) {
          const more = index < events.length - 1;
          if (y + parts.length + (more ? 1 : 0) > footer) {
            line('… Enter로 전체 코드 보기', colors.route);
            break;
          }
          for (const part of parts) line(part, part.startsWith('//') ? colors.muted : colors.text);
        }
      } else {
        line(model.label, colors.muted);
        for (const example of model.examples.slice(0, 3)) line('› ' + example.label);
      }
    },
    keys(key, frame) {
      if (active) return active.keys(key, frame);
      const mouse = key.mouse;
      const hit = pointer.read(key);
      const click = mouse?.action === 'press' && mouse.button === 'left';
      if (matchesShortcut(shortcutKey(key), 'ctrl+c')) close();
      else if (key.name === 'escape' || hit === 'Esc') {
        if (query) search('');
        else close();
      } else if (key.name === 'enter' || hit === 'Enter') open();
      else if (!hit && mouse && (click || mouse.action === 'move')) {
        const index = offset + mouse.y - top;
        if (mouse.x >= 1 && mouse.x <= listWidth && mouse.y >= top && mouse.y < top + page && visible[index]) {
          selected = index;
          if (click) open();
        } else if (click) return false;
      } else {
        const delta =
          key.name === 'up' || hit === '↑' || mouse?.action === 'scroll-up'
            ? -1
            : key.name === 'down' || hit === '↓' || mouse?.action === 'scroll-down'
              ? 1
              : key.name === 'pageup'
                ? -page
                : key.name === 'pagedown'
                  ? page
                  : 0;
        if (!delta) return false;
        selected = Math.max(0, Math.min(visible.length - 1, selected + delta));
      }
      return true;
    },
  };
}
