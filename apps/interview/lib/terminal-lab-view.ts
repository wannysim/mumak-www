import { paint, text, truncate, widthOf, wrap, type Frame } from 'tui';

import { labDetail } from '@/lib/lab/history';
import { present, type Replay, type Session } from '@/lib/lab/model';
import { drawTerminalHints, hoverStyle, type TerminalPointer, type TerminalHint } from '@/lib/terminal-hints';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { terminalPalette as colors } from '@/lib/terminal-theme';
import { safeTerminalText } from '@/lib/terminal-workspace-ui';

type Tone = keyof typeof colors;
type Row = {
  value: string;
  tone: Tone;
  key?: string;
  highlight?: boolean;
  range?: { x: number; value: string };
  buttons?: { key: string; label: string }[];
};

function column(width: number) {
  const rows: Row[] = [];
  function add(value: string, tone: Tone = 'text', key?: string, highlight = false) {
    for (const line of safeTerminalText(value).split('\n'))
      for (const part of line ? wrap(line, width) : ['']) rows.push({ value: part, tone, key, highlight });
  }
  return { rows, add, width };
}

// Keep the comment marker with its explanation and indent long callbacks under the call.
export function eventLines(statement: string, width: number, prefix = '') {
  const comment = statement.indexOf(' // ');
  if (comment < 0 || widthOf(prefix + statement) <= width) return [prefix + statement];
  const code = statement.slice(0, comment);
  const indent = ' '.repeat(widthOf(prefix));
  const arrow = code.indexOf('=> ') + 2;
  const lines =
    arrow > 1 && widthOf(prefix + code) > width
      ? [prefix + code.slice(0, arrow), indent + '  ' + code.slice(arrow + 1)]
      : [prefix + code];
  return [...lines, indent + statement.slice(comment + 1)];
}

