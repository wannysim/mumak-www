import { stripVTControlCharacters } from 'node:util';
import {
  matchesShortcut,
  paint,
  Textarea,
  text,
  truncate,
  widthOf,
  wrap,
  type AppOptions,
  type Key,
  type StyleInput,
} from 'tui';

import type { Question } from '@/lib/curriculum';
import { answerLimit, type AnswerCard } from '@/lib/interview-stops';
import { remainingSeconds, type Session } from '@/lib/progress';
import { drawTerminalHints, createTerminalPointer, type TerminalHint } from '@/lib/terminal-hints';
import { createTerminalLab } from '@/lib/terminal-lab';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { createPrincipleGuide } from '@/lib/terminal-principles';
import { TerminalSessionExpired } from '@/lib/terminal-progress';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalPalette as palette, terminalTheme } from '@/lib/terminal-theme';

const ink = { fg: palette.text, bg: palette.background } satisfies StyleInput;
const muted = { ...ink, fg: palette.muted };
const rule = { ...ink, fg: palette.divider };
const route = { ...ink, fg: palette.route, bold: true };
const review = { ...ink, fg: palette.review, bold: true };
const panel = { ...ink, bg: palette.panel };

type Line = { text: string; style: StyleInput; option?: number };
/** The key a click on a footer hint stands for. */
const hintKeys: Record<string, Partial<Key>> = {
  Enter: { name: 'enter' },
  '↑': { name: 'up' },
  '↓': { name: 'down' },
  PgUp: { name: 'pageup' },
  PgDn: { name: 'pagedown' },
  Esc: { name: 'escape' },
  Tab: { name: 'tab' },
  L: { name: 'char', text: 'l', base: 'l' },
  P: { name: 'char', text: 'p', base: 'p' },
  R: { name: 'char', text: 'r', base: 'r' },
  '?': { name: 'char', text: '?', base: '?' },
  'Ctrl+G': { name: 'char', text: 'g', base: 'g', ctrl: true },
};
type AnswerTopic = { title: string; prompt: string; code?: string; followup: string; id: string };
type Result = { headline: string; body: Line[]; message: string; save: () => Promise<number> };

function line(text: string, style: StyleInput = ink): Line {
  return { text, style };
}

function codeLines(code?: string): Line[] {
  return code ? [line(''), ...code.split('\n').map(value => line('  ' + value, panel))] : [];
}

function displayText(value: string) {
  return stripVTControlCharacters(value)
    .replace(/\p{Cc}/gu, character => (character === '\n' ? '\n' : ' '))
    .trim();
}

type PracticeOptions = {
  history?: LabHistory;
  nextPractice: () => { quiz: Question; topic: AnswerTopic };
  initialCount: number;
  startWithAnswer: boolean;
  saveQuiz: (quiz: Question, choice: number | null, at: number) => Promise<number>;
  askFollowup: (topicId: string, answer: string) => Promise<string | null>;
  saveCard: (card: AnswerCard) => Promise<number>;
  redraw: () => void;
  finish: (receipt?: string, interrupted?: boolean) => void;
  backOnEscape?: boolean;
  openMenu?: (receipt?: string) => void;
  session?: () => Session | null;
  savePosition?: (quiz: Question) => Promise<void>;
  cardsAvailable?: boolean;
};

