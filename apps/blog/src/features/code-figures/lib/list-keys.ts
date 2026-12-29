type Todo = 'milk' | 'clean' | 'run';

const TODOS: Todo[] = ['milk', 'clean', 'run'];

const EDITS = {
  removeFirst: (todos: Todo[]) => todos.slice(1),
  reverse: (todos: Todo[]) => todos.toReversed(),
};

type Edit = keyof typeof EDITS;

export { EDITS, TODOS };
export type { Edit, Todo };
