/** 애니메이션이 프레임마다 다시 하는 일. main은 메인 스레드에서, 그 뒤의 Composite는 합성 스레드에서 돈다. */
const LANES = [
  {
    property: 'left',
    main: 'Layout → Paint',
    animation: 'animate-[render-pipeline-left_2s_linear_infinite_alternate]',
  },
  { property: 'transform', animation: 'animate-[render-pipeline-transform_2s_linear_infinite_alternate]' },
];

/** ms 동안 메인 스레드를 놓지 않는다. 그동안 이 탭의 JS, Layout, Paint는 모두 기다린다. */
function blockMainThread(ms: number) {
  const end = performance.now() + ms;
  while (performance.now() < end);
}

export { blockMainThread, LANES };
