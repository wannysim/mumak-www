import {
  matchesShortcut,
  paint,
  text,
  truncate,
  widthOf,
  wrap,
  type AppOptions,
  type Frame,
  type StyleInput,
} from 'tui';

import { principles } from '@/lib/principles';
import type { Progress } from '@/lib/progress';
import {
  currentLesson,
  gradeRecall,
  nextVisit,
  recallVerdict,
  retryMissed,
  startMarks,
  startRecall,
  whenLabel,
} from '@/lib/recall';
import { drawTerminalHints, createTerminalPointer, hoverStyle, type TerminalHint } from '@/lib/terminal-hints';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalPalette, terminalTheme } from '@/lib/terminal-theme';

type RecallOptions = {
  progress: () => Progress;
  /** Resolves once the server holds this result. */
  save: (id: string, correct: boolean, at: number) => Promise<void>;
  close: (interrupted: boolean) => void;
  redraw: () => void;
};
type Line = { value: string; style: StyleInput; press?: string };

const missedStyle = { fg: terminalPalette.review, bold: true };

/**
 * Blank-page recall in the terminal: the diagram stays hidden until the learner has drawn it on
 * paper, then each part is marked recalled or missed. Every action has a key, and with the mouse
 * captured a click on a part or on a footer hint does the same thing.
 */
