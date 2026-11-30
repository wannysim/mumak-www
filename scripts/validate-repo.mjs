#!/usr/bin/env node

/**
 * 저장소 메타데이터 드리프트 검증
 *
 * 앱 목록·E2E 포트처럼 여러 파일에 손으로 반복해 적는 사실이 실제 워크스페이스와
 * 어긋나면 실패한다. 앱을 지웠는데 문서·스킬·서브에이전트에 이름이 남거나(quant),
 * 새 앱이 codecov flag·문서 표에서 빠지는 일이 반복돼 CI에서 잡도록 만들었다.
 *
 * 정본:
 *   - 앱 목록: `apps/*` 중 package.json이 있는 디렉터리
 *   - E2E 포트: 각 앱 `playwright.config.ts`의 `port:`
 *
 * 검사:
 *   1. `.github/app-config/apps.yml`의 앱 목록 = 실제 앱 목록
 *   2. hasE2E 앱마다 playwright 포트가 있고 앱끼리 겹치지 않음
 *   3. 앱 package.json의 서버 스크립트(start·preview·serve로 시작)에 고정된 포트가 playwright 포트와 같음
 *   4. 루트 AGENTS.md의 E2E 포트 목록 = 실제 포트
 *   5. 루트 AGENTS.md·README.md 앱 표에 모든 앱이 있음
 *   6. test:ci가 있는 앱은 codecov.yml individual_flags에 있음
 *   7. 문서·AI 자산·워크플로에 존재하지 않는 `apps/<name>` 참조가 없음
 *   8. nested AGENTS.md가 있는 앱/패키지는 `@AGENTS.md`를 import하는 CLAUDE.md도 있음
 *
 * 사용법: node scripts/validate-repo.mjs (불일치 시 exit 1)
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { fileURLToPath } from 'url';

const ROOT_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const errors = [];

function read(path) {
  return readFileSync(join(ROOT_DIR, path), 'utf8');
}

function listWorkspaces(dir) {
  return readdirSync(join(ROOT_DIR, dir))
    .filter(name => existsSync(join(ROOT_DIR, dir, name, 'package.json')))
    .toSorted();
}

function diff(label, expected, actual) {
  const missing = expected.filter(x => !actual.includes(x));
  const extra = actual.filter(x => !expected.includes(x));
  if (missing.length) errors.push(`${label}: 누락 ${missing.join(', ')}`);
  if (extra.length) errors.push(`${label}: 존재하지 않는 항목 ${extra.join(', ')}`);
}

const apps = listWorkspaces('apps');
const packages = listWorkspaces('packages');

// 1. apps.yml
const appsYml = read('.github/app-config/apps.yml');
const registered = [...appsYml.matchAll(/^\s*-\s*app:\s*(\S+)/gm)].map(m => m[1]);
diff('.github/app-config/apps.yml 앱 목록', apps, registered);

const e2eApps = [];
for (const block of appsYml.split(/^\s*-\s*app:/m).slice(1)) {
  const name = block.trim().split(/\s/)[0];
  if (/hasE2E:\s*true/.test(block)) e2eApps.push(name);
}

// 2–3. 포트
const ports = new Map();
for (const app of apps) {
  const configPath = `apps/${app}/playwright.config.ts`;
  if (!existsSync(join(ROOT_DIR, configPath))) {
    if (e2eApps.includes(app)) errors.push(`${configPath}: hasE2E 앱인데 파일이 없음`);
    continue;
  }
  const match = read(configPath).match(/\bport:\s*(\d+)/);
  if (!match) {
    errors.push(`${configPath}: port 선언을 찾지 못함`);
    continue;
  }
  const port = Number(match[1]);
  const owner = [...ports].find(([, p]) => p === port)?.[0];
  if (owner) errors.push(`E2E 포트 ${port} 중복: ${owner}, ${app}`);
  ports.set(app, port);

  const scripts = JSON.parse(read(`apps/${app}/package.json`)).scripts ?? {};
  // E2E/프로덕션 서버를 띄우는 스크립트만 본다(storybook 등 다른 개발 서버 포트는 무관).
  const serverScripts = Object.entries(scripts).filter(([name]) => /^(start|preview|serve)/.test(name));
  for (const [name, command] of serverScripts) {
    for (const [, fixed] of command.matchAll(/--(?:port|listen)[\s=](\d+)/g)) {
      if (Number(fixed) !== port) {
        errors.push(`apps/${app}/package.json "${name}": 포트 ${fixed} ≠ playwright 포트 ${port}`);
      }
    }
  }
}

// 4–5. 루트 문서
const agents = read('AGENTS.md');
const portLine = agents.split('\n').find(line => line.includes('현재 E2E 포트'));
if (!portLine) {
  errors.push('AGENTS.md: "현재 E2E 포트" 줄을 찾지 못함');
} else {
  const documented = new Map([...portLine.matchAll(/`([a-z0-9-]+):\s*(\d+)`/g)].map(m => [m[1], Number(m[2])]));
  diff('AGENTS.md E2E 포트 목록', [...ports.keys()].toSorted(), [...documented.keys()].toSorted());
  for (const [app, port] of ports) {
    if (documented.has(app) && documented.get(app) !== port) {
      errors.push(`AGENTS.md E2E 포트: ${app}는 ${documented.get(app)}로 적혀 있으나 실제 ${port}`);
    }
  }
}

for (const doc of ['AGENTS.md', 'README.md']) {
  const text = read(doc);
  const tabled = apps.filter(app => new RegExp(`^\\|\\s*\`apps/${app}\``, 'm').test(text));
  diff(`${doc} 앱 표`, apps, tabled);
}

// 6. codecov
const codecov = read('codecov.yml');
const flagSection = codecov.split(/^\s*individual_flags:/m)[1]?.split(/^\S/m)[0] ?? '';
const flags = [...flagSection.matchAll(/-\s*name:\s*(\S+)/g)].map(m => m[1]);
const testedApps = apps.filter(app => JSON.parse(read(`apps/${app}/package.json`)).scripts?.['test:ci']);
const missingFlags = testedApps.filter(app => !flags.includes(app));
if (missingFlags.length) errors.push(`codecov.yml individual_flags 누락: ${missingFlags.join(', ')}`);

// 7. 존재하지 않는 앱 참조
const PLACEHOLDERS = new Set(['app', 'name', 'package-name']);
const isAppName = token => /^[a-z0-9][a-z0-9-]*$/.test(token) && !PLACEHOLDERS.has(token);

function* walk(dir, exts) {
  const abs = join(ROOT_DIR, dir);
  if (!existsSync(abs)) return;
  for (const entry of readdirSync(abs)) {
    const path = join(dir, entry);
    if (entry === 'node_modules') continue;
    const stat = statSync(join(ROOT_DIR, path));
    if (stat.isDirectory()) yield* walk(path, exts);
    else if (exts.some(ext => entry.endsWith(ext))) yield path;
  }
}

const referenceFiles = [
  'AGENTS.md',
  'README.md',
  'CLAUDE.md',
  ...[...apps.map(a => `apps/${a}`), ...packages.map(p => `packages/${p}`)].flatMap(dir =>
    ['AGENTS.md', 'CLAUDE.md'].map(f => `${dir}/${f}`)
  ),
  ...walk('.ai', ['.md']),
  ...walk('.github', ['.yml', '.yaml']),
].filter(path => existsSync(join(ROOT_DIR, path)));

for (const file of referenceFiles) {
  const text = read(file);
  const referenced = new Set();
  for (const [, token] of text.matchAll(/\bapps\/([a-z0-9][a-z0-9-]*)/g)) referenced.add(token);
  for (const [, list] of text.matchAll(/\bapps\/\{([^}]+)\}/g)) {
    for (const token of list.split(',')) referenced.add(token.trim());
  }
  const unknown = [...referenced].filter(token => isAppName(token) && !apps.includes(token));
  if (unknown.length)
    errors.push(`${relative(ROOT_DIR, join(ROOT_DIR, file))}: 존재하지 않는 앱 참조 ${unknown.join(', ')}`);
}

// 8. nested CLAUDE.md
for (const dir of [...apps.map(a => `apps/${a}`), ...packages.map(p => `packages/${p}`)]) {
  if (!existsSync(join(ROOT_DIR, dir, 'AGENTS.md'))) continue;
  const claude = join(ROOT_DIR, dir, 'CLAUDE.md');
  if (!existsSync(claude) || !readFileSync(claude, 'utf8').includes('@AGENTS.md')) {
    errors.push(`${dir}/CLAUDE.md: AGENTS.md가 있는데 \`@AGENTS.md\`를 import하는 CLAUDE.md가 없음`);
  }
}

if (errors.length) {
  console.error(`저장소 메타데이터 드리프트 ${errors.length}건:`);
  for (const error of errors) console.error(`  - ${error}`);
  console.error('\n정본은 apps/* 디렉터리와 각 앱 playwright.config.ts의 port다. 문서·설정을 그쪽에 맞춘다.');
  process.exit(1);
}

console.log(`저장소 메타데이터 검증 통과 (앱 ${apps.length}개, 참조 파일 ${referenceFiles.length}개).`);
