import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { matchesShortcut, text, truncate, type AppOptions } from 'tui';

import { questions, type Question } from '@/lib/curriculum';
import { nextStop, stopCount, stopTopics } from '@/lib/interview-stops';
import { markForReview, recordAttempt, recordCard, reviewQueue, understoodIds, type Progress } from '@/lib/progress';
import { drawTerminalHints } from '@/lib/terminal-hints';
import { runTerminalApp } from '@/lib/terminal-input';
import { createLabBrowser } from '@/lib/terminal-lab-browser';
import { createLabHistory } from '@/lib/terminal-lab-history';
import { createPracticeScreen } from '@/lib/terminal-practice';
import {
  createTerminalClient,
  parseTerminalCookie,
  TerminalSessionExpired,
  terminalOrigin,
} from '@/lib/terminal-progress';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { runStudyNotes, runTerminalWorkspace, sameSession, type PracticeDestination } from '@/lib/terminal-workspace';

function ask<T>(create: (finish: (result: T) => void) => AppOptions) {
  return new Promise<T>(resolve => {
    const app = runTerminalApp(
      create(result => {
        app.stop();
        resolve(result);
      })
    );
  });
}

function promptKey() {
  let value = '';
  return ask<string | null>(finish => ({
    rows: 4,
    view(frame) {
      text(frame, 0, 0, truncate('웹 연습실 접속 키 입력', frame.rect.columns));
      text(frame, 0, 1, '●'.repeat(Math.min(value.length, frame.rect.columns)));
      drawTerminalHints(
        frame,
        [
          ['Enter', '로그인'],
          ['Esc', '취소'],
        ],
        0
      );
    },
    keys(key) {
      if (matchesShortcut(shortcutKey(key), 'ctrl+c') || key.name === 'escape') finish(null);
      else if (key.name === 'enter' && key.alone && value.trim()) finish(value.trim());
      else if (key.name === 'backspace') value = value.slice(0, -1);
      else if (key.name === 'paste' || (key.name === 'char' && !key.ctrl && !key.alt))
        value = (value + key.text.trim()).slice(0, 512);
      return true;
    },
  }));
}

function chooseQuestion(progress: Progress, seen: Set<string>) {
  if (seen.size === questions.length) seen.clear();
  const candidates = questions.filter(question => !seen.has(question.id));
  const review = reviewQueue(progress, Date.now()).find(id => candidates.some(question => question.id === id));
  const understood = understoodIds(progress);
  return (
    candidates.find(question => question.id === review) ??
    candidates.find(question => !understood.has(question.id)) ??
    candidates[0]!
  );
}

function sessionPath(origin: string) {
  // oxlint-disable-next-line turbo/no-undeclared-env-vars -- This interactive command is not a Turbo task.
  const dir = join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'mumak-interview');
  const key = createHash('sha256').update(origin).digest('hex');
  return { dir, file: join(dir, key) };
}

async function readCookie(file: string, origin: string) {
  try {
    return parseTerminalCookie(origin, (await readFile(file, 'utf8')).trim());
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    return '';
  }
}