export function createRecallScreen(options: RecallOptions): AppOptions {
  let session = startRecall(options.progress(), Date.now());
  let checkedAt: number | undefined;
  let cue = false;
  let reason = false;
  let marks = startMarks(true);
  let pending = false;
  let error = '';
  let offset = 0;
  let limit = 0;
  const pointer = createTerminalPointer();

  function reveal(known: boolean) {
    marks = startMarks(known);
    checkedAt = Date.now();
    offset = 0;
  }
  function grade() {
    const lesson = currentLesson(session);
    const { left, correct } = recallVerdict(marks);
    if (!lesson || checkedAt === undefined || pending || left) return;
    const at = checkedAt;
    const before = options.progress();
    pending = true;
    error = '';
    void options
      .save(lesson.id, correct, at)
      .then(() => {
        session = gradeRecall(session, before, correct, at);
        checkedAt = undefined;
        cue = false;
        reason = false;
        offset = 0;
      })
      .catch((cause: unknown) => {
        error = `저장하지 못했어요. ${cause instanceof Error ? cause.message : '연결을 확인해 주세요.'}`;
      })
      .finally(() => {
        pending = false;
        options.redraw();
      });
  }
  /** One name per action, so a key and a click take the same path. */
  function act(action: string) {
    const lesson = currentLesson(session);
    if (action === 'close') options.close(false);
    else if (action === 'up' || action === 'down') {
      offset = Math.max(0, Math.min(limit, offset + (action === 'up' ? -1 : 1)));
    } else if (!lesson) {
      if (action === 'retry' && session.results.some(result => !result.correct)) session = retryMissed(session);
      else if (action === 'enter') options.close(false);
      else return false;
    } else if (checkedAt === undefined) {
      if (action === 'cue') cue = true;
      else if (action === 'enter') reveal(true);
      else if (action === 'unknown') reveal(false);
      else return false;
    } else if (action === 'enter') grade();
    else if (action === 'reason') reason = !reason;
    else if (/^[1-4]$/.test(action) && !pending) {
      const part = Number(action) - 1;
      marks = marks.map((mark, position) => (position === part ? !mark : mark));
    } else return false;
    return true;
  }

  function body(width: number): { head: string; title: string; lines: Line[]; hints: TerminalHint[]; status: string } {
    const lesson = currentLesson(session);
    const back: TerminalHint = ['Esc', '메뉴'];
    if (!session.queue.length) {
      return {
        head: '백지 회상',
        title: '오늘 볼 그림은 다 봤어요',
        lines: [
          {
            value:
              session.nextDays === undefined
                ? '모든 그림을 졸업했어요. 문제 목록에서 원리를 다시 읽을 수 있어요.'
                : `다음 그림은 ${whenLabel(session.nextDays)} 돌아와요. 간격을 두고 꺼내야 오래 남아요.`,
            style: terminalTheme.heading,
          },
        ],
        hints: [back],
        status: '',
      };
    }
    if (!lesson) {
      const failed = session.results.filter(result => !result.correct).length;
      const passed = session.results.length - failed;
      return {
        head: '백지 회상 · 마무리',
        title: failed ? `${passed}장 떠올리고, ${failed}장은 다시 만나요.` : `${passed}장 모두 떠올렸어요.`,
        lines: session.results.flatMap(result => [
          {
            value: `${result.correct ? '✓' : '✗'} ${principles.get(result.id)!.title}`,
            style: result.correct ? terminalTheme.primary : missedStyle,
          },
          { value: `  ${result.next}`, style: terminalTheme.muted },
        ]),
        hints: [...(failed ? ([['R', `놓친 ${failed}장 다시`]] as TerminalHint[]) : []), ['Enter', '메뉴로']],
        status: '',
      };
    }
    const head = `${lesson.chapter} · ${checkedAt === undefined ? '백지 회상' : '정본과 대조'}`;
    if (checkedAt === undefined) {
      return {
        head,
        title: lesson.title,
        lines: [
          { value: '종이나 머릿속에 그려요. 상태가 변하는 세 단계와 규칙 한 문장이에요.', style: terminalTheme.muted },
          { value: '', style: terminalTheme.muted },
          ...lesson.steps.flatMap((step, position) => [
            ...(position ? [{ value: '   ↓', style: terminalTheme.border }] : []),
            { value: ` ${position + 1}  ${cue ? step.label : '?'}`, style: terminalTheme.highlight },
          ]),
          { value: '', style: terminalTheme.muted },
          { value: ' ▢  규칙 한 문장', style: terminalTheme.highlight },
        ],
        hints: [
          ...(cue ? [] : ([['H', '단계 이름만 보기']] as TerminalHint[])),
          ['N', '모르겠어요'],
          ['Enter', '정본과 대조'],
          back,
        ],
        status: '',
      };
    }
    const verdict = recallVerdict(marks);
    const parts = [...lesson.steps.map(step => `${step.label}  │  ${step.state}`), `규칙  │  ${lesson.rule}`];
    return {
      head,
      title: lesson.title,
      lines: [
        { value: '번호나 클릭으로 표시해요. 한 번은 떠올림, 한 번 더는 놓침이에요.', style: terminalTheme.muted },
        { value: '', style: terminalTheme.muted },
        ...parts.flatMap((part, position) => {
          const mark = marks[position];
          const label = `${position + 1} ${mark === undefined ? '· 미표시' : mark ? '✓ 떠올림' : '✗ 놓침  '}  `;
          return wrap(part, Math.max(1, width - widthOf(label))).map((value, row) => ({
            value: (row ? ' '.repeat(widthOf(label)) : label) + value,
            style: mark === false ? missedStyle : mark ? terminalTheme.primary : terminalTheme.heading,
            press: String(position + 1),
          }));
        }),
        { value: '', style: terminalTheme.muted },
        { value: lesson.prompt, style: terminalTheme.primary },
        {
          value: reason ? lesson.answer : '먼저 결과를 예측해 보세요.',
          style: reason ? terminalTheme.heading : terminalTheme.muted,
        },
      ],
      hints: [['1-4', '떠올림·놓침'], ['R', reason ? '이유 접기' : '이유 확인'], ['Enter', verdict.action], back],
      status:
        error ||
        (pending
          ? '저장하는 중…'
          : verdict.left
            ? '모두 표시하면 다음에 만날 날을 알려 드려요.'
            : nextVisit(options.progress(), lesson.id, verdict.correct, checkedAt)),
    };
  }

  function view(frame: Frame) {
    paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
    const width = Math.max(1, frame.rect.columns - 4);
    const screen = body(width);
    const footer = drawTerminalHints(frame, screen.hints, 2, pointer);
    const total = session.queue.length;
    const count = total ? `${Math.min(session.index + 1, total)} / ${total}` : '';
    text(frame, 2, 1, truncate(screen.head, Math.max(1, width - widthOf(count) - 1)), frame.theme.muted);
    text(frame, 2 + width - widthOf(count), 1, count, frame.theme.muted);
    text(frame, 2, 2, truncate(screen.title, width), frame.theme.primary);
    // One segment per card: done, current, then still to come.
    const segment = total ? Math.max(1, Math.floor((width - (total - 1)) / total)) : 0;
    session.queue.forEach((_, position) =>
      text(
        frame,
        2 + position * (segment + 1),
        3,
        '━'.repeat(segment),
        position < session.index
          ? frame.theme.primary
          : position === session.index
            ? frame.theme.heading
            : frame.theme.border
      )
    );
    const status = screen.status ? 1 : 0;
    const page = Math.max(1, footer - 5 - status);
    const rows = screen.lines.flatMap(line =>
      line.press ? [line] : (line.value ? wrap(line.value, width) : ['']).map(value => ({ ...line, value }))
    );
    limit = Math.max(0, rows.length - page);
    offset = Math.min(offset, limit);
    rows.slice(offset, offset + page).forEach((row, index) => {
      const on = row.press && pointer.register(row.press, 2, index + 5, width);
      text(frame, 2, index + 5, row.value, on ? hoverStyle : row.style);
    });
    if (status) text(frame, 2, footer - 1, truncate(screen.status, width), error ? missedStyle : frame.theme.muted);
  }

  const keys: NonNullable<AppOptions['keys']> = key => {
    const shortcut = shortcutKey(key);
    const hit = pointer.read(key);
    if (matchesShortcut(shortcut, 'ctrl+c')) {
      options.close(true);
      return true;
    }
    if (key.name === 'mouse') {
      const { mouse } = key;
      if (!mouse) return false;
      if (mouse.action === 'scroll-up' || mouse.action === 'scroll-down') return act(mouse.action.slice(7));
      if (mouse.action === 'move') return true;
      if (!hit) return false;
      const action = {
        Esc: 'close',
        Enter: 'enter',
        H: 'cue',
        N: 'unknown',
        R: currentLesson(session) ? 'reason' : 'retry',
      }[hit];
      return act(action ?? hit);
    }
    if (key.name === 'escape') return act('close');
    if (key.name === 'enter') return key.alone && act('enter');
    if (key.name === 'up' || key.name === 'down') return act(key.name);
    if (key.name !== 'char' || key.ctrl || key.alt) return false;
    const letter = shortcut.text.toLowerCase();
    return act({ h: 'cue', n: 'unknown', r: currentLesson(session) ? 'reason' : 'retry' }[letter] ?? letter);
  };

  return { view, keys, theme: terminalTheme, mouse: true };
}
