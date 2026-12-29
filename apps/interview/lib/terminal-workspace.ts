import type { AppOptions } from 'tui';

import { codeProblems, questions, stories, storySections, type CodeProblem, type Question } from '@/lib/curriculum';
import { filterExercises, filters } from '@/lib/exercise-filters';
import { completedWeeks, stopCount, stopTopics } from '@/lib/interview-stops';
import { labSummary, labEntries } from '@/lib/lab/history';
import { categories, difficulties } from '@/lib/problems/types';
import {
  attemptLabel,
  recordAttempt,
  recordRecall,
  remainingSeconds,
  reviewQueue,
  understoodIds,
  type Progress,
  type Session,
} from '@/lib/progress';
import { recallPlan } from '@/lib/recall';
import { studyNotes, studyNoteText } from '@/lib/study-notes';
import { runTerminalCode } from '@/lib/terminal-code';
import { runTerminalApp } from '@/lib/terminal-input';
import { createTerminalLab } from '@/lib/terminal-lab';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { createPrincipleGuide } from '@/lib/terminal-principles';
import { createRecallScreen } from '@/lib/terminal-recall';
import {
  createTerminalDocument,
  createTerminalPicker,
  createTerminalSearch,
  safeTerminalText,
} from '@/lib/terminal-workspace-ui';
import { freeCode, timeline, traceHelp } from '@/lib/trace';

export type PracticeDestination = 'menu' | 'back' | 'exit';
type PracticeStart = { quiz?: Question; topicId?: string; answer?: boolean };
type Workspace = {
  history?: LabHistory;
  current: () => Progress;
  refresh: () => Promise<void>;
  save: (change: (progress: Progress) => Progress, saved: (progress: Progress) => boolean) => Promise<void>;
  practice: (start?: PracticeStart) => Promise<PracticeDestination>;
  summarize: (input: string) => Promise<string>;
  cardsAvailable: () => boolean;
};
type Item = { value: string; label: string };
class WorkspaceInterrupted extends Error {}

const questionsById = new Map(questions.map(question => [question.id, question]));
const codeProblemsById = new Map(codeProblems.map(problem => [problem.id, problem]));

function runScreen(
  create: (finish: (value: string | null, interrupted?: boolean) => void, redraw: () => void) => AppOptions
) {
  return new Promise<string | null>((resolve, reject) => {
    const app = runTerminalApp(
      create(
        (value, interrupted) => {
          app.stop();
          if (interrupted) reject(new WorkspaceInterrupted());
          else resolve(value);
        },
        () => app.redraw()
      )
    );
  });
}

function choose(message: string, items: Item[], escapeLabel?: string) {
  return runScreen(finish => createTerminalPicker(message, items, finish, escapeLabel));
}

function screen(title: string, body: string, field?: { value: string; maxLength: number }) {
  return runScreen(finish => createTerminalDocument(title, body, field, finish));
}

async function editField(
  workspace: Workspace,
  field: 'drafts' | 'notes',
  key: string,
  title: string,
  body: string,
  options: { startingCode?: string; proposal?: string } = {}
) {
  const previous = workspace.current()[field][key];
  let draft = options.proposal ?? previous ?? options.startingCode ?? '';
  let guidance = body;
  while (true) {
    const value = await screen(title, guidance, {
      value: draft,
      maxLength: field === 'drafts' ? 20_000 : 10_000,
    });
    if (value === null) return;
    try {
      await workspace.save(
        progress => {
          if (progress[field][key] !== previous)
            throw new Error('다른 기기에서 같은 항목을 수정했어요. 웹 기록을 확인해 주세요.');
          return { ...progress, [field]: { ...progress[field], [key]: value } };
        },
        progress => progress[field][key] === value
      );
      return;
    } catch (error) {
      draft = value;
      guidance = `저장하지 못했어요. ${error instanceof Error ? error.message : '연결을 확인해 주세요.'}

${body}`;
    }
  }
}

async function setReviewBookmark(workspace: Workspace, id: string, wanted: boolean) {
  await workspace.save(
    progress => {
      const review = new Set(progress.review);
      if (wanted) review.add(id);
      else review.delete(id);
      return { ...progress, review: [...review] };
    },
    progress => progress.review.includes(id) === wanted
  );
}