async function writeCookie(origin: string, cookie: string) {
  const { dir, file } = sessionPath(origin);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const temporary = `${file}.${randomUUID()}`;
  await writeFile(temporary, cookie, { flag: 'wx', mode: 0o600 });
  try {
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function main(args: string[]) {
  const help = 'pnpm --filter interview tui [--menu | --answer | --lab | --notes | --logout]';
  if (args.length === 1 && args[0] === '--help') {
    console.log(help);
    return;
  }
  if (
    args.length > 1 ||
    (args.length === 1 && !['--menu', '--answer', '--logout', '--lab', '--notes'].includes(args[0]!))
  )
    throw new Error(help);
  const origin = terminalOrigin(process.env.INTERVIEW_TUI_ORIGIN);
  const { file } = sessionPath(origin);
  const labsFile = file + '.labs.sqlite';
  if (args[0] === '--logout') {
    await rm(file, { force: true });
    createLabHistory(labsFile).logout();
    console.log('이 터미널의 로그인 정보를 지웠어요.');
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('터미널에서 실행해 주세요.');
  if (args[0] === '--notes') return runStudyNotes();
  const cookie = await readCookie(file, origin);
  const lifetime = new AbortController();
  const client = createTerminalClient(origin, cookie, lifetime.signal);
  if (args[0] === '--lab') {
    const history = createLabHistory(labsFile, cookie ? client : undefined);
    const app = runTerminalApp(createLabBrowser(() => app.stop(), history));
    try {
      history.start(() => app.redraw());
      await app.done();
    } finally {
      await history.close();
      lifetime.abort();
    }
    return;
  }
  let base = cookie ? await client.read() : null;
  if (!base) {
    await rm(file, { force: true });
    console.log(`로그인 · ${origin}`);
    const secret = await promptKey();
    if (!secret) return;
    await writeCookie(origin, await client.login(secret));
    base = await client.read();
    if (!base) throw new Error('로그인한 세션을 확인할 수 없어요.');
  }

  const history = createLabHistory(labsFile, client);
  history.start();
  let current = base;
  const seen = new Set<string>();
  async function save(change: (progress: Progress) => Progress, saved: (progress: Progress) => boolean) {
    current = await client.save(current, change, saved);
  }

  async function savePosition(quiz: Question) {
    const previous = current.progress.session;
    if (!previous || previous.questionId === quiz.id) return;
    const next = { ...previous, questionId: quiz.id };
    await save(
      progress => {
        if (!sameSession(progress.session, previous))
          throw new Error('웹에서 시간 연습이 바뀌었어요. 메뉴에서 다시 열어주세요.');
        return { ...progress, session: next };
      },
      progress => sameSession(progress.session, next)
    );
  }

  async function practice(
    start: { quiz?: Question; topicId?: string; answer?: boolean } = {},
    backOnEscape = false
  ): Promise<PracticeDestination> {
    if (start.answer && !client.supportsCards())
      throw new Error('답변 카드 연습은 웹 서버 업데이트 후 사용할 수 있어요. 퀴즈는 계속 풀 수 있어요.');
    let requestedQuiz = start.quiz ?? questions.find(question => question.id === current.progress.session?.questionId);
    let requestedTopic = stopTopics.find(topic => topic.id === start.topicId);
    if (start.quiz) await savePosition(start.quiz);
    let receipt: string | undefined;
    let destination: PracticeDestination = 'exit';
    const app = runTerminalApp(
      createPracticeScreen({
        history,
        nextPractice: () => {
          const quiz = requestedQuiz ?? chooseQuestion(current.progress, seen);
          const topic = requestedTopic ?? nextStop(current.progress, Date.now());
          requestedQuiz = undefined;
          requestedTopic = undefined;
          return { quiz, topic };
        },
        initialCount: stopCount(current.progress, Date.now()),
        startWithAnswer: !!start.answer,
        cardsAvailable: client.supportsCards(),
        backOnEscape,
        session: () => current.progress.session,
        savePosition,
        async saveQuiz(quiz, choice, at) {
          const correct = choice === quiz.answer;
          await save(
            progress =>
              choice === null
                ? markForReview(progress, quiz.id)
                : { ...recordAttempt(progress, quiz.id, correct, at), lastExplanation: quiz.id },
            progress =>
              choice === null
                ? progress.lastExplanation === quiz.id && !!progress.uncertain?.includes(quiz.id)
                : progress.attempts.some(item => item.id === quiz.id && item.at === at && item.correct === correct)
          );
          seen.add(quiz.id);
          return stopCount(current.progress, at);
        },
        askFollowup: (topicId, answer) => client.followup(topicId, answer),
        async saveCard(card) {
          await save(
            progress => recordCard(progress, card),
            progress =>
              (progress.cards ?? []).some(
                item =>
                  item.at === card.at &&
                  item.topic === card.topic &&
                  item.answer === card.answer &&
                  item.reply === card.reply
              )
          );
          return stopCount(current.progress, card.at);
        },
        redraw: () => app.redraw(),
        openMenu: message => {
          destination = 'menu';
          receipt = message;
          app.stop();
        },
        finish: (message, interrupted) => {
          destination = backOnEscape && !interrupted ? 'back' : 'exit';
          receipt = message;
          app.stop();
        },
      })
    );
    await app.done();
    if (receipt) console.log(receipt);
    return destination;
  }

  try {
    if (args[0] === '--menu' || (await practice({ answer: args[0] === '--answer' })) === 'menu') {
      await runTerminalWorkspace({
        history,
        current: () => current.progress,
        async refresh() {
          const latest = await client.read();
          if (!latest) throw new TerminalSessionExpired('세션이 만료됐어요. 닫고 다시 로그인해 주세요.');
          current = latest;
        },
        save,
        practice: start => practice(start, true),
        summarize: input => client.summarize(input),
        cardsAvailable: () => client.supportsCards(),
      });
    }
  } finally {
    await history.close();
    lifetime.abort();
  }
}