export function createPracticeScreen(options: PracticeOptions): AppOptions {
  let { quiz, topic } = options.nextPractice();
  let mode = options.startWithAnswer ? 'answer' : 'quiz';
  let answerFromQuiz = false;
  // No choice starts selected: Enter on a fresh question must not grade an answer nobody picked.
  let selected: number | null = null;
  let answer = '';
  let draft = '';
  let followup = '';
  let fallback = false;
  let count = options.initialCount;
  let offset = 0;
  let page = 1;
  let maxOffset = 0;
  let revealChoice = false;
  let pending = false;
  let guide: ReturnType<typeof createPrincipleGuide> | undefined;
  let result: Result | undefined;
  let saved = false;
  let error = '';
  let positionError = '';
  let expired = false;
  let receipt: string | undefined;
  let choiceRows = new Map<number, number>();
  const pointer = createTerminalPointer();

  function save(entry: Result) {
    pending = true;
    error = '';
    void entry
      .save()
      .then(nextCount => {
        count = nextCount;
        saved = true;
        receipt = `${entry.message} · 이번 주 ${count}/3 정거장`;
      })
      .catch((cause: unknown) => {
        expired = cause instanceof TerminalSessionExpired;
        error =
          cause instanceof TerminalSessionExpired
            ? cause.message
            : '기록을 저장하지 못했어요. R 키로 다시 시도할 수 있어요.';
      })
      .finally(() => {
        pending = false;
        options.redraw();
      });
  }

  function check(choice: number | null) {
    const matched = choice === quiz.answer;
    const at = Date.now();
    result = {
      headline: choice === null ? '복습 목록에 추가' : matched ? '정답이에요' : '한 번 더 짚어봐요',
      body: [
        line(quiz.title, muted),
        line(''),
        line(`정답  ${quiz.choices[quiz.answer]}`, route),
        line(''),
        line(quiz.explanation),
        ...(quiz.followup ? [line(''), line('생각해 볼 질문', muted), line(quiz.followup)] : []),
      ],
      message: '학습 기록 저장 완료',
      save: () => options.saveQuiz(quiz, choice, at),
    };
    offset = 0;
    save(result);
  }

  function submitDraft(value: string) {
    if (pending || !value.trim()) return;
    if (followup) {
      const card = { topic: topic.id, at: Date.now(), answer, followup, reply: value.trim() };
      result = {
        headline: '답변 카드',
        body: [
          line(topic.title, muted),
          line(''),
          line('첫 답변', route),
          line(displayText(card.answer)),
          line(''),
          line('꼬리질문', route),
          line(card.followup),
          line(''),
          line('두 번째 답변', route),
          line(displayText(card.reply)),
        ],
        message: '답변 카드 저장 완료',
        save: () => options.saveCard(card),
      };
      offset = 0;
      save(result);
      return;
    }
    answer = value.trim();
    pending = true;
    void options
      .askFollowup(topic.id, answer)
      .catch(() => null)
      .then(generated => {
        const question = generated ? displayText(generated) : '';
        followup = question || topic.followup;
        fallback = !question;
        draft = '';
        offset = 0;
        pending = false;
        options.redraw();
      });
  }

  function bodyLines(): Line[] {
    if (result) return result.body;
    if (mode === 'answer')
      return followup
        ? [
            line(fallback ? '준비해 둔 꼬리질문' : 'AI 꼬리질문', muted),
            line(followup),
            line(''),
            line('내 첫 답변', muted),
            line(displayText(answer)),
          ]
        : [
            line('첫 답변', muted),
            line(topic.prompt),
            ...codeLines(topic.code),
            line(''),
            line('꼬리질문을 요청하면 문제와 답변을 OpenAI에 보내요.', muted),
          ];
    return [
      line(quiz.topic, muted),
      line(quiz.prompt),
      ...codeLines(quiz.code),
      line(''),
      ...quiz.choices.map((choice, index) => ({
        text: `  ${index === selected ? '▸' : ' '} ${index + 1}   ${choice}`,
        style: index === selected ? { ...panel, fg: palette.route, bold: true } : ink,
        option: index,
      })),
    ];
  }

  function advance() {
    const next = options.nextPractice();
    function showNext() {
      quiz = next.quiz;
      if (mode === 'answer' || (!draft && !answer)) {
        topic = next.topic;
        answer = '';
        draft = '';
        followup = '';
        fallback = false;
      }
      mode = 'quiz';
      selected = null;
      offset = 0;
      result = undefined;
      saved = false;
    }
    if (options.session?.() && options.savePosition) {
      pending = true;
      positionError = '';
      void options
        .savePosition(next.quiz)
        .then(showNext)
        .catch(() => {
          positionError = '다음 문제 위치를 동기화하지 못했어요. Enter로 다시 시도하세요.';
        })
        .finally(() => {
          pending = false;
          options.redraw();
        });
    } else showNext();
  }

  function close(interrupted = false) {
    if (interrupted) options.finish(receipt, true);
    else options.finish(receipt);
  }

  function shortcuts(editing: boolean): TerminalHint[] {
    const escape = options.backOnEscape ? '뒤로' : '종료';
    const scroll: TerminalHint = ['PgUp/PgDn', '본문 이동'];
    if (pending) return [['Ctrl+C', '중단']];
    if (editing) {
      return [
        ['Enter', followup ? '카드 저장' : '꼬리질문'],
        ['Shift+Enter', '줄바꿈'],
        scroll,
        ['Esc', answerFromQuiz ? '퀴즈' : escape],
      ];
    }
    const hints: TerminalHint[] = options.openMenu ? [['Ctrl+G', '메뉴']] : [];
    if (result) {
      if (error && !expired) hints.push(['R', '재시도']);
      if (mode === 'quiz') hints.push(['L', '직접 실험'], ['P', '원리 그림']);
      if (saved) hints.push(['Enter', '다음 문제']);
    } else {
      hints.push(['↑/↓', '이동'], [`1–${quiz.choices.length}`, '선택'], ['Enter', '채점'], ['?', '복습']);
      if (options.cardsAvailable !== false) hints.push(['Tab', '면접 답변']);
    }
    hints.push(scroll, ['Esc', escape]);
    return hints;
  }

  const screen: AppOptions = {
    fps: options.session?.()?.deadline ? 1 : undefined,
    surfaces: false,
    theme: terminalTheme,
    // Selecting text while the mouse is captured needs Shift, or Option in iTerm2 and Terminal.app.
    mouse: true,
    view(frame) {
      choiceRows = new Map();
      pointer.reset();
      if (guide) return guide.view(frame);
      const { rows, columns } = frame.rect;
      paint(frame, frame.rect, ink);
      const pad = columns >= 46 ? 3 : 1;
      const right = columns - pad;
      const compact = columns < 88 || rows < 18;
      const contentRight = compact ? right : right - 31;
      const contentWidth = Math.max(1, contentRight - pad);
      const read = (x: number, y: number, content: string, style: StyleInput = ink, end = right) =>
        text(frame, x, y, truncate(content, Math.max(0, end - x)), style);

      function drawStops(x: number, y: number) {
        for (let index = 0; index < 3; index++) {
          const complete = index < count;
          x = text(frame, x, y, complete ? '●' : '○', complete ? route : muted);
          if (index < 2) x = text(frame, x, y, '━━', index + 1 < count ? route : rule);
        }
        return x;
      }
      read(pad, 1, '다음 정거장', route);
      if (compact && columns >= 28) {
        const start = right - widthOf('●━━○━━○  0/3');
        read(drawStops(start, 1) + 2, 1, `${count}/3`, route);
      } else if (!compact) read(right - widthOf('웹 기록 연동'), 1, '웹 기록 연동', muted);
      read(pad, 2, '━'.repeat(Math.max(0, right - pad)), rule);
      const session = options.session?.();
      if (session && rows >= 14) {
        const left = remainingSeconds(session, Date.now());
        const timer =
          left === 0
            ? '시간 종료'
            : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}${session.deadline ? '' : ' 일시정지'}`;
        read(right - widthOf(timer), 3, timer, review);
      }

      if (rows < 14 || columns < 28) {
        read(pad, 4, '창을 28×14 이상으로 넓혀 주세요.', muted);
        drawTerminalHints(frame, pending ? [['Ctrl+C', '중단']] : [['Esc', '뒤로']], pad);
        return;
      }

      const title = result?.headline ?? (mode === 'quiz' ? quiz.title : topic.title);
      read(pad, 4, title, { ...ink, bold: true }, contentRight);
      if (!compact) {
        const x = contentRight + 4;
        for (let y = 4; y < rows - 3; y++) read(contentRight + 1, y, '│', rule);
        read(x, 4, '이번 주 노선', { ...ink, bold: true });
        drawStops(x, 6);
        read(x, 8, `${count}/3 정거장`, route);
        read(x, 9, count === 3 ? '이번 주 완주' : '서로 다른 날에 한 칸씩', muted);
      }

      const editing = mode === 'answer' && !result;
      const footer = drawTerminalHints(frame, shortcuts(editing), pad, editing || pending ? undefined : pointer);
      const contentY = rows >= 18 ? 6 : 5;
      const editorRows = editing ? Math.max(1, Math.min(3, footer - contentY - 3)) : 0;
      const editorTitle = footer - editorRows - 1;
      const contentEnd = editing ? editorTitle : result ? footer - 1 : footer;
      page = Math.max(1, contentEnd - contentY);
      const lines = bodyLines().flatMap(entry =>
        (entry.text ? wrap(entry.text, contentWidth) : ['']).map(value => ({ ...entry, text: value }))
      );
      maxOffset = Math.max(0, lines.length - page);
      if (revealChoice && selected !== null) {
        const firstChoice = lines.findIndex(entry => entry.option !== undefined);
        const lastChoice = lines.findLastIndex(entry => entry.option !== undefined);
        if (lastChoice - firstChoice < page) {
          offset = Math.max(0, lastChoice - page + 1);
        } else {
          const start = lines.findIndex(entry => entry.option === selected);
          const end = lines.findLastIndex(entry => entry.option === selected);
          if (start < offset) offset = start;
          else if (end >= offset + page) offset = Math.min(start, end - page + 1);
        }
        revealChoice = false;
      }
      offset = Math.min(maxOffset, Math.max(0, offset));
      lines.slice(offset, offset + page).forEach((entry, index) => {
        const y = contentY + index;
        if (entry.style.bg === palette.panel) paint(frame, { x: pad, y, columns: contentWidth, rows: 1 }, entry.style);
        read(pad, y, entry.text, entry.style, contentRight);
        if (entry.option !== undefined) choiceRows.set(y, entry.option);
      });

      if (editing) {
        const y = editorTitle;
        read(
          pad,
          y,
          pending ? '꼬리질문을 준비하고 있어요…' : followup ? '두 번째 답변' : '내 답변',
          route,
          contentRight
        );
        paint(frame, { x: pad, y: y + 1, columns: contentWidth, rows: editorRows }, panel);
        Textarea.Root(
          frame,
          {
            id: followup ? 'reply' : 'answer',
            autoFocus: true,
            style: { ...panel, fg: draft ? palette.text : palette.muted },
            value: draft,
            onValueChange: value => {
              draft = value;
            },
            onSubmit: submitDraft,
            placeholder: '여기에 답변을 입력하세요',
            maxLength: answerLimit,
            disabled: pending,
          },
          root =>
            Textarea.Field(root, { x: pad + 1, y: y + 1, columns: Math.max(1, contentWidth - 2), rows: editorRows })
        );
      }
      if (result) {
        const status = pending ? '서버에 저장하는 중…' : positionError || (saved ? result.message : error);
        read(pad, footer - 1, status, error || positionError ? review : route);
      }
    },
    keys(key, frame) {
      if (guide) return guide.keys(key, frame);
      const hint = pointer.read(key);
      if (key.mouse) {
        const { action, button, y } = key.mouse;
        if (action === 'scroll-up' || action === 'scroll-down') {
          offset += action === 'scroll-up' ? -3 : 3;
          return true;
        }
        const option = choiceRows.get(y);
        if (option !== undefined && !pending && (action === 'move' || (action === 'press' && button === 'left'))) {
          // The pointer only moves the highlight. Grading stays a separate step, as with the number keys.
          selected = option;
          return true;
        }
        if (action === 'move') return true;
        const stands = hint && hintKeys[hint];
        return stands ? screen.keys!({ ...key, mouse: undefined, alone: true, ...stands }, frame) : false;
      }
      const shortcut = shortcutKey(key);
      if (matchesShortcut(shortcut, 'ctrl+g') && !pending && (mode === 'quiz' || result) && options.openMenu) {
        options.openMenu(receipt);
        return true;
      }
      if (matchesShortcut(shortcut, 'ctrl+c')) {
        close(true);
        return true;
      }
      if (key.name === 'escape') {
        if (pending) return true;
        if (mode === 'answer' && !result && answerFromQuiz) {
          mode = 'quiz';
          offset = 0;
        } else close();
        return true;
      }
      if (key.name === 'pageup' || key.name === 'pagedown') {
        offset += key.name === 'pageup' ? -page : page;
        return true;
      }
      if (pending) return true;
      if (result) {
        if (mode === 'quiz' && (matchesShortcut(shortcut, 'p') || matchesShortcut(shortcut, 'l'))) {
          guide = (matchesShortcut(shortcut, 'l') ? createTerminalLab : createPrincipleGuide)(
            quiz.id,
            interrupted => {
              guide = undefined;
              if (interrupted) close(true);
            },
            options.history
          );
        } else if (
          error &&
          !expired &&
          key.name === 'char' &&
          shortcut.text.toLowerCase() === 'r' &&
          key.alone &&
          !key.ctrl &&
          !key.alt
        )
          save(result);
        else if (key.name === 'enter' && key.alone && saved) advance();
        return true;
      }
      if (mode === 'answer') return false;
      if (frame.rect.rows < 14 || frame.rect.columns < 28) return false;
      if (key.name === 'tab' && options.cardsAvailable !== false) {
        mode = 'answer';
        answerFromQuiz = true;
        offset = 0;
      } else if (key.name === 'enter' && key.alone && selected !== null) check(selected);
      else if (key.name === 'up' || key.name === 'down') {
        const delta = key.name === 'up' ? -1 : 1;
        selected = Math.min(
          quiz.choices.length - 1,
          Math.max(0, (selected ?? (delta < 0 ? quiz.choices.length : -1)) + delta)
        );
        revealChoice = true;
      } else if (key.name === 'char' && key.alone && !key.ctrl && !key.alt) {
        if (key.text === '?') check(null);
        else if (/^[1-9]$/.test(key.text) && Number(key.text) <= quiz.choices.length) {
          selected = Number(key.text) - 1;
          revealChoice = true;
        }
      } else return false;
      return true;
    },
  };
  return screen;
}