async function traceExercise(problem: CodeProblem, draft: string) {
  let free = freeCode;
  while (true) {
    const choice = await choose('실행 입력', [
      { value: 'free', label: '자유 실험 · 임시 코드' },
      ...problem.tests.map((test, i) => ({ value: String(i), label: '초안 · ' + test.label })),
    ]);
    if (!choice) return;
    const test = problem.tests[Number(choice)];
    let code = draft;
    if (!test) {
      const edited = await screen('자유 실험', traceHelp, { value: free, maxLength: 20000 });
      if (edited === null) continue;
      free = code = edited;
    }
    const abort = new AbortController();
    const outcome = await new Promise<Awaited<ReturnType<typeof runTerminalCode>> | null>((resolve, reject) => {
      const busy = createTerminalDocument(
        '실행 기록 생성 중',
        traceHelp + (test ? '\n입력 ' + JSON.stringify(test.args) : ''),
        undefined,
        (_, interrupt) => {
          abort.abort();
          app.stop();
          if (interrupt) reject(new WorkspaceInterrupted());
          else resolve(null);
        }
      );
      const app = runTerminalApp({
        ...busy,
        // Enter dismisses read-only documents, but must not cancel a running trace.
        keys: (key, frame) => key.name === 'enter' || busy.keys!(key, frame),
      });
      void runTerminalCode(code, test ? [test] : [], true, abort.signal)
        .catch((error: unknown) => ({ results: [], error: error instanceof Error ? error.message : '실행 실패' }))
        .then(result => {
          if (abort.signal.aborted) return;
          app.stop();
          resolve(result);
        });
    });
    if (!outcome) continue;
    const replay = timeline(code, outcome);
    if (replay.steps.length)
      await runScreen(finish =>
        createTerminalLab(problem.id, interrupted => finish(null, interrupted), undefined, replay)
      );
    else await screen('실행 기록', outcome.error ?? '기록할 실행 단계가 없어요.');
  }
}

async function codeExercise(workspace: Workspace, problem: CodeProblem) {
  while (true) {
    const progress = workspace.current();
    const reviewing = progress.review.includes(problem.id);
    const action = await choose(problem.title, [
      { value: 'lab', label: '직접 실험' },
      { value: 'read', label: '문제 설명과 입출력 예시' },
      { value: 'edit', label: progress.drafts[problem.id] !== undefined ? '코드 초안 이어쓰기' : '코드 작성' },
      { value: 'run', label: '예제 테스트 실행' },
      { value: 'trace', label: '실행 단계 따라가기 · JavaScript' },
      { value: 'notes', label: '풀이 메모' },
      { value: 'hint', label: '힌트' },
      { value: 'solution', label: '모범 답안과 해설' },
      { value: 'principle', label: '그림으로 보는 원리' },
      { value: 'review', label: reviewing ? '복습 목록에서 빼기' : '복습 목록에 추가' },
    ]);
    if (!action) return;
    if (action === 'read') {
      const examples = problem.tests.map(
        test => `${test.label}\n입력 ${JSON.stringify(test.args)}\n출력 ${JSON.stringify(test.expected)}`
      );
      await screen(
        problem.title,
        [problem.description, problem.contract, problem.source?.url, ...examples].filter(Boolean).join('\n\n')
      );
    } else if (action === 'edit') {
      await editField(workspace, 'drafts', problem.id, problem.title, problem.contract, {
        startingCode: problem.starter,
      });
    } else if (action === 'notes') {
      await editField(workspace, 'notes', `${problem.id}:plan`, '풀이 메모', problem.title);
    } else if (action === 'hint') {
      await screen(problem.title, problem.hint);
    } else if (action === 'solution') {
      await workspace.save(
        progress => ({ ...progress, lastExplanation: problem.id }),
        progress => progress.lastExplanation === problem.id
      );
      await screen(
        problem.title,
        [problem.solution, problem.complexity, ...problem.steps, ...problem.followups].join('\n\n')
      );
    } else if (action === 'trace') {
      await traceExercise(problem, progress.drafts[problem.id] ?? problem.starter);
    } else if (action === 'lab') {
      await runScreen(finish =>
        createTerminalLab(problem.id, interrupted => finish(null, interrupted), workspace.history)
      );
    } else if (action === 'principle') {
      await runScreen(finish =>
        createPrincipleGuide(problem.id, interrupted => finish(null, interrupted), workspace.history)
      );
    } else if (action === 'review') {
      await setReviewBookmark(workspace, problem.id, !reviewing);
    } else {
      const outcome = await runTerminalCode(progress.drafts[problem.id] ?? problem.starter, problem.tests);
      const correct =
        !outcome.error &&
        outcome.results.length === problem.tests.length &&
        outcome.results.every(result => result.passed);
      const at = Date.now();
      await workspace.save(
        progress => recordAttempt(progress, problem.id, correct, at),
        progress =>
          progress.attempts.some(
            attempt => attempt.id === problem.id && attempt.at === at && attempt.correct === correct
          )
      );
      await screen(
        correct ? '모든 테스트 통과' : '테스트 결과',
        [
          outcome.error,
          ...outcome.results.map(result => `${result.passed ? '통과' : '실패'}  ${result.label}\n${result.detail}`),
        ]
          .filter(Boolean)
          .join('\n\n')
      );
    }
  }
}

