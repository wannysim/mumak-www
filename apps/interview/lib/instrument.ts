import { parse, type AnyNode, type Pattern } from 'acorn';
import { fullAncestor } from 'acorn-walk';

// Insert at AST boundaries, never rebuild user expressions or re-read member accesses.
export function instrument(code: string, free = false) {
  if (!code.trim() || code.length > 20000) throw new Error('코드는 1~20,000자로 입력하세요.');
  const tree = parse(code, { ecmaVersion: 'latest', locations: true, allowAwaitOutsideFunction: free });
  const scopes = new Map<AnyNode, Set<string>>();
  const names = new Set<string>();
  function bind(scope: AnyNode, node: Pattern) {
    let fields = scopes.get(scope);
    if (!fields) {
      fields = new Set();
      scopes.set(scope, fields);
    }
    switch (node.type) {
      case 'Identifier':
        fields.add(node.name);
        break;
      case 'AssignmentPattern':
        bind(scope, node.left);
        break;
      case 'RestElement':
        bind(scope, node.argument);
        break;
      case 'ArrayPattern':
        for (const child of node.elements) if (child) bind(scope, child);
        break;
      case 'ObjectPattern':
        for (const field of node.properties)
          bind(scope, field.type === 'RestElement' ? field.argument : (field.value as Pattern));
        break;
    }
  }
  fullAncestor(tree, (node, _, path) => {
    if (node.type === 'Identifier' && node.name === 'Proxy')
      throw new Error('Proxy는 관찰 중 동작이 바뀔 수 있어 추적을 지원하지 않아요.');
    if (node.type === 'Identifier') names.add(node.name);
    if (node.type === 'VariableDeclaration') {
      const scope = path.at(-2)!;
      for (const field of node.declarations) bind(scope, field.id);
    }
    if (
      node.type === 'FunctionDeclaration' ||
      node.type === 'FunctionExpression' ||
      node.type === 'ArrowFunctionExpression'
    ) {
      for (const p of node.params) bind(node, p);
    }
    if (node.type === 'CatchClause' && node.param) bind(node, node.param);
  });
  let hook = '__interviewStep';
  while (names.has(hook)) hook += '_';
  const edits = new Map<number, string>();
  let size = code.length;
  function insert(pos: number, value: string, first = false) {
    size += value.length;
    if (size > 400000) throw new Error('기록할 코드가 너무 복잡해요. 더 짧게 나눠 보세요.');
    const old = edits.get(pos) ?? '';
    edits.set(pos, first ? value + old : old + value);
  }
  fullAncestor(tree, (node, _, path) => {
    const parent = path.at(-2);
    if (!parent) return;
    function probe(kind: string, at: AnyNode = node) {
      const active = new Set<string>();
      for (let index = path.length - 1; index >= 0 && active.size < 12; index--) {
        const fields = scopes.get(path[index]!);
        if (fields)
          for (const field of fields) {
            active.add(field);
            if (active.size === 12) break;
          }
      }
      const reads = [...active].map(name => '[' + JSON.stringify(name) + ',()=>' + name + ']');
      return hook + '(' + at.loc!.start.line + ',"' + kind + '",[' + reads.join(',') + ']';
    }
    function observe(target: AnyNode, kind: string) {
      insert(target.start, probe(kind, target) + ',(', true);
      insert(target.end, '))');
    }
    if (node.type === 'ReturnStatement' && node.argument) observe(node.argument, '반환');
    if (
      node.type === 'IfStatement' ||
      node.type === 'WhileStatement' ||
      node.type === 'DoWhileStatement' ||
      node.type === 'ForStatement'
    ) {
      if (node.test) observe(node.test, '조건');
    }
    if (node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement')
      observe(node.body, '화살표 함수 반환');
    if (node.type === 'BlockStatement' && 'body' in parent && parent.body === node) {
      const fn =
        parent.type === 'FunctionDeclaration' ||
        parent.type === 'FunctionExpression' ||
        parent.type === 'ArrowFunctionExpression';
      const loop =
        parent.type === 'ForOfStatement' ||
        parent.type === 'ForInStatement' ||
        parent.type === 'ForStatement' ||
        parent.type === 'WhileStatement' ||
        parent.type === 'DoWhileStatement';
      if (fn || loop) {
        const first = node.body.find(s => !('directive' in s));
        insert(first?.start ?? node.end - 1, ';' + probe(fn ? '함수 진입' : '반복') + ');', true);
      }
    }
    if ((node.type === 'ExpressionStatement' && !('directive' in node)) || node.type === 'VariableDeclaration') {
      const listed = parent.type === 'Program' || parent.type === 'BlockStatement' || parent.type === 'SwitchCase';
      const single =
        (parent.type === 'IfStatement' ||
          parent.type === 'ForOfStatement' ||
          parent.type === 'ForInStatement' ||
          parent.type === 'ForStatement' ||
          parent.type === 'WhileStatement' ||
          parent.type === 'DoWhileStatement') &&
        node.type === 'ExpressionStatement';
      if (listed || single) {
        if (single) insert(node.start, '{', true);
        insert(
          node.end,
          ';' + probe(node.type === 'VariableDeclaration' ? '선언' : '실행') + ');' + (single ? '}' : '')
        );
      }
    }
  });
  let output = '',
    pos = 0;
  for (const [index, value] of [...edits].toSorted(([a], [b]) => a - b)) {
    output += code.slice(pos, index) + value;
    pos = index;
  }
  return { hook, code: output + code.slice(pos) };
}
