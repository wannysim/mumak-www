# AGENTS.md

이 저장소에서 작업하는 모든 AI 코딩 에이전트(Cursor · Codex · Claude Code · Aider · Zed · Copilot · Gemini CLI · Windsurf 등)가 공통으로 참조하는 단일 진입점.

- 공식 표준: [agents.md](https://agents.md/) (Linux Foundation · Agentic AI Foundation)
- Claude Code는 루트 `CLAUDE.md`가 이 파일을 `@import`해서 동일한 내용을 읽는다.
- 하위 디렉터리(`apps/*`, `packages/*`)에 `AGENTS.md`가 있으면 **가장 가까운 것**이 우선한다 (nested AGENTS.md).

---

## 리포지토리 자산 구조

| 위치                                        | 역할                                                              | 공유 대상                     |
| ------------------------------------------- | ----------------------------------------------------------------- | ----------------------------- |
| `AGENTS.md` (루트 · 현재 파일)              | 모든 에이전트 공통 규칙                                           | Cursor, Codex, Aider, Zed, …  |
| `apps/*/AGENTS.md`, `packages/*/AGENTS.md`  | 해당 패키지/앱에 국한된 규칙 (nested)                             | 동일. 가장 가까운 파일이 우선 |
| `CLAUDE.md` (루트)                          | `@AGENTS.md` 한 줄 어댑터 + Claude Code 전용 섹션                 | Claude Code                   |
| `.ai/skills/*/SKILL.md`                     | 프로젝트 공유 스킬 (실체)                                         | Cursor · Codex · Claude Code  |
| `.ai/agents/*.md`                           | 프로젝트 특화 서브에이전트 (실체)                                 | Cursor · Claude Code          |
| `.agents/skills → ../.ai/skills` (symlink)  | Codex가 프로젝트 스킬을 읽는 표준 경로                            | Codex                         |
| `.cursor/skills → ../.ai/skills` (symlink)  | Cursor가 스킬을 읽는 경로                                         | Cursor                        |
| `.cursor/agents → ../.ai/agents` (symlink)  | Cursor가 서브에이전트를 읽는 경로                                 | Cursor                        |
| `.claude/skills → ../.ai/skills` (symlink)  | Claude Code가 Agent Skills를 읽는 경로                            | Claude Code                   |
| `.claude/agents → ../.ai/agents` (symlink)  | Claude Code가 서브에이전트를 읽는 경로                            | Claude Code                   |
| `.cursor/hooks.json`, `.cursor/hooks/*.mjs` | edit-reminder / shell-guard 훅 (Cursor 전용 기능, 대응 표준 없음) | Cursor                        |
| `.cursor/mcp.json`                          | Cursor MCP 서버 설정                                              | Cursor                        |
| `.mcp.json`                                 | Claude Code 프로젝트 MCP 서버 설정 (PC마다 첫 세션에서 승인)      | Claude Code                   |
| `.codex/config.toml`                        | Codex 프로젝트 MCP 서버 설정 (신뢰한 프로젝트에서만 로드)         | Codex                         |
| `~/.ai-skills/{skills,agents}`              | 개발자 개인 user-level 자산 (전 프로젝트 공통)                    | Cursor · Codex · Claude Code  |

### 규칙

- **스킬·서브에이전트의 단일 소스는 `.ai/`**. `.agents/`·`.cursor/`·`.claude/` 하위는 symlink이므로 직접 수정하지 말 것.
- Codex용 `.codex/agents/*.toml` 복사본은 커밋하지 않는다. Codex에서는 필요한 역할의 `.ai/agents/*.md`를 읽어 generic subagent에 전달한다.
- **동일 이름의 스킬이 user(`~/.ai-skills`)와 project(`.ai/`) 양쪽에 있으면 project 버전이 우선**.
- **외부에서 가져온(벤더링) 스킬은 `skills-lock.json`에 등재한다.** 현재 `shadcn`, `emil-design-eng`, `reverse-engineer-anything` 3개. `pnpm validate:skills`가 내용 해시를 대조하고 CI `Quality (root only)` 잡에서 돈다. 의도해서 고쳤다면 `pnpm validate:skills:write`로 해시를 갱신하고 무엇을 왜 바꿨는지 그 항목의 `localChanges`에 남긴다. 해시 정의는 `scripts/validate-skills.mjs` 상단 주석에 있다.
- **공통 규칙은 이 파일(또는 nested `AGENTS.md`)에만 적는다.** `.cursor/rules/*.mdc`에 복제하지 않는다. (nested `AGENTS.md` + path-scoped frontmatter로 대체)
- 새 AI provider 도입 시: 해당 provider가 `AGENTS.md`를 읽는지 먼저 확인하고, 못 읽으면 포인터 파일만 추가한다.

### 자주 쓰이는 스킬

- `ci-preflight` — `check-types → lint → format:check → test:ci` 로컬 검증 순서
- `turborepo` — Turborepo 필터 문법, 캐시 관리
- `shadcn` — shadcn/ui 컴포넌트 설치·커스터마이즈
- `react-component-generator` — 새 컴포넌트 스캐폴딩
- `release` — Git Flow 기반 버전 관리
- `emil-design-eng` — 애니메이션·UI 폴리시 구현 가이드 (easing/duration/GPU/a11y, [emilkowalski/skills](https://github.com/emilkowalski/skills) 벤더링. 이 저장소에 모션 라이브러리가 없어 Framer Motion 절은 제거됨)
- `reverse-engineer-anything` — 배포된 바이너리·JS 번들·앱을 REA MCP(`rea`)로 분석 ([morluto/rea](https://github.com/morluto/rea), `rea-agents` npm 패키지의 skill 벤더링). 버전을 올릴 때는 skill, `.mcp.json`, `.codex/config.toml`의 `rea-agents@<version>`과 `skills-lock.json`을 함께 바꾼다. Node `^24.22.1` 이상이 필요하다(`.nvmrc` 충족)

테스트 작성 규칙은 이 파일의 "테스트 작성 규칙" 절이 정본이다. 모션 코드 리뷰(`review-animations`)·리팩토링(`frontend-refactor`)·성능 진단은 user-level `~/.ai-skills` 스킬을 쓴다 (2026-09-22 프로젝트 사본 정리).

### 서브에이전트 (위임용)

- `verifier` — 완료 주장과 실제 검증 사이의 누락 점검 (구현 완료 후)
- `debugger` — 실패 로그가 길거나 원인이 불명확한 에러의 근본 원인 분석
- `design-reviewer` — `apps/blog` Blog/Garden UI 변경의 디자인 리뷰 (`validate:design` 선행 후 정보구조·shared primitive·token·a11y·반응형·i18n 판단)

---

## 프로젝트 개요

Turborepo 기반 모노레포. 공유 패키지는 `packages/`, 앱은 `apps/`에 위치.

| 패키지                     | 용도                                             |
| -------------------------- | ------------------------------------------------ |
| `@mumak/ui`                | shadcn/ui 기반 공유 컴포넌트 (웹 전용)           |
| `@mumak/shared`            | 플랫폼 무관 공유 로직 (hooks, utils, types, api) |
| `@mumak/typescript-config` | TypeScript 설정                                  |
| `@mumak/playwright-config` | 앱 공통 Playwright 설정 팩토리                   |

| 앱                  | 설명                                    |
| ------------------- | --------------------------------------- |
| `apps/interview`    | 개인 면접 연습 공간 (Next.js, E2E 3008) |
| `apps/admin`        | 내부 이미지 발행 도구                   |
| `apps/mumak-next`   | Next.js App Router                      |
| `apps/mumak-react`  | React + Vite                            |
| `apps/blog`         | 블로그 (FSD + MDX)                      |
| `apps/mumak-native` | Expo (React Native + expo-router)       |
| `apps/karaoke`      | 모바일 노래방 연습 웹앱 (React + Vite)  |
| `apps/lattice`      | 손 제스처 비디오 필터 실험 (Vite)       |

각 앱/패키지의 세부 규칙은 해당 디렉터리의 `AGENTS.md`를 참조.

---

## Git Flow

- `main`: 프로덕션, `develop`: 개발 통합
- `feature/*`: `develop`에서 분기 → `develop`으로 squash merge
- `release/*`: `develop`에서 분기 → `main` PR은 merge commit, `develop` back-sync는 `origin/main`에서 만든 별도 `chore/sync-release-*` PR을 merge commit으로 머지
- `hotfix/*`: `main`에서 분기 → `main`, `develop` 둘 다 머지
- GitHub의 branch auto-delete 때문에 `release/*` 원격 브랜치는 main PR merge 후 사라질 수 있다. develop back-sync는 태그가 붙은 `origin/main` 기준 브랜치로 진행해 release 태그 커밋이 develop 조상에 남게 한다.
- `develop` ruleset은 일반 feature PR의 squash merge와 release back-sync PR의 merge commit을 모두 지원하기 위해 `squash`, `merge` 둘 다 허용한다.

---

## 네이밍 컨벤션

- 폴더명: **kebab-case** (`post-card`, `switch-theme`)
- 파일명: **kebab-case** (`counter.tsx`, `theme-provider.tsx`) — FSD `ui/` 디렉터리 내부도 동일 (`post-card.tsx`)
- 컴포넌트 export 이름은 PascalCase named export (`export function PostCard`)
- 테스트 파일: `*.test.ts(x)`, E2E는 `*.spec.ts`
- 설정 파일: kebab-case (`jest.config.mjs`, `vite.config.ts`)
- `apps/blog`의 FSD 모듈도 컴포넌트 파일은 **kebab-case** (`post-card.tsx`) — `apps/blog/AGENTS.md` 참조
- 예외: `README.md`, `AGENTS.md`, `CLAUDE.md`, `SKILL.md` 등 관례적 대문자 문서 파일명은 그대로 둔다.

### 테스트 폴더 구조

- 단위 테스트: 소스와 colocate된 `__tests__/` 폴더
- E2E 테스트: 프로젝트 루트의 `e2e/` 폴더

```
src/
├── components/
│   └── counter.tsx
├── __tests__/
│   └── counter.test.tsx
e2e/
└── home.spec.ts
```

---

## TypeScript

- 의미 있는 함수/변수 이름을 주석보다 우선한다.
- 대규모 변경 시 `knip`으로 미사용 코드를 제거한다.
- `any`로 캐스팅하지 않는다.

---

## Import 패턴

### 절대경로 우선

- 항상 절대경로를 사용: `@/`, `@/src/` alias
- 모노레포 패키지: `@mumak/ui/...`

```typescript
// Good
import { Counter } from '@/components/counter';
import { formatDate } from '@/src/shared/lib/date';
import { Button } from '@mumak/ui/components/button';

// Bad
import { Counter } from '../components/counter';
import { Button } from '../../packages/ui/src/components/button';
```

### 상대경로 허용 예외

- 같은 모듈 내부 sibling import
- 테스트 파일에서 테스트 대상 import

```typescript
// 같은 모듈 내부 (허용)
import { PostCard } from '../ui/post-card';

// 테스트 파일 (허용)
import { Counter } from '../components/counter';
```

### Import 순서

1. React / 외부 라이브러리
2. 모노레포 패키지 (`@mumak/*`)
3. 절대경로 내부 모듈 (`@/`, `@/src/`)
4. 상대경로 (필요시)
5. CSS / 스타일

```typescript
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';

import { Button } from '@mumak/ui/components/button';

import { useAuth } from '@/hooks/use-auth';
import { formatDate } from '@/lib/date';

import '@mumak/ui/globals.css';
import './styles.css';
```

---

## React 컴포넌트 패턴

### Export

- 재사용 컴포넌트는 **named export**
- Next.js 페이지/레이아웃, 설정 파일만 **default export**

```typescript
// Good
export function Counter() { ... }
export function ThemeProvider({ children }: ...) { ... }

// Bad (일반 컴포넌트)
export default function Counter() { ... }

// Good (Next.js 페이지)
export default function Page() { ... }
export default function RootLayout({ children }: ...) { ... }
```

### Props

- **`React.ComponentProps<>`** 로 props 타이핑 — 별도 `interface` 정의 지양

```typescript
// Good
function Button({
  className,
  variant,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  // ...
}

// Bad
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive';
}
function Button({ className, variant, ...props }: ButtonProps) { ... }
```

### 구조

```typescript
'use client'; // 필요시

import * as React from 'react';
import { cn } from '@mumak/ui/lib/utils';

const variants = cva(...); // variants 먼저

function Component({ className, ...props }: ...) {
  // hooks
  // handlers
  // render
}

export { Component, variants }; // 파일 끝에서 export
```

### 기타

- 거대한 JSX 블록을 피하고 작은 컴포넌트로 쪼갠다.
- 함께 변하는 코드는 colocate한다.
- `useEffect`는 꼭 필요할 때만 사용한다.

---

## Next.js

- RSC에서 데이터 페칭을 우선한다.
- RSC → 클라이언트 컴포넌트로 내려가는 prop의 직렬화 크기에 주의한다.
- `next/image`의 `priority`는 LCP 이미지에만 사용한다.

---

## Tailwind

- v4 + shadcn/ui만 사용한다.
- 대부분 빌트인 값으로 표현하고, 글로벌 CSS는 최소화한다.

---

## 테스트 작성 규칙

### 기본 원칙

- 기능을 수정하거나 회귀 위험이 있는 리팩토링을 했다면, 테스트 추가/수정 필요성을 항상 검토한다.
- 테스트 파일만 작성하고 실행하지 않은 채 끝내지 않는다.
- "테스트가 있었음"보다 "이번 변경을 실제로 막아주는 테스트인지"를 우선한다.
- 동작 변경이 없다고 주장하는 리팩토링일수록 회귀를 더 의심한다.

### 네이밍

- 단위 테스트: `{소스파일명}.test.ts(x)`
- E2E 테스트: `{페이지명}.spec.ts`

```
components/counter.tsx     → __tests__/counter.test.tsx
app/page.tsx              → e2e/home.spec.ts
```

### Jest (단위 테스트)

```typescript
import { render, screen } from '@testing-library/react';
import { Counter } from '../components/counter';

describe('Counter', () => {
  it('should render initial count', () => {
    render(<Counter />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  describe('when clicked', () => {
    it('should increment count', async () => {
      // ...
    });
  });
});
```

### Playwright (E2E)

```typescript
import { expect, test } from '@playwright/test';

test.describe('Home Page', () => {
  test('should display intro section', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading')).toBeVisible();
  });
});
```

### 무엇을 검증할지

- 새 기능: 핵심 성공 경로 + 대표 실패 경로
- 버그 수정: 재현 케이스를 우선 테스트로 고정
- 리팩토링: 기존 동작이 유지되는지 회귀 방지
- 접근성/내비게이션 변경: keyboard, role, landmark, heading 흐름 우선

### Selector 원칙

- Playwright와 RTL 모두 **접근성 기반 selector**를 우선한다.
- 권장 순서:
  1. `getByRole`
  2. `getByLabelText` / `getByPlaceholderText`
  3. `getByText`
  4. 필요한 경우에만 `data-testid`
- 피해야 할 패턴: `nth-child`, 과도하게 긴 CSS selector, 스타일/구조에 강하게 결합된 selector, 번역 문구가 자주 바뀌는 영역을 텍스트로만 고정하는 방식.

### Flaky 방지

- 임의의 `waitForTimeout` 사용을 피한다.
- 비동기 UI는 상태 변화나 접근 가능한 요소의 등장으로 기다린다.
- E2E는 기존 로컬 dev 서버에 붙이기보다, 저장소에 정의된 `webServer` 흐름을 신뢰한다.
- Next 앱은 `.next` 상태, 포트 점유, 기존 서버 재사용이 원인이 될 수 있으므로 환경 문제를 먼저 의심한다.

### 이 저장소의 E2E 관점

- E2E 대상 앱의 정본은 `.github/app-config/apps.yml`의 `hasE2E`다. 현재는 `apps/*` 8개 앱 모두 Playwright E2E 대상.
- E2E는 빌드 결과 기반 서버 실행을 전제로 한다.
- `playwright.config.*`, `e2e/**`, 라우팅, 레이아웃, 메타데이터, UI 상호작용 변경 시 E2E 필요성을 적극 검토한다.
- `apps/blog`는 standalone 기반 경로를 사용하므로, 로컬 실패 시 `apps/blog/.next` 상태도 확인한다.

### 테스트 파일 내 Import 경로

```typescript
// 테스트 대상은 상대경로 OK
import { Counter } from '../components/counter';

// 유틸리티는 절대경로
import { mockUser } from '@/test/mocks';
```

### 완료 전 체크리스트

- [ ] 이번 변경이 막아야 하는 회귀를 테스트가 실제로 잡는가?
- [ ] 테스트를 직접 실행했는가?
- [ ] flaky 가능성이 높은 selector/wait 패턴을 피했는가?
- [ ] UI/라우팅 변경이면 E2E 필요성을 검토했는가?

---

## Turborepo / CI

- 앱 단위 preflight는 `check-types → lint → format:check → test:ci` 순서를 유지한다.
- Root Task 기반 Oxc 구조에서는 CI가 workspace-level `quality(lint + format:check)`를 먼저 실행하고, 이후 앱별로 `check-types test:ci test:static`을 turbo 한 번으로 실행한 뒤 `build`를 확인한다. turbo가 task graph대로 병렬화한다.
- `blog#test:ci`는 build에 의존하지 않아 build와 병렬로 돈다. 빌드 산출물을 검증하는 테스트는 `apps/blog/__tests__/build/`에 두고 `blog#test:static`(build 뒤 실행)으로 돌린다. 이 디렉터리 밖 단위 테스트는 `.next`에 의존하면 안 된다.
- Turborepo env는 가능한 한 태스크 범위로 제한하고, `globalEnv`는 최소 집합만 유지한다.
- 앱 전용 태스크·env·outputs는 루트 `turbo.json`의 `app#task`가 아니라 `apps/<app>/turbo.json`(`"extends": ["//"]`)에 둔다. 루트 `app#task`는 base 정의를 통째로 대체해 `dependsOn`·`env`를 빠뜨리기 쉽고, 패키지 설정은 지정하지 않은 필드를 상속한다. 루트 배열에 더하려면 첫 요소로 `"$TURBO_EXTENDS$"`를 쓴다.
- `apps/blog` E2E는 `output: standalone` 기준으로 실행한다. CI에서는 standalone 산출물이 없을 때 fail-fast 처리한다.
- E2E workflow는 `test:e2e` 태스크의 `dependsOn: ["build"]`를 신뢰하고, 별도 중복 빌드 step은 지양한다.
- 영향 앱 판정은 `.github/actions/detect-scopes`가 한다. `package.json`·lockfile·`pnpm-workspace.yaml`·`turbo.json`·`.nvmrc`·`scripts/`·`.github` CI 파일 변경은 전 앱을 띄운다. `.oxlintrc.json`·`.oxfmtrc.jsonc`만 바뀌면 앱 매트릭스와 E2E 없이 `Quality (root only)` job이 전 워크스페이스 lint/format만 돈다. 그 밖에 `apps/`·`packages/` 바깥 파일(`.ai/skills`, `skills-lock.json`, `AGENTS.md` 등)만 바뀌어도 앱 매트릭스와 E2E 없이 `Quality (root only)`가 root lint/format과 `validate:skills`·`validate:repo`를 돈다.
- 앱을 추가·삭제하면 `pnpm validate:repo`로 앱 목록·E2E 포트를 반복해 적은 곳(apps.yml, 이 파일, README, codecov, 스킬·서브에이전트)이 모두 맞는지 확인한다.

## Portless 로컬 개발

- 각 앱의 `dev` 스크립트는 `portless run --name {app}.mumak ...` 패턴을 사용한다.
- 로컬 proxy는 `PORTLESS_PORT=1355 PORTLESS_HTTPS=0`로 실행한다. 기본 HTTPS/443 모드는 sudo prompt를 유발할 수 있으므로 이 저장소에서는 사용하지 않는다.
- 개발 URL은 `http://{name}.localhost:1355` 형태다. 예: `http://admin.mumak.localhost:1355`, `http://next.mumak.localhost:1355`, `http://react.mumak.localhost:1355`, `http://blog.mumak.localhost:1355`, `http://native.mumak.localhost:1355`.
- `portless run`이 프레임워크 명령에 실제 내부 포트를 주입하므로, 앱 `dev` 스크립트에서 별도 고정 포트(`--port 3000` 등)를 섞지 않는다.
- Next.js 앱을 Portless hostname으로 접근할 때는 해당 hostname을 앱의 `next.config.mjs` `allowedDevOrigins`에 추가한다. 누락되면 dev-only endpoint/HMR cross-origin 차단 때문에 hydration 이후 클라이언트 인터랙션이 깨져 보일 수 있다.
- Portless 적용 중 클라이언트 기능이 함께 죽어 보이면 dev resource 차단과 앱 코드의 hydration/runtime 오류를 분리해서 본다. Spotify/search/theme/locale 같은 선택적 클라이언트 위젯은 `ClientErrorBoundary` 등으로 실패 단위를 작게 유지한다.
- `start`, `start:e2e`, `preview:e2e`, Playwright `webServer` 포트는 CI/E2E용 고정 포트로 유지한다. Portless는 로컬 `dev` 전용이고 E2E 서버와 섞지 않는다.
- 현재 E2E 포트는 `mumak-next: 3000`, `mumak-react: 3001`, `blog: 3002`, `mumak-native: 3003`, `lattice: 3004`, `karaoke: 3005`, `admin: 3006`, `interview: 3008`이다. (3007은 삭제된 quant가 쓰던 번호라 비어 있다) 새 앱을 추가하면 중복되지 않게 배정한다.
- dev proxy 상태가 꼬이면 `pnpm exec portless proxy stop` 후 다시 앱 `dev` 스크립트를 실행한다.

---

## Editor / Tooling

- 에디터에서는 `ESLint`/`Prettier` 대신 `oxc.oxc-vscode`를 기본 formatter와 lint fixer로 사용한다.
- 워크스페이스 설정은 저장 시 Oxc 포맷, Oxc fix, import 정리 흐름을 유지한다.
- 코드 품질 검증은 계속 `pnpm lint`, `pnpm format:check`, `pnpm quality` 기준을 따른다.

---

## 추천 작업 흐름

### 코드 변경 후

1. 관련 규칙(이 파일 + nested `AGENTS.md`)을 따르며 구현
2. 필요하면 스킬 사용
   - 검증: `ci-preflight`
3. 완료 후 `verifier` 서브에이전트로 실제 검증 범위 점검. `apps/blog` UI 변경이면 `design-reviewer`도 함께

### 테스트 실패 / 버그 발생 시

1. `debugger` 서브에이전트로 근본 원인 분석
2. 수정 후 `ci-preflight`
3. 마지막으로 `verifier`

### 리팩토링 시

1. 이름 개선
2. 함수/파일 분리
3. 필요한 경우에만 IIFE/체이닝
4. 테스트와 검증으로 회귀 확인

---

## 유지보수 원칙

- 에이전트가 같은 실수를 반복하면 이 파일 또는 스킬로 올린다.
- 특정 작업을 자꾸 채팅으로 길게 설명하게 되면 스킬 후보다.
- 검증 누락이 반복되면 `verifier` 또는 `ci-preflight`를 보강한다.
- 훅(`.cursor/hooks/`)은 안내형 스크립트로 유지하고, 복잡한 정책 엔진으로 키우지 않는다.
- MCP 서버는 실제로 자주 쓰는 최소 집합만 유지한다.

---

## 기타

- `gh` CLI 사용 가능.
- 이모지는 사용하지 않는다.