async function library(workspace: Workspace, initialFilter: string) {
  let filter = initialFilter;
  let search = '';
  let category = '전체';
  let difficulty = '전체';
  while (true) {
    const progress = workspace.current();
    const { drafts } = progress;
    // Same queue as the web list: a right answer reads 복습 once its review day arrives, not only when bookmarked.
    const queue = reviewQueue(progress, Date.now());
    const reviewIds = new Set(queue);
    const understood = understoodIds(progress);
    const { visibleQuestions, visibleCode } = filterExercises({ filter, search, category, difficulty }, queue);
    const choice = await choose(`문제 목록 / ${filter}${search ? ` / ${search}` : ''}`, [
      { value: 'search', label: '검색어 입력' },
      { value: 'filter', label: '분류 바꾸기' },
      ...(filter === '코드 작성'
        ? [
            { value: 'category', label: `코드 분야 / ${category}` },
            { value: 'difficulty', label: `코드 난이도 / ${difficulty}` },
          ]
        : []),
      ...visibleQuestions.map(quiz => ({
        value: `quiz:${quiz.id}`,
        label: `${quiz.title}  [${reviewIds.has(quiz.id) ? '복습' : understood.has(quiz.id) ? '맞힘' : quiz.topic}]`,
      })),
      ...visibleCode.map(problem => ({
        value: `code:${problem.id}`,
        label: `${problem.title}  [코드 · ${drafts[problem.id] !== undefined ? '초안 있음' : problem.difficulty}]`,
      })),
    ]);
    if (!choice) return 'menu';
    if (choice === 'search') search = (await runScreen(finish => createTerminalSearch(search, finish))) ?? search;
    else if (choice === 'filter') {
      const next = await choose(
        '문제 분류',
        filters.map(value => ({ value, label: value }))
      );
      if (next) filter = next;
      if (filter !== '코드 작성') {
        category = '전체';
        difficulty = '전체';
      }
    } else if (choice === 'category') {
      category =
        (await choose(
          '코드 분야',
          ['전체', ...categories].map(value => ({ value, label: value }))
        )) ?? category;
    } else if (choice === 'difficulty') {
      difficulty =
        (await choose(
          '코드 난이도',
          ['전체', ...difficulties].map(value => ({ value, label: value }))
        )) ?? difficulty;
    } else if (choice.startsWith('quiz:')) {
      const quiz = questionsById.get(choice.slice(5));
      if (!quiz) continue;
      const destination = await workspace.practice({ quiz });
      if (destination !== 'back') return destination;
    } else {
      const problem = codeProblemsById.get(choice.slice(5));
      if (problem) await codeExercise(workspace, problem);
    }
  }
}

async function studyNoteList() {
  while (true) {
    const id = await choose(
      '요약노트',
      studyNotes.map(note => ({ value: note.id, label: note.title }))
    );
    const note = studyNotes.find(note => note.id === id);
    if (!note) return;
    await screen(note.title, studyNoteText(note));
  }
}

