import { matchesShortcut, paint, text, wrap, type AppOptions, type Frame } from 'tui';

import { move, present, start, type Replay } from '@/lib/lab/model';
import { drawTerminalHints, type HintPlace, type TerminalHint } from '@/lib/terminal-hints';
import { terminalPalette, terminalTheme } from '@/lib/terminal-theme';
import { createTerminalDocument, safeTerminalText } from '@/lib/terminal-workspace-ui';

export function createTerminalLab(id: string, close: (interrupted: boolean) => void, trace?: Replay) {
  let session = start(id);
  let original: typeof session | undefined;
  let replay = trace;
  let editor: AppOptions | undefined,
    offset = 0,
    limit = 0,
    help = false;
  let places: HintPlace[] = [];
  let buttons = new Map<number, string>();
  function view(frame: Frame) {
    if (editor) return editor.view!(frame);
    const model = present(session),
      { position, steps } = replay ?? session;
    const step = steps[position - 1],
      previous = steps[position - 2];
    const width = Math.max(1, frame.rect.columns - 2);
    paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
    const hints: TerminalHint[] = [
      ['←', '이전'],
      ['Enter', position === steps.length ? '다시' : replay ? '다음' : model.next],
      ['↑/↓', '스크롤'],
    ];
    if (!replay) hints.push(['I', '조건'], ['G', '예측'], ['V', '변경'], ['R', '초기화']);
    hints.push(['?', '도움말'], ['Esc', '뒤로']);
    places = [];
    buttons = new Map();
    const footer = drawTerminalHints(frame, hints, 1, places);
    const rows: { value: string; key?: string; accent: boolean }[] = [];
    function add(value: string, accent = false, key?: string) {
      for (const line of safeTerminalText(value).split('\n'))
        for (const part of line ? wrap(line, width) : ['']) rows.push({ value: part, accent, key });
    }
    add((replay ? '실행 기록' : model.title) + ' · ' + position + '/' + steps.length, true);
    if (help)
      add(
        'Enter 또는 → 다음 · ← 이전 · ↑/↓ 스크롤 · ? 도움말 닫기' +
          (replay
            ? ''
            : '\nI 조건 편집 · G 예측 (선택) · Ctrl+S 적용 · 변경 시 처음부터 다시 실험\n[ / ] 관련 원리 · O 원래 실험 · 완료 후 M 면접 답변 · A 예시')
      );
    if (!replay && !step) {
      add(model.label + ' · ' + session.input);
      if (session.error) add(session.error, true);
      add(model.prompt);
      if (session.prediction) add('예측 ' + session.prediction);
    }
    if (step) {
      add(step.action, true);
      add((previous?.state === step.state ? '유지 · ' : '') + step.state);
      add(step.why, true);
      if (previous && previous.state !== step.state) add('이전 · ' + previous.state);
    }
    if (!replay) {
      if (model.feedback) add(model.feedback, true);
      if (model.rule) add(model.rule);
      if (model.reflect) add(model.reflect);
      if (model.done) {
        add('M ' + model.explanationLabel, true, 'm');
        if (session.explanation) add(session.explanation);
        add('A ' + model.revealLabel, true, 'a');
        if (model.example) add(model.example);
      }
      if (model.code) model.code.split('\n').forEach((line, i) => add(line, step?.line === i + 1));
      if (model.previous) add('[ 이전 원리 · ' + model.previous.title, true, '[');
      if (model.nextLesson) add('] 다음 원리 · ' + model.nextLesson.title, true, ']');
      if (original) add('O 원래 실험으로', true, 'o');
      for (const control of model.controls) add(control.key.toUpperCase() + ' ' + control.label, true, control.key);
    }
    const page = Math.max(1, footer - 1);
    limit = Math.max(0, rows.length - page);
    offset = Math.min(limit, offset);
    rows.slice(offset, offset + page).forEach(({ value, key, accent }, i) => {
      if (key) buttons.set(i + 1, key);
      text(frame, 1, i + 1, value, accent ? frame.theme.primary : frame.theme.heading);
    });
  }
  const keys: NonNullable<AppOptions['keys']> = (key, frame) => {
    if (editor) return editor.keys!(key, frame);
    const pointer = key.mouse;
    const click =
      pointer?.action === 'press' && pointer.button === 'left'
        ? (places.find(p => pointer.y === p.y && pointer.x >= p.x && pointer.x < p.x + p.width)?.key.toLowerCase() ??
          buttons.get(pointer.y))
        : undefined;
    const name = click ?? (key.name === 'char' ? key.text.toLowerCase() : key.name);
    if (matchesShortcut(key, 'ctrl+c')) close(true);
    else if (name === 'escape' || name === 'esc') close(false);
    else if (name === 'up' || name === 'down' || pointer?.action === 'scroll-up' || pointer?.action === 'scroll-down') {
      offset = Math.min(limit, Math.max(0, offset + (name === 'up' || pointer?.action === 'scroll-up' ? -1 : 1)));
      return true;
    } else if (name === '?') help = !help;
    else if (['left', '←', 'right', 'enter'].includes(name)) {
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
      if (name === 'a') session = { ...session, revealed: !session.revealed };
      else
        editor = createTerminalDocument(
          model.explanationLabel,
          model.reflect!,
          { value: session.explanation ?? '', maxLength: 1000 },
          (value, interrupted) => {
            editor = undefined;
            if (interrupted) close(true);
            else if (value !== null) session = { ...session, explanation: value };
          }
        );
    } else if (!replay && (name === 'i' || name === 'g')) {
      const input = name === 'i',
        model = present(session);
      editor = createTerminalDocument(
        input ? '실험 조건' : '결과 예측',
        input ? model.label : model.prompt,
        { value: input ? session.input : session.prediction, maxLength: 80 },
        (value, interrupted) => {
          editor = undefined;
          if (interrupted) close(true);
          else if (value !== null)
            session = input ? start(session.id, value) : { ...model.restart(), prediction: value };
        }
      );
    } else if (!replay) {
      const control = present(session).controls.find(c => c.key === name);
      if (!control) return false;
      session = control.apply();
    } else return false;
    offset = 0;
    return true;
  };
  return { view, keys, theme: terminalTheme, mouse: true };
}
