import { Input, paint, text, wrap, matchesShortcut, type AppOptions, type Frame } from 'tui';

import { move, present, start, type Replay } from '@/lib/lab/model';
import { drawTerminalHints, type HintPlace } from '@/lib/terminal-hints';
import { drawLab } from '@/lib/terminal-lab-view';
import { terminalTheme } from '@/lib/terminal-theme';
import { createTerminalDocument, createTerminalPicker, safeTerminalText } from '@/lib/terminal-workspace-ui';

export function createTerminalLab(id: string, close: (interrupted: boolean) => void, trace?: Replay) {
  let session = start(id);
  let original: typeof session | undefined;
  let replay = trace;
  let editor: AppOptions | undefined,
    offset = 0,
    limit = 0,
    help = false;
  let places: HintPlace[] = [];
  let page = 1;
  let focus: 'm' | 'a' | undefined;
  function view(frame: Frame) {
    if (editor) return editor.view!(frame);
    ({ page, places, offset, limit } = drawLab(frame, session, replay, !!original, offset, help, focus));
    focus = undefined;
  }
  function edit(title: string, hint: string, value: string, submit: (draft: string) => typeof session) {
    let draft = value;
    let error = '';
    let actions: HintPlace[] = [];
    function save() {
      const next = submit(draft);
      if (next.error) {
        error = next.error;
        return;
      }
      session = next;
      offset = 0;
      editor = undefined;
    }
    editor = {
      view(frame) {
        const width = Math.max(1, frame.rect.columns - 4);
        paint(frame, frame.rect, terminalTheme.surface);
        text(frame, 2, 1, title, frame.theme.primary);
        actions = [];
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
        const mouse = key.mouse;
        const hit =
          mouse?.action === 'press' &&
          mouse.button === 'left' &&
          actions.find(p => mouse.y === p.y && mouse.x >= p.x && mouse.x < p.x + p.width);
        if (matchesShortcut(key, 'ctrl+c')) close(true);
        else if (key.name === 'escape' || (hit && hit.key === 'Esc')) editor = undefined;
        else if (matchesShortcut(key, 'ctrl+s') || (hit && hit.key === 'Enter')) save();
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
      else session = move(session, index - session.position);
      offset = 0;
      return true;
    }
    if (!replay && !session.position && /^[1-9]$/.test(name)) {
      const model = present(session);
      const selected = model.examples[Number(name) - 1];
      if (!selected || model.react) return false;
      session = start(session.id, selected.value);
      offset = 0;
      return true;
    }
    if (name === 'b' && !replay) {
      const model = present(session);
      editor = createTerminalPicker('예제 선택 · ' + model.title, model.examples, (value, interrupt) => {
        editor = undefined;
        if (interrupt) close(true);
        else if (value) {
          session = start(session.id, value);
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
      else if (name === 'enter' && present(session).done) session = present(session).restart();
      else session = move(session, delta);
    } else if (!replay && (name === '[' || name === ']' || name === 'o')) {
      const model = present(session);
      const target = name === '[' ? model.previous : model.nextLesson;
      if (name === 'o' || target?.id === id) {
        if (original) session = original;
        original = undefined;
      } else if (target) {
        original ??= session;
        session = start(target.id);
      }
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
              session = { ...session, explanation: value };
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
      session = control.apply();
    } else return false;
    offset = 0;
    return true;
  }
  const keys: NonNullable<AppOptions['keys']> = (key, frame) => {
    if (editor) return editor.keys!(key, frame);
    const pointer = key.mouse;
    const click =
      pointer?.action === 'press' && pointer.button === 'left'
        ? places.find(p => pointer.y === p.y && pointer.x >= p.x && pointer.x < p.x + p.width)?.key.toLowerCase()
        : undefined;
    const name = click ?? (key.name === 'char' ? key.text.toLowerCase() : key.name);
    if (matchesShortcut(key, 'ctrl+c')) close(true);
    else if (name === 'escape' || name === 'esc') {
      if (help) {
        help = false;
        offset = 0;
      } else close(false);
    } else if (name === '?') {
      help = !help;
      offset = 0;
    } else if (
      name === 'up' ||
      name === 'down' ||
      name === 'pageup' ||
      name === 'pagedown' ||
      pointer?.action === 'scroll-up' ||
      pointer?.action === 'scroll-down'
    ) {
      const delta =
        name === 'pageup'
          ? -page
          : name === 'pagedown'
            ? page
            : name === 'up' || pointer?.action === 'scroll-up'
              ? -1
              : 1;
      offset = Math.max(0, Math.min(limit, offset + delta));
    } else if (!help) return act(name);
    return true;
  };
  return { view, keys, theme: terminalTheme, mouse: true };
}
