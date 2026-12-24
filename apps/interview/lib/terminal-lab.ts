import { Input, paint, text, wrap, matchesShortcut, type AppOptions, type Frame } from 'tui';

import { move, present, start, resumeLab, type Replay } from '@/lib/lab/model';
import { drawTerminalHints, createTerminalPointer } from '@/lib/terminal-hints';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { drawLab } from '@/lib/terminal-lab-view';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalTheme } from '@/lib/terminal-theme';
import { createTerminalDocument, createTerminalPicker, safeTerminalText } from '@/lib/terminal-workspace-ui';

export function createTerminalLab(
  id: string,
  close: (interrupted: boolean) => void,
  history?: LabHistory,
  trace?: Replay
) {
  const restore = (key: string) => resumeLab(key, history?.labs[key]);
  let session = restore(id);
  let loaded = history?.labs[id];
  function commit(next: typeof session, toggle = false) {
    history?.write(session, next, toggle);
    session = next;
    loaded = history?.labs[session.id];
  }
  let original: typeof session | undefined;
  let replay = trace;
  let editor: AppOptions | undefined,
    offset = 0,
    limit = 0,
    help = false;
  const targets = createTerminalPointer();
  let page = 1;
  let focus: 'm' | 'a' | undefined;
  function view(frame: Frame) {
    if (editor) return editor.view!(frame);
    const record = history?.labs[session.id];
    if (!replay && loaded?.at !== record?.at) {
      session = restore(session.id);
      loaded = record;
    }
    ({ page, offset, limit } = drawLab(frame, targets, session, replay, !!original, offset, help, focus, history));
    focus = undefined;
  }
  function edit(title: string, hint: string, value: string, submit: (draft: string) => typeof session) {
    let draft = value;
    let error = '';
    const actions = createTerminalPointer();
    function save() {
      const next = submit(draft);
      if (next.error) {
        error = next.error;
        return;
      }
      commit(next);
      offset = 0;
      editor = undefined;
    }
    editor = {
      view(frame) {
        const width = Math.max(1, frame.rect.columns - 4);
        paint(frame, frame.rect, terminalTheme.surface);
        text(frame, 2, 1, title, frame.theme.primary);
        const footer = drawTerminalHints(
          frame,
          [
            ['Enter', '적용'],
            ['Esc', '취소'],
          ],
          2,
          actions
        );
        const lines = wrap(safeTerminalText(hint), width).slice(0, Math.max(1, footer - 9));
        lines.forEach((line, index) => text(frame, 2, 3 + index, line, frame.theme.heading));
        const y = lines.length + 4;
        Input.Root(
          frame,
          {
            id: 'lab-edit',
            autoFocus: true,
            value: draft,
            maxLength: 80,
            onValueChange(value) {
              draft = value;
              error = '';
            },
            onSubmit: save,
          },
          root => Input.Field(root, { x: 2, y, columns: width, rows: 1 })
        );
        wrap(safeTerminalText(error), width)
          .slice(0, Math.max(0, footer - y - 2))
          .forEach((line, i) => text(frame, 2, y + 2 + i, line, frame.theme.destructive));
      },
      keys(key) {
        const shortcut = shortcutKey(key);
        const hit = actions.read(key);
        if (key.mouse?.action === 'move') return true;
        if (matchesShortcut(shortcut, 'ctrl+c')) close(true);
        else if (key.name === 'escape' || hit === 'Esc') editor = undefined;
        else if (matchesShortcut(shortcut, 'ctrl+s') || hit === 'Enter') save();
        else return false;
        return true;
      },
    };
  }
  function menu() {
    const model = present(session);
    const items = [
      ...(!model.done
        ? [{ value: 'g', label: '결과 예측' }]
        : [
            { value: 'm', label: model.explanationLabel },
            { value: 'a', label: model.revealLabel },
          ]),
      ...(history?.labs[session.id]?.last
        ? [{ value: 'u', label: history.labs[session.id]?.mark?.on ? '이해했어요 표시 해제' : '이해했어요' }]
        : []),
      ...(model.react
        ? [
            { value: 'count', label: '현재 count 수정 · ' + model.react.count },
            { value: 'delta', label: '증가량 수정 · ' + model.react.amount },
          ]
        : []),
      { value: 'b', label: '예제 선택 · ' + model.examples.length + '개' },
      ...model.controls.map(c => ({ value: c.key, label: c.key.toUpperCase() + '  ' + c.label })),
      { value: 'i', label: '입력 직접 수정' },
      ...(original ? [{ value: 'o', label: '원래 실험으로' }] : []),
      ...(model.previous ? [{ value: '[', label: '이전 원리 · ' + model.previous.title }] : []),
      ...(model.nextLesson ? [{ value: ']', label: '다음 원리 · ' + model.nextLesson.title }] : []),
    ];
    editor = createTerminalPicker('실험 조작 · ' + model.title, items, (value, interrupt) => {
      editor = undefined;
      if (interrupt) close(true);
      else if (value) act(value);
    });
  }
  function act(name: string): boolean {
    if (/^step[0-9]+$/.test(name)) {
      const index = Number(name.slice(4));
      if (replay) replay = move(replay, index - replay.position);
      else commit(move(session, index - session.position));
      offset = 0;
      return true;
    }
    if (!replay && !session.position && /^[1-9]$/.test(name)) {
      const model = present(session);
      const selected = model.examples[Number(name) - 1];
      if (!selected || model.react) return false;
      if (selected.value !== session.input) commit(start(session.id, selected.value));
      offset = 0;
      return true;
    }
    if (name === 'b' && !replay) {
      const model = present(session);
      editor = createTerminalPicker('예제 선택 · ' + model.title, model.examples, (value, interrupt) => {
        editor = undefined;
        if (interrupt) close(true);
        else if (value) {
          commit(start(session.id, value));
          offset = 0;
        }
      });
      return true;
    }
    if (name === 'tab' && !replay) {
      menu();
      return true;
    }
    if ((name === 'count' || name === 'delta') && !replay && present(session).react) {
      const react = present(session).react!;
      const count = name === 'count';
      edit(
        count ? '현재 count' : '다음 호출 증가량',
        count ? '초기 상태를 정해요.' : '1~99 사이로 정해요. 이후 C, P로 추가하는 호출에 적용해요.',
        String(count ? react.count : react.amount),
        value => {
          const n = value.trim();
          if (!/^-?\d+$/.test(n)) return { ...session, error: '정수 하나를 입력하세요.' };
          const next = start(session.id, [count ? n : react.count, count ? react.amount : n, ...react.calls].join(' '));
          return count ? next : { ...next, initial: session.initial };
        }
      );
      return true;
    } else if (['left', '←', 'right', 'enter'].includes(name)) {
      if (!replay && session.error && name === 'enter') return act('i');
      const current = replay ?? session;
      const delta =
        name === 'left' || name === '←'
          ? -1
          : name === 'enter' && current.position === current.steps.length
            ? -current.position
            : 1;
      if (replay) replay = move(replay, Math.max(1 - replay.position, delta));
      else if (name === 'enter' && present(session).done) commit(present(session).restart());
      else if (delta > 0 ? current.position < current.steps.length : current.position > 0) commit(move(session, delta));
    } else if (!replay && name === 'u' && history?.labs[session.id]?.last) {
      commit(session, true);
      return true;
    } else if (!replay && (name === '[' || name === ']' || name === 'o')) {
      const model = present(session);
      const target = name === '[' ? model.previous : model.nextLesson;
      if (name === 'o' || target?.id === id) {
        if (original) session = history ? restore(id) : original;
        original = undefined;
      } else if (target) {
        original ??= session;
        session = restore(target.id);
      }
      loaded = history?.labs[session.id];
    } else if (!replay && present(session).done && (name === 'm' || name === 'a')) {
      const model = present(session);
      if (name === 'a') {
        session = { ...session, revealed: !session.revealed };
        focus = 'a';
      } else
        editor = createTerminalDocument(
          model.explanationLabel,
          model.reflect!,
          { value: session.explanation ?? '', maxLength: 1000 },
          (value, interrupted) => {
            editor = undefined;
            if (interrupted) close(true);
            else if (value !== null) {
              commit({ ...session, explanation: value });
              focus = 'm';
            }
          }
        );
      return true;
    } else if (!replay && (name === 'i' || name === 'g')) {
      const input = name === 'i',
        model = present(session);
      edit(
        input ? '실험 조건' : '결과 예측',
        input ? model.label : model.question,
        input ? session.input : session.prediction,
        value => (input ? start(session.id, value) : { ...model.restart(), prediction: value })
      );
      return true;
    } else if (!replay) {
      const control = present(session).controls.find(c => c.key === name);
      if (!control) return false;
      commit(control.apply());
    } else return false;
    offset = 0;
    return true;
  }
  const keys: NonNullable<AppOptions['keys']> = (key, frame) => {
    if (editor) return editor.keys!(key, frame);
    const shortcut = shortcutKey(key);
    const pointer = key.mouse;
    const click = targets.read(key)?.toLowerCase();
    if (pointer?.action === 'move') return true;
    const name =
      (click === 'pgup' ? 'pageup' : click === 'pgdn' ? 'pagedown' : click) ??
      (key.name === 'char' ? shortcut.text.toLowerCase() : key.name);
    const up = name === '↑' || name === 'up';
    const down = name === '↓' || name === 'down';
    if (!help && !replay && (up || down)) {
      const model = present(session);
      if (model.canCompare) {
        const current = model.examples.findIndex(example => example.value === session.input);
        const last = model.examples.length - 1;
        const index = current < 0 ? (up ? last : 0) : Math.max(0, Math.min(last, current + (up ? -1 : 1)));
        return act(String(index + 1));
      }
    }
    if (matchesShortcut(shortcut, 'ctrl+c')) close(true);
    else if (key.name === 'char' && (key.ctrl || key.alt)) return false;
    else if (name === 'escape' || name === 'esc') {
      if (help) {
        help = false;
        offset = 0;
      } else close(false);
    } else if (name === '?') {
      help = !help;
      offset = 0;
    } else if (
      up ||
      down ||
      name === 'pageup' ||
      name === 'pagedown' ||
      pointer?.action === 'scroll-up' ||
      pointer?.action === 'scroll-down'
    ) {
      const delta =
        name === 'pageup' ? -page : name === 'pagedown' ? page : up || pointer?.action === 'scroll-up' ? -1 : 1;
      offset = Math.max(0, Math.min(limit, offset + delta));
    } else if (!help || click) {
      help = false;
      return act(name);
    }
    return true;
  };
  return { view, keys, theme: terminalTheme, mouse: true };
}
