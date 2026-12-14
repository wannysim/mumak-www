import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { matchesShortcut, runApp, text, truncate, type AppOptions } from 'tui';

import { questions } from '@/lib/curriculum';
import { nextStop, stopCount } from '@/lib/interview-stops';
import { markForReview, recordAttempt, recordCard, understoodIds, type Progress } from '@/lib/progress';
import { createPracticeScreen } from '@/lib/terminal-practice';
import { createTerminalClient, terminalOrigin } from '@/lib/terminal-progress';

function ask<T>(create: (finish: (result: T) => void) => AppOptions) {
  return new Promise<T>(resolve => {
    const app = runApp(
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
    rows: 2,
    view(frame) {
      text(frame, 0, 0, truncate('웹 연습실 접속 키 입력 후 Enter', frame.rect.columns));
      text(frame, 0, 1, value ? '●'.repeat(Math.min(value.length, frame.rect.columns)) : 'Esc 취소');
    },
    keys(key) {
      if (matchesShortcut(key, 'ctrl+c') || key.name === 'escape') finish(null);
      else if (key.name === 'enter' && key.alone && value.trim()) finish(value.trim());
      else if (key.name === 'backspace') value = value.slice(0, -1);
      else if (key.name === 'paste' || (key.name === 'char' && !key.ctrl && !key.alt))
        value = (value + key.text.trim()).slice(0, 512);
      return true;
    },
  }));
}

function chooseQuestion(progress: Progress) {
  const byId = new Map(questions.map(question => [question.id, question]));
  const review = progress.review.find(id => byId.has(id));
  if (review) return byId.get(review)!;
  const understood = understoodIds(progress);
  return questions.find(question => !understood.has(question.id)) ?? questions[0]!;
}

function sessionPath(origin: string) {
  // oxlint-disable-next-line turbo/no-undeclared-env-vars -- This interactive command is not a Turbo task.
  const dir = join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'mumak-interview');
  const key = createHash('sha256').update(origin).digest('hex');
  return { dir, file: join(dir, key) };
}

async function readCookie(file: string) {
  try {
    const value = (await readFile(file, 'utf8')).trim();
    return /^interview=v1\.[0-9]+\.[0-9]+\.[a-f0-9]+\.[a-f0-9]+$/.test(value) ? value : '';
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
  const help = 'pnpm --filter interview tui [--answer | --logout]';
  if (args.length === 1 && args[0] === '--help') {
    console.log(help);
    return;
  }
  if (args.length > 1 || (args.length === 1 && !['--answer', '--logout'].includes(args[0]!))) throw new Error(help);
  const origin = terminalOrigin(process.env.INTERVIEW_TUI_ORIGIN);
  const { file } = sessionPath(origin);
  if (args[0] === '--logout') {
    await rm(file, { force: true });
    console.log('이 터미널의 로그인 정보를 지웠어요.');
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('터미널에서 실행해 주세요.');
  const cookie = await readCookie(file);
  const lifetime = new AbortController();
  const client = createTerminalClient(origin, cookie, lifetime.signal);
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

  const initial = base;
  const quiz = chooseQuestion(initial.progress);
  const topic = nextStop(initial.progress, Date.now());
  let receipt: string | undefined;
  const app = runApp(
    createPracticeScreen({
      quiz,
      topic,
      initialCount: stopCount(initial.progress, Date.now()),
      startWithAnswer: args[0] === '--answer',
      async saveQuiz(choice, at) {
        const correct = choice === quiz.answer;
        const updated = await client.save(
          initial,
          progress =>
            choice === null
              ? markForReview(progress, quiz.id)
              : { ...recordAttempt(progress, quiz.id, correct, at), lastExplanation: quiz.id },
          progress =>
            choice === null
              ? progress.lastExplanation === quiz.id && !!progress.uncertain?.includes(quiz.id)
              : progress.attempts.some(item => item.id === quiz.id && item.at === at && item.correct === correct)
        );
        return stopCount(updated.progress, at);
      },
      askFollowup: answer => client.followup(topic.id, answer),
      async saveCard(card) {
        const updated = await client.save(
          initial,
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
        return stopCount(updated.progress, card.at);
      },
      redraw: () => app.redraw(),
      finish: message => {
        receipt = message;
        app.stop();
      },
    })
  );
  await app.done();
  lifetime.abort();
  if (receipt) console.log(receipt);
}