async function storyNotes(workspace: Workspace) {
  const id = await choose(
    '내 이야기',
    stories.map(story => ({ value: story.id, label: story.title }))
  );
  const story = stories.find(story => story.id === id);
  if (!story) return;
  while (true) {
    const { notes } = workspace.current();
    const key = `${story.id}:summary`;
    const action = await choose(story.title, [
      ...storySections.map((section, index) => ({
        value: String(index),
        label: `${section}${notes[`${story.id}:${index}`]?.trim() ? '  [작성됨]' : ''}`,
      })),
      { value: 'probes', label: '질문과 꼬리질문 읽기' },
      { value: 'summary', label: '한 줄 요약 작성' },
      { value: 'ai', label: 'OpenAI에 이 이야기의 요약 요청' },
    ]);
    if (!action) return;
    if (action === 'probes') await screen(story.title, [story.prompt, ...story.probes].join('\n\n'));
    else if (action === 'summary') await editField(workspace, 'notes', key, '한 줄 요약', story.title);
    else if (action === 'ai') {
      const input = storySections
        .flatMap((section, index) => {
          const value = notes[`${story.id}:${index}`]?.trim();
          return value ? [section + '\n' + value] : [];
        })
        .join('\n\n');
      if (input) {
        const summary = await workspace.summarize(input);
        await editField(workspace, 'notes', key, '한 줄 요약 초안', story.title, {
          proposal: safeTerminalText(summary),
        });
      } else {
        await screen('한 줄 요약', '요약할 이야기 메모를 먼저 작성해 주세요.');
      }
    } else await editField(workspace, 'notes', `${story.id}:${action}`, storySections[Number(action)]!, story.prompt);
  }
}

async function records(progress: Progress, history?: LabHistory) {
  const labs = history?.labs ?? progress.labs;
  const entries = labEntries(labs);
  const cards = (progress.cards ?? []).toReversed();
  const attempts = progress.attempts.toReversed();
  const titleOf = (id: string) =>
    stopTopics.find(topic => topic.id === id)?.title ??
    questionsById.get(id)?.title ??
    codeProblemsById.get(id)?.title ??
    id;
  while (true) {
    const action = await choose(`기록 / 이번 주 ${stopCount(progress, Date.now())}/3`, [
      { value: 'attempts', label: `최근 풀이 (${attempts.length}개)` },
      ...(entries.length
        ? [{ value: 'labs', label: '직접 실험 / ' + labSummary(labs, questions.length + codeProblems.length).text }]
        : []),
      { value: 'weeks', label: `완주한 주 (${completedWeeks(progress).length}개)` },
      ...cards.map((card, index) => ({ value: String(index), label: `답변 카드 / ${titleOf(card.topic)}` })),
    ]);
    if (!action) return;
    if (action === 'attempts') {
      await screen(
        '최근 풀이',
        attempts
          .map(
            attempt =>
              `${new Date(attempt.at).toLocaleDateString('ko-KR')}   ${attemptLabel(attempt)}   ${titleOf(attempt.id)}`
          )
          .join('\n') || '아직 풀이 기록이 없어요.'
      );
    } else if (action === 'labs') {
      await screen(
        '직접 실험 기록',
        entries
          .map(({ id, detail, text }) => [questionsById.get(id)?.title ?? titleOf(id), detail, text].join('\n'))
          .join('\n\n')
      );
    } else if (action === 'weeks') {
      await screen('완주한 주', completedWeeks(progress).join('\n') || '아직 완주한 주가 없어요.');
    } else {
      const card = cards[Number(action)]!;
      await screen(titleOf(card.topic), [card.answer, card.followup, card.reply].join('\n\n'));
    }
  }
}

export function sameSession(a: Session | null, b: Session | null) {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.questionId === b.questionId &&
      a.minutes === b.minutes &&
      a.remaining === b.remaining &&
      a.deadline === b.deadline)
  );
}

