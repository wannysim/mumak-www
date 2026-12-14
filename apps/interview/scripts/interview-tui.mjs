import { createJiti } from 'jiti';
import { fileURLToPath } from 'node:url';

const jiti = createJiti(import.meta.url, {
  alias: { '@': fileURLToPath(new URL('..', import.meta.url)) },
});

const { main } = await jiti.import('./interview-tui.ts');
try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : '면접 연습을 시작할 수 없어요.');
  process.exitCode = 1;
}
