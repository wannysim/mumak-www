/** set 호출 하나. 값은 호출할 때 이미 계산돼 있고, 함수는 렌더할 때 계산한다. */
type Update = { type: 'value'; value: number } | { type: 'updater' };

const STEP = 5;

/** 다음 렌더에서 큐를 앞에서부터 적용하며 나온 값들. 마지막 값이 새 state다. */
function applyQueue(count: number, queue: Update[]): number[] {
  const results: number[] = [];
  for (const update of queue) {
    results.push(update.type === 'value' ? update.value : (results.at(-1) ?? count) + 1);
  }
  return results;
}

export { applyQueue, STEP, type Update };