async function timer(workspace: Workspace) {
  const session = workspace.current().session;
  const shown = session ? remainingSeconds(session, Date.now()) : 0;
  const action = await choose('시간 연습', [
    ...(session && shown
      ? [{ value: 'resume', label: `이어서 풀기 · ${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, '0')}` }]
      : []),
    ...(session?.deadline && shown ? [{ value: 'pause', label: '일시정지' }] : []),
    ...[5, 10, 15].map(minutes => ({ value: String(minutes), label: `${minutes}분 연습 시작` })),
    ...(session ? [{ value: 'finish', label: '시간 연습 마치기' }] : []),
  ]);
  if (!action) return 'menu';
  async function saveSession(next: Session | null) {
    await workspace.save(
      progress => {
        if (!sameSession(progress.session, session))
          throw new Error('웹에서 시간 연습이 바뀌었어요. 다시 열어 현재 타이머를 확인해 주세요.');
        return { ...progress, session: next };
      },
      progress => sameSession(progress.session, next)
    );
  }
  const now = Date.now();
  const left = session ? remainingSeconds(session, now) : 0;
  if (action === 'finish') {
    await saveSession(null);
    return 'menu';
  }
  if (action === 'pause' && session) {
    await saveSession({ ...session, remaining: left, deadline: null });
    return 'menu';
  }
  if (action === 'resume' && !left) {
    await screen('시간 연습', '시간이 끝났어요. 새 연습을 시작해 주세요.');
    return 'menu';
  }
  const minutes = action === 'resume' && session ? session.minutes : Number(action);
  const questionId = action === 'resume' ? session?.questionId : undefined;
  const progress = workspace.current();
  const understood = understoodIds(progress);
  const reviewIds = new Set(reviewQueue(progress, now));
  const quiz =
    (questionId ? questionsById.get(questionId) : undefined) ??
    questions.find(question => reviewIds.has(question.id)) ??
    questions.find(question => !understood.has(question.id)) ??
    questions[0]!;
  if (action !== 'resume' || !session?.deadline) {
    const remaining = action === 'resume' ? left : minutes * 60;
    await saveSession({ questionId: quiz.id, minutes, remaining, deadline: now + remaining * 1000 });
  }
  return workspace.practice({ quiz });
}

function blankRecall(workspace: Workspace) {
  return runScreen((finish, redraw) =>
    createRecallScreen({
      progress: workspace.current,
      save: (id, correct, at) =>
        workspace.save(
          progress => recordRecall(progress, id, correct, at),
          progress =>
            (progress.recalls ?? []).some(item => item.id === id && item.at === at && item.correct === correct)
        ),
      close: interrupted => finish(null, interrupted),
      redraw,
    })
  );
}

async function workspaceLoop(workspace: Workspace) {
  while (true) {
    const plan = recallPlan(workspace.current(), Date.now());
    const action = await choose(
      '다음 정거장 / 메뉴',
      [
        // Recall records need the same server version as answer cards.
        ...(workspace.cardsAvailable()
          ? [
              {
                value: 'recall',
                label: `백지 회상 · 복습 ${plan.due} · 이번 ${plan.queue.length} · 졸업 ${plan.retired}/${plan.total}`,
              },
            ]
          : []),
        { value: 'quiz', label: '오늘의 퀴즈' },
        { value: 'library', label: '문제 검색과 탐색' },
        { value: 'review', label: '다시 보기' },
        { value: 'code', label: '코드 연습' },
        ...(workspace.cardsAvailable()
          ? [
              { value: 'answer', label: '오늘의 한 정거장' },
              { value: 'today-at-work', label: '오늘 한 일로 연습' },
            ]
          : []),
        { value: 'notes', label: '요약노트' },
        { value: 'stories', label: '내 이야기' },
        { value: 'records', label: '기록' },
        { value: 'timer', label: '시간 연습' },
        { value: 'exit', label: '종료' },
      ],
      '종료'
    );
    if (!action || action === 'exit') return;
    if (action === 'notes') {
      await studyNoteList();
      continue;
    }
    try {
      await workspace.refresh();
      if (action === 'quiz' || action === 'answer' || action === 'today-at-work') {
        if (
          (await workspace.practice({
            answer: action !== 'quiz',
            topicId: action === 'today-at-work' ? action : undefined,
          })) === 'exit'
        )
          return;
      } else if (action === 'library' || action === 'review' || action === 'code') {
        if (
          (await library(workspace, action === 'review' ? '다시 보기' : action === 'code' ? '코드 작성' : '전체')) ===
          'exit'
        )
          return;
      } else if (action === 'recall') await blankRecall(workspace);
      else if (action === 'stories') await storyNotes(workspace);
      else if (action === 'records') await records(workspace.current(), workspace.history);
      else if ((await timer(workspace)) === 'exit') return;
    } catch (error) {
      if (error instanceof WorkspaceInterrupted) return;
      await screen(
        '연습을 이어갈 수 없어요',
        error instanceof Error ? error.message : '연결을 확인한 뒤 다시 시도해 주세요.'
      );
    }
  }
}

async function untilInterrupted(run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    if (!(error instanceof WorkspaceInterrupted)) throw error;
  }
}

export function runTerminalWorkspace(workspace: Workspace) {
  return untilInterrupted(() => workspaceLoop(workspace));
}

/** Notes need no login or server, so they open straight from the command line. */
export function runStudyNotes() {
  return untilInterrupted(studyNoteList);
}
