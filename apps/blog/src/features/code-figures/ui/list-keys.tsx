'use client';

import { CircleX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';

import { Button } from '@mumak/ui/components/button';
import { Input } from '@mumak/ui/components/input';
import { cn } from '@mumak/ui/lib/utils';

import { EDITS, TODOS, type Edit, type Todo } from '../lib/list-keys';

interface ListKeysProps {
  /** 노트의 설명 문장. Obsidian처럼 컴포넌트를 그리지 못하는 곳에서도 이 문장은 남는다. */
  children?: React.ReactNode;
}

function TodoRow({ todo, rowKey }: { todo: Todo; rowKey: string | number }) {
  const t = useTranslations('listKeys');
  const strayId = React.useId();
  // 메모를 적은 할 일. key가 같으면 React가 줄을 다시 쓰므로 이 state도 입력칸의 글자와 함께 남는다.
  // defaultValue를 todo로 정하면 안 된다. 서버가 그린 입력칸은 손대기 전까지 바뀐 defaultValue를 따라간다.
  const [owner, setOwner] = React.useState(todo);
  const isStray = owner !== todo;

  return (
    <li>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm">{t(`name.${todo}`)}</span>
        <span className="font-mono text-xs text-muted-foreground">{`key ${rowKey}`}</span>
      </div>
      <Input
        aria-label={t('memoLabel', { name: t(`name.${todo}`) })}
        aria-describedby={isStray ? strayId : undefined}
        autoComplete="off"
        defaultValue={t(`memo.${owner}`)}
        onChange={() => setOwner(todo)}
        className={cn('mt-1 h-11', isStray && 'border-destructive-foreground')}
      />
      <p id={strayId} className="mt-1 flex min-h-4 items-center gap-1 text-xs text-destructive-foreground">
        {isStray ? (
          <>
            <CircleX aria-hidden="true" className="size-3 shrink-0" />
            {t('stray', { name: t(`name.${owner}`) })}
          </>
        ) : null}
      </p>
    </li>
  );
}

interface TodoListProps {
  title: string;
  todos: Todo[];
  toKey: (todo: Todo, index: number) => string | number;
}

function TodoList({ title, todos, toKey }: TodoListProps) {
  return (
    <div className="min-w-0 rounded-md border border-border p-2">
      <p className="font-mono text-xs font-medium">{title}</p>
      <ul aria-label={title} className="mt-2 space-y-3">
        {todos.map((todo, i) => (
          <TodoRow key={toKey(todo, i)} rowKey={toKey(todo, i)} todo={todo} />
        ))}
      </ul>
    </div>
  );
}

function ListKeys({ children }: ListKeysProps) {
  const t = useTranslations('listKeys');
  const [todos, setTodos] = React.useState(TODOS);
  const [lastEdit, setLastEdit] = React.useState<Edit>();
  const [round, setRound] = React.useState(0);
  const isDone = todos.length === 1;

  const edit = (name: Edit) => {
    if (isDone) return;
    setTodos(EDITS[name]);
    setLastEdit(name);
  };
  const reset = () => {
    setTodos(TODOS);
    setLastEdit(undefined);
    setRound(round + 1);
  };

  return (
    <figure data-slot="list-keys" className="not-prose my-6 rounded-lg border border-border p-4">
      {children ? <figcaption className="mb-3 text-sm text-muted-foreground">{children}</figcaption> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          aria-disabled={isDone}
          onClick={() => edit('removeFirst')}
          className="h-11 px-3 aria-disabled:opacity-50"
        >
          {t('removeFirst')}
        </Button>
        <Button
          variant="outline"
          aria-disabled={isDone}
          onClick={() => edit('reverse')}
          className="h-11 px-3 aria-disabled:opacity-50"
        >
          {t('reverse')}
        </Button>
        <Button variant="outline" onClick={reset} className="h-11 px-3">
          {t('reset')}
        </Button>
      </div>
      <p aria-live="polite" className="mt-3 min-h-16 text-sm sm:min-h-10">
        {t(`why.${lastEdit ?? 'start'}`)}
      </p>

      {/* 두 목록은 key만 다르다. 처음부터 다시 할 때만 새로 마운트해 메모를 되돌린다. */}
      <div key={round} className="mt-3 grid min-h-83 grid-cols-2 gap-2">
        <TodoList title="key={i}" todos={todos} toKey={(_, i) => i} />
        <TodoList title="key={todo.id}" todos={todos} toKey={todo => todo} />
      </div>
    </figure>
  );
}

export { ListKeys };