export function drawLab(
  frame: Frame,
  pointer: TerminalPointer,
  session: Session,
  replay: Replay | undefined,
  original: boolean,
  offset: number,
  help: boolean,
  focus?: 'a' | 'm',
  history?: LabHistory
) {
  const { columns, rows } = frame.rect;
  const width = Math.max(1, columns - 2);
  const record = history?.labs[session.id];
  const marked = !!record?.mark?.on;
  const compact = columns < 60 || rows < 20;
  const wide = columns >= 76;
  const model = present(session);
  const comparing = !help && !replay && model.canCompare;
  const { position, steps } = replay ?? session;
  const step = steps[position - 1],
    previous = steps[position - 2];
  const done = position > 0 && position === steps.length;
  paint(frame, frame.rect, { bg: colors.background, fg: colors.text });
  const hints: TerminalHint[] = help
    ? [
        ['?', '닫기'],
        ['↑/↓', '스크롤'],
        ['Esc', '돌아가기'],
      ]
    : [['Enter', session.error && !replay ? '조건 수정' : done ? '다시' : replay ? '다음' : model.next]];
  if (!help) {
    if (step) hints.push(['←', '이전']);
    if (!replay) {
      if (!compact) hints.push(!step ? ['G', '예측'] : done ? ['M', '답변'] : ['V', '다른 조건']);
      if (step && model.events) hints.push(['B', '예제 선택']);
      if (record?.last && done) hints.push(['U', marked ? '표시 해제' : '이해했어요']);
      hints.push(['Tab', '조작']);
    }
    hints.push(['↑/↓', comparing ? '예제' : compact ? '이동' : '스크롤']);
    if (comparing) hints.push(['PgUp/PgDn', '스크롤']);
    hints.push(['?', '도움말'], ['Esc', '뒤로']);
  }
  const footer = drawTerminalHints(frame, hints, 1, pointer);
  const count = position + '/' + steps.length;
  const title = help ? '실험 도움말' : replay ? 'JavaScript · 실행 기록' : model.title;
  const stage = step ? (done ? '결과' : '관찰') : '예측';
  const header =
    (compact || help ? title : stage + '   /   ' + title) +
    (history && !replay && !compact ? '  ·  ' + labDetail(record) : '');
  text(frame, 1, 0, truncate(header, Math.max(1, width - count.length - 1)), frame.theme.heading);
  text(frame, Math.max(1, columns - 1 - count.length), 0, count, frame.theme.primary);
  const filled = steps.length ? Math.round((width * position) / steps.length) : 0;
  text(frame, 1, 1, '━'.repeat(filled), frame.theme.primary);
  text(frame, 1 + filled, 1, '─'.repeat(width - filled), frame.theme.border);

  const body = column(width);
  const { add } = body;
  // Side-by-side panes share a scroll offset. Stacking them keeps every line reachable in narrow terminals.
  const pairs = new Map<number, { right: Row; split: number }>();
  function pair(left: ReturnType<typeof column>, right: ReturnType<typeof column>) {
    if (!wide) {
      body.rows.push(...left.rows, ...right.rows);
      return;
    }
    const height = Math.max(left.rows.length, right.rows.length);
    for (let i = 0; i < height; i++) {
      const other = right.rows[i] ?? { value: '', tone: 'muted' };
      pairs.set(body.rows.length, { right: other, split: left.width + 3 });
      body.rows.push(left.rows[i] ?? { value: '', tone: 'muted' });
    }
  }
  const preferred = model.react ? 45 : model.events ? Math.min(53, width - 31) : 0;
  const left = column(wide ? Math.max(preferred, Math.floor((width - 3) / 2)) : width);
  const right = column(wide ? width - left.width - 3 : width);
  function code(col: typeof body) {
    col.add(compact ? '클릭 한 번에 실행할 호출' : '핸들러 코드', 'muted');
    if (compact && model.react) {
      const start = col.rows.length;
      const calls = model.react.code;
      [...calls, 'console.log(count)'].forEach((call, i) => {
        const on = step?.line === i + 3;
        col.add(
          (on ? '▸' : ' ') + (i === calls.length ? '  ' : i + 1 + ' ') + call,
          on ? 'review' : 'text',
          undefined,
          on
        );
      });
      return start;
    }
    let start = 0;
    model.code?.split('\n').forEach((line, i) => {
      if (i === 2) start = col.rows.length;
      const on = step?.line === i + 1;
      col.add((on ? '▸ ' : '  ') + String(i + 1).padStart(2) + '  ' + line, on ? 'review' : 'text', undefined, on);
    });
    return start;
  }
  function events(col: typeof body, active?: number) {
    if (!compact) col.add('실행 코드', 'muted');
    const digits = String(model.events?.length ?? 0).length;
    model.events?.forEach((event, i) => {
      const on = i + 1 === active;
      const prefix = col.width < 36 ? '' : (on ? '▸ ' : '  ') + String(i + 1).padStart(digits) + '  ';
      for (const line of eventLines(event, col.width, prefix)) {
        col.add(line, line.trimStart().startsWith('//') ? 'muted' : on ? 'review' : 'text', undefined, on);
      }
    });
  }
  function controls(col: typeof body) {
    col.add('조건 바꾸기   ·   Tab 조작', 'muted', 'tab');
    for (const c of model.controls) col.add(c.key.toUpperCase() + '  ' + c.label, 'route', c.key);
    col.add('B  예제 선택', 'route', 'b');
    col.add('I  입력 직접 수정', 'route', 'i');
  }
  if (help) {
    add('단계 이동', 'route');
    add('Enter / →   다음 단계     ←   이전 단계');
    if (!replay && model.canCompare) add('시작 화면에서 ↑ ↓로 예제를 바꾸고 Enter로 실행해요.');
    add('실행 중 ↑ ↓   한 줄 스크롤     PgUp / PgDn   한 화면 이동');
    if (!replay) {
      add('');
      if (history) {
        add(labDetail(record) + ' · ' + history.status, 'review');
        add('U   이해했어요 표시 / 해제 · 표시 후에도 계속 복습할 수 있어요.');
      }
      add('조작 메뉴', 'route');
      add('Tab으로 열고 ↑ ↓로 선택한 뒤 Enter로 실행해요.');
      add('G   결과 예측 (선택)     I   입력 수정     Ctrl+S   적용');
      add('R   기본값 복원     V   다음 예제     B   예제 선택');
      add('[ / ]   관련 원리     O   원래 실험으로');
      add('M   면접 답변 작성     A   답변 예시 (완료 후)');
      add('');
      controls(body);
    }
  } else if (!step) {
    if (session.error) {
      add('입력을 확인해 주세요', 'review');
      add(session.error);
      add('Enter  조건 수정', 'route', 'i', true);
      add('R  기본값 복원', 'route', 'r');
    }
    add(model.question, 'review');
    add(session.prediction ? '내 예측   ' + session.prediction + '   ·   G 수정' : 'G  결과 예측 (선택)', 'route', 'g');
    if (!compact) add('');
    if (comparing) {
      add('예제 비교  ·  ↑/↓ 또는 번호', 'muted');
      const split = wide && model.events ? Math.ceil(model.examples.length / 2) : 0;
      const first = split ? column(left.width) : body;
      const second = split ? column(right.width) : body;
      model.examples.forEach(({ value, label }, i) => {
        const on = session.input === value;
        const key = String(i + 1);
        const pane = i < split ? first : second;
        pane.add((on ? '▸ ' : '  ') + key + '  ' + label, on ? 'route' : 'text', key, on);
      });
      if (split) pair(first, second);
      if (!compact) add('');
    }
    if (model.react) {
      const countButton = { key: 'count', label: '[count ' + model.react.count + ']' };
      const deltaButton = { key: 'delta', label: '[증가량 +' + model.react.amount + ']' };
      if (widthOf(countButton.label + '  ' + deltaButton.label) <= left.width) {
        left.rows.push({ value: '', tone: 'route', buttons: [countButton, deltaButton] });
      } else {
        for (const button of [countButton, deltaButton]) left.add(button.label, 'route', button.key);
      }
      code(left);
    } else if (model.events) {
      events(left);
    } else {
      left.add('실험 입력', 'muted');
      left.add(session.input, 'text', undefined, true);
      left.add(model.label, 'muted');
    }
    controls(right);
    pair(left, right);
    if (model.react) {
      if (!compact) add('');
      add(model.prompt.slice(model.question.length).trim(), 'muted');
    }
  } else {
    const visual = step.diagram;
    const action = visual?.kind === 'lanes' ? eventLines(step.action, width).join('\n') : step.action;
    add(action, 'review', undefined, true);
    if (visual?.kind === 'queue') {
      add(step.state.split('\n')[0]!, 'route');
      if (!compact) add('');
      const queue = wide ? right : left;
      queue.add('업데이트 큐  ·  ' + visual.entries.length + '개', 'muted');
      const firstCall = wide ? code(left) : 0;
      while (queue.rows.length < firstCall) queue.add('');
      if (!visual.entries.length) queue.add('아직 예약된 변경이 없어요.');
      visual.entries.forEach((entry, i) => {
        const current = i === visual.active;
        const row = queue.rows.length;
        queue.add(
          (current ? '▸ ' : '  ') +
            (i + 1) +
            '  ' +
            (model.react?.calls[i]?.startsWith('p') ? '누적  ' : '교체  ') +
            entry,
          current ? 'review' : 'text',
          undefined,
          current
        );
        // Every call fits the code pane. Reserve matching rows for wrapped queue values.
        if (wide) {
          for (let y = row + 1; y < queue.rows.length; y++) left.rows.splice(y, 0, { value: '', tone: 'text' });
        }
      });
      pair(left, right);
    } else if (visual?.kind === 'lanes') {
      const prior = previous?.diagram;
      const lanes = wide ? right : body;
      if (wide) {
        events(left, step.line);
        lanes.add('실행 상태', 'muted');
      }
      visual.lanes.forEach(([label, values], i) => {
        const changed = prior?.kind === 'lanes' && prior.lanes[i]?.[1].join() !== values.join();
        const pad = ' '.repeat(Math.max(1, 15 - widthOf(label)));
        lanes.add(
          (changed ? '▸ ' : '  ') + label + pad + (values.length ? values.join(' → ') : '—'),
          changed ? 'route' : 'text',
          undefined,
          changed
        );
      });
      if (wide) pair(left, right);
    } else if (visual?.kind === 'range') {
      const { values, left: start, right: end } = visual;
      const size = Math.max(...values.map(value => String(value).length), 2);
      const perRow = Math.max(1, Math.floor(width / (size + 3)));
      for (let base = 0; base < values.length; base += perRow) {
        let indices = '',
          cells = '';
        values.slice(base, base + perRow).forEach((value, j) => {
          const i = base + j;
          indices += ' ' + String(i).padStart(size) + '  ';
          const content = String(value).padStart(size);
          cells += i >= start && i <= end ? '[' + content + '] ' : ' ' + content + '  ';
        });
        add(indices, 'muted');
        const x = Math.max(0, start - base) * (size + 3);
        const value = cells.slice(x, Math.max(0, end + 1 - base) * (size + 3)).trimEnd();
        body.rows.push({ value: cells, tone: 'muted', range: { x, value } });
      }
      add(step.state);
    } else {
      left.add('현재 값', 'route');
      left.add(step.state, 'text', undefined, true);
      if (previous) {
        right.add('이전 값', 'muted');
        right.add(previous.state === step.state ? '변화 없음' : previous.state, 'muted');
      }
      pair(left, right);
    }
    if (!compact) {
      add('');
      add('왜 이렇게 될까요?', 'route');
    }
    add(step.why);
    if (done && !replay) {
      add('');
      add(model.feedback!, 'route', undefined, true);
      if (history) add(marked ? 'U  이해했어요 표시함 · 해제' : 'U  이해했어요', 'route', 'u');
      add(model.rule!);
      add('');
      add(model.reflect!, 'review');
      add('M  ' + model.explanationLabel, 'route', 'm');
      if (session.explanation) add(session.explanation);
      else if (record?.memo?.text) add('지난 답변 · ' + record.memo.text, 'muted');
      add('A  ' + model.revealLabel, 'route', 'a');
      if (model.example) add(model.example);
      if (model.react) {
        const next = model.controls.find(c => c.key === 'n');
        if (next) add('N  ' + next.label, 'route', next.key);
        else add('다음 클릭은 count 입력 범위를 벗어나요. Tab에서 count를 조정하세요.', 'review');
      }
    } else if (!replay) {
      if (!compact && !wide) add('');
      if (model.react && !wide) code(body);
      else if (!model.react && !model.events) add('입력   ' + session.input, 'muted');
      if (session.prediction) add('내 예측   ' + session.prediction, 'muted');
    }
  }
  if (!help && step && !compact && !step.diagram && !done && position > 1) {
    add('');
    add('실행 이력  ·  클릭해서 이동', 'muted');
    const first = Math.max(0, position - 4);
    steps.slice(first, position).forEach((entry, i) => {
      const index = first + i + 1;
      add(
        (index === position ? '▸ ' : '  ') +
          index +
          '  ' +
          truncate(safeTerminalText(entry.action.split('\n')[0]!), width - 8),
        index === position ? 'route' : 'muted',
        'step' + index
      );
    });
  }
  if (!help && !replay) {
    if (!compact) add('');
    if (original) add('O  원래 실험으로', 'route', 'o');
    if (model.previous) add('[  이전 원리 · ' + model.previous.title, 'muted', '[');
    if (model.nextLesson) add(']  다음 원리 · ' + model.nextLesson.title, 'muted', ']');
  }
  const page = Math.max(1, footer - 2);
  const limit = Math.max(0, body.rows.length - page);
  if (focus) offset = Math.max(0, body.rows.findIndex(row => row.key === focus) - 1);
  offset = Math.min(limit, offset);
  function draw(row: Row, x: number, y: number, size: number) {
    if (row.buttons) {
      for (const { key, label } of row.buttons) {
        const on = pointer.register(key, x, y, widthOf(label));
        text(frame, x, y, label, on ? hoverStyle : frame.theme.primary);
        x += widthOf(label) + 2;
      }
      return;
    }
    if (row.key && pointer.register(row.key, x, y, size)) {
      paint(frame, { x, y, columns: size, rows: 1 }, hoverStyle);
      text(frame, x, y, row.value, hoverStyle);
      return;
    }
    const bg = row.highlight ? colors.panel : colors.background;
    if (row.highlight) paint(frame, { x, y, columns: size, rows: 1 }, { bg });
    text(frame, x, y, row.value, { bg, fg: colors[row.tone], bold: row.tone === 'route' || row.tone === 'review' });
    if (row.range?.value) text(frame, x + row.range.x, y, row.range.value, frame.theme.highlight);
  }
  body.rows.slice(offset, offset + page).forEach((row, i) => {
    const other = pairs.get(i + offset);
    const y = i + 2;
    draw(row, 1, y, other ? left.width : width);
    if (other) {
      text(frame, other.split - 1, y, '│', frame.theme.border);
      draw(other.right, 1 + other.split, y, right.width);
    }
  });
  if (limit) {
    const thumb = Math.max(1, Math.floor((page * page) / body.rows.length));
    const first = Math.round((offset / limit) * (page - thumb));
    for (let i = 0; i < page; i++)
      text(frame, columns - 1, i + 2, i >= first && i < first + thumb ? '┃' : '│', frame.theme.muted);
  }
  return { offset, limit, page };
}
