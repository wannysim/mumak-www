# 다음 정거장

출퇴근 중 짧은 프론트엔드 면접 연습을 위한 개인 공간. 공개 메뉴에 연결하지 않으며 서버의 접속 키 인증과 검색 제외를 적용한다. 기업이 공개한 기출을 재구성한 문제와 자체 제작 문제를 제공한다. 회사별 자료의 성격과 원문은 문제 화면에서 확인할 수 있다.

## 화면 설계

- 색: 안개색 `#F4F7FB`, 남색 `#172B4D`, 파랑 `#375BEB`, 살구 `#F3B760`, 흰색 `#FFFFFF`, 보조 글자 `#61718A`.
- 서체: 로컬 Pretendard. 코드는 시스템 고정폭 글꼴.
- 데스크톱: 왼쪽 탐색 → 오늘의 시간 선택과 추천 연습 → 학습 경로.
- 모바일: 한 열 콘텐츠 + 엄지로 누르기 쉬운 하단 탐색. 문제에서 다음 행동은 하단에 배치.
- 이동 중: 선택형 코드 읽기, 생각하고 답 확인, 경력 답변 메모. 책상에서는 JavaScript 코드 작성·테스트 실행.
- 모든 수치는 실제 저장 기록에서 계산. 빈 상태를 가짜 기록으로 채우지 않는다. 짧은 시간에도 완료 경험을 주되, 타이머 종료가 답안을 지우지 않는다.

## 실행과 비공개 설정

`pnpm --filter interview setup:local`은 기존 설정을 덮어쓰지 않고 `.env.local`과 `.local-access-key`(권한 600)를 만든다. 두 파일은 Git에서 제외된다. 새 로컬 설정은 SQLite를 사용하며 첫 로그인 후 앱 디렉터리의 `.interview-data/progress.sqlite`에 연습 기록을 저장한다. Node 24에서 별도 DB 설치 없이 사용할 수 있다. 이전 로컬 설정에 Redis 연결이 없다면 기존 키를 유지한 채 `.env.local`에 `INTERVIEW_LOCAL_STORE=sqlite`를 추가한다. 기존 Redis 기록은 SQLite로 복사되지 않는다. 기본 주소는 `http://localhost:3008`이다. `pnpm --filter interview build` 후 `pnpm --filter interview start`로 실행하고 키 파일의 내용으로 로그인한다. 개발 주소를 쓰려면 생성 시 `INTERVIEW_ORIGIN=http://interview.mumak.localhost:1355`를 지정한다.

배포 환경에는 다음 서버 전용 값을 직접 설정한다. `NEXT_PUBLIC_` 접두사는 사용하지 않는다.

| 변수                                   | 값                                                                     |
| -------------------------------------- | ---------------------------------------------------------------------- |
| `INTERVIEW_ORIGIN`                     | 실제 HTTPS origin. 경로·쿼리·후행 슬래시 없음                          |
| `INTERVIEW_TOKEN_SHA256`               | 무작위 32바이트 이상 접속 키의 SHA-256 hex                             |
| `INTERVIEW_SESSION_SECRET`             | 별도로 생성한 무작위 32바이트 hex                                      |
| `INTERVIEW_STORE_KEY`                  | 환경별 고유 Redis key. 운영·개발·테스트 분리                           |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis 서버 전용 REST 주소·토큰 (`UPSTASH_REDIS_REST_*`도 지원) |

설정이 없거나 잘못되면 접근을 차단한다. 7일간 HttpOnly 세션을 유지하며 로그아웃하면 쿠키를 삭제한다. 키/비밀값 회전 시 기존 세션은 무효다. 공개 링크를 숨기거나 robots.txt만으로 비공개를 보장하지 않는다. 외부 공개 시 HTTPS 및 호스팅 측 요청 제한을 함께 설정한다. Vercel 프로젝트 `mumak-www-interview`의 Root Directory는 `apps/interview`, Node.js는 24.x다. 설치는 `pnpm install --filter interview... --frozen-lockfile`, 빌드는 `cd ../.. && pnpm turbo run build --filter=interview`를 사용한다. `.vercelignore`로 로컬 비밀 파일을 배포 업로드에서도 제외한다.

한 줄 요약을 사용하려면 서버에 `OPENAI_API_KEY`를 설정한다. ‘내 이야기’에서 요약을 요청할 때 현재 이야기의 작성 내용만 OpenAI에 전달하고, 사용자가 저장을 누른 문장을 학습 기록에 보관한다.

## 기록과 코드 실행

동일한 개인 접속 키로 로그인한 모든 기기는 하나의 서버 기록을 공유한다. 풀이·코드·메모·타이머를 Upstash Redis에 저장하며 TTL을 두지 않는다. `INTERVIEW_STORE_KEY`는 접속 키와 독립적이라 키를 교체해도 기록이 유지된다. 저장소는 무료 플랜, Tokyo 리전, eviction/autoUpgrade/prodPack 비활성화로 구성했다.

- 800ms 입력 디바운스, 서버의 원자적 revision 비교로 오래된 기기의 전체 덮어쓰기 차단. 응답이 유실된 쓰기는 동일 ID로 재시도한다.
- 화면 복귀·온라인 복귀·보이는 동안 30초 간격으로 동기화. 충돌 시 초안을 보관하고 서버 기록/이 기기 기록 중 사용자가 선택한다.
- 열린 화면에서 통신이 끊기면 localStorage outbox에 초안 보관. Web Locks로 탭별 outbox 소유권을 잠가 복제 탭 덮어쓰기를 방지하고 닫힌 탭의 미전송 초안을 복구한다. 읽을 수 없는 outbox는 원본을 건드리지 않고 건너뛰며, 이 기기 기록을 읽지 못한 상태에서는 서버 기록을 이 기기 기록으로 교체할 수 없다.
- 서비스 워커는 없다. 완전히 오프라인인 상태에서 웹사이트를 처음 열거나 HTML까지 새로 불러오는 기능은 지원하지 않는다. 최신 Safari/Chrome 등 Web Locks 지원 브라우저가 필요하다.
- 백업 가져오기와 초기화는 계정 전체 기록을 바꾼다. 로그아웃은 기기의 초안을 삭제하지 않는다. 로컬 URL의 이전 기록은 기록 탭에서 백업 후 운영 URL에서 가져온다.

근거: [Upstash REST](https://upstash.com/docs/redis/features/restapi), [Durable Storage](https://upstash.com/docs/redis/features/durability), [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).

코드 실행은 `allow-scripts`만 허용한 opaque-origin iframe 안의 Blob Worker에서 수행한다. 네트워크는 CSP로 차단하며 실행은 2초 후 중단한다. React/TypeScript 컴파일러가 아닌 JavaScript 함수 연습이다. 지원 브라우저에서 실제 테스트를 실행하지만 보안 평가용 런타임이나 채점 서버는 아니다.

근거: [MDN iframe sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox), [Blob Worker의 CSP 상속](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy).

## 검증

`pnpm --filter interview check-types`, `lint`, `format:check`, `test:ci`, `build`, `test:e2e` 순으로 확인한다. E2E는 3008 포트에서 빌드 결과를 시작하며 실제 자격 증명 대신 테스트 전용 환경을 주입한다.

## 검증 범위 (2026-11-01)

- TypeScript, Oxlint, Oxfmt, 프로덕션 빌드, 앱 범위 Knip.
- 인증·입력 검증·API 권한/장애·25개 문제의 실제 채점기 단위 테스트 51개. 원본 노드 대신 복사본 반환, 잘못된 tail/prev, 작업을 실행하지 않은 가짜 결과 등의 오답도 거부하는지 검증한다.
- Chromium, WebKit 데스크톱, iPhone 설정 WebKit 전체 102건 통과 후 2MB/저장/백업 관련 18건 및 tail 삭제 채점 관련 3건 재검증 통과(새 용량 경계 3건 포함): 로그인, 풀이·타이머·메모, 코드 실행/제한, 백업, 저장 공간 부족, 손상된 기록, 기기 간 동기화, 동시 수정 충돌, API 장애 중 초안 복구, 탭 복제 회귀.
- 실제 Upstash에서 저장·재조회, CAS 충돌 409, 같은 요청 재시도, 개발 기록 복원 확인. UI 동기화 회귀 테스트는 제어 가능한 API fixture를 사용하므로 실제 DB 점검과 별개다.
- Firefox는 이 Mac의 브라우저 시작 오류로 검증하지 못했다. CI 프로젝트는 유지한다. 모바일 WebKit 검증은 실물 iPhone 검증이 아니다.

## 추가 검증 (2026-11-02)

- TypeScript, Oxlint, Oxfmt, 프로덕션 빌드, Jest 63개 통과.
- `CI=1` 전체 매트릭스(Chromium·Firefox·WebKit 데스크톱·iPhone 설정 WebKit) 각 47개, 총 188개 E2E 통과(재시도 0). 새 채점 사례, 손상 outbox·오프라인 복구, 코드 북마크·복습 필터, 모바일 코드·메모 전용 초안의 데스크톱 이어가기를 포함한다. 이 Mac에서 Firefox도 실행됐다.
- 결함 재주입: 채점 수정 3건(최초 이벤트 객체 참조, 최소 포함 창 왼쪽 동률, 트리 3레벨)을 되돌리면 해당 단위 테스트 3개가, outbox 복구 수정을 되돌리면 새 sync E2E 3개가, 읽을 수 없는 outbox 보호를 되돌리면 sync E2E 2개가 실패한다.
- 27개 모범답안의 공개 채점 사례 115개 확인. 신규 중간 단계 윈도우 2문제는 길이 0~4 입력 완전탐색 1,573개와 대표 오답 회귀로 검증한다.
- Chromium 320·390·768·1440px에서 이어가기·학습 경로·코드 화면 가로 넘침 없음. 실물 휴대폰 키보드 검증은 아니다.
- E2E는 테스트 전용 진행 API fixture를 사용한다. 운영 Redis·학습 기록을 사용하거나 배포하지 않았다.

## 문제와 설명 연습

34개 코드 문제를 9개 분야·기본/실전/심화로 분류한다. 기초 몸풀기(합계 누적·Set) 다음 슬라이딩 윈도우 5단계와 연결 리스트 6단계는 순서대로 학습하는 경로를 제공한다. 각 문제의 계약·입출력 예시·경계 조건·힌트·정답·복잡도·추가 질문을 확인하고, 화이트보드 텍스트 메모에 노드/상태 변화와 설명을 남길 수 있다. 코드와 메모는 기존 서버 기록과 함께 저장한다. 오늘 화면의 ‘코드·메모 이어가기’에서 작성한 코드나 화이트보드 메모가 있는 문제를 바로 열 수 있다(교육 과정 순서로 최대 3개, 최근 작업순 아님). 코드 문제도 실행 없이 ‘다시 보기’에 저장하고 분야·난이도로 복습 목록을 좁힐 수 있다.

[조사 근거와 범위](docs/curriculum-research.md)에 공식 자료, 난이도 선정 이유, 실제 출제와의 구분을 기록했다. 외부의 확정되지 않은 출제 빈도를 표시하지 않는다. JSX 렌더링·자유 그림판·복잡도 자동 증명은 지원하지 않는다.

### 직접 실험과 면접 답변

웹에서 문제의 ‘그림으로 보는 원리’를 연다. 선택형은 채점 후에 열린다. ‘원리 요약으로 복습’은 별도로 펼칠 수 있다. 먼저 결과를 예측하거나 바로 실험을 시작한다. 단계별로 현재 값과 직전 값, 변화의 이유를 확인한다. 마지막에 조건을 바꾸거나 응용 질문에 답한 뒤 예시와 비교한다. 예측은 앞뒤 공백을 뺀 텍스트로 비교한다. 실험과 임시 답변은 채점이나 동기화에 포함되지 않는다.

터미널에서 `pnpm --filter interview tui --lab`을 실행하면 서버 로그인, AI 키, 브라우저 설치 없이 46개 실험을 열 수 있다. 기존 연습에서도 선택형 채점 후 L 또는 코드 문제 메뉴의 ‘직접 실험’으로 들어간다. P로 보던 요약에서도 L을 쓸 수 있다.

| 조작                                      | 터미널                       |
| ----------------------------------------- | ---------------------------- |
| 조건 입력, 예측 입력, 편집 적용           | I, G, Ctrl+S                 |
| 이전, 다음, 스크롤                        | ←, Enter 또는 →, ↑/↓ 또는 휠 |
| 다른 조건, 초기화, 도움말, 나가기         | V, R, ?, Esc                 |
| 관련 원리 이동, 원래 실험 복귀            | [ 또는 ], O                  |
| 마지막 단계에서 면접 답변 작성, 예시 확인 | M, A                         |

‘세 번 눌렀는데, 왜 하나만?’의 기본 실험은 `0 1 c1 p1 c3 p1`이다. 앞의 두 수는 현재 count와 새 호출을 추가할 때의 증가량이다. C는 count에 더한 값으로 교체하고 P는 직전 결과에 더하며 F는 5로 교체한다. D는 마지막 호출 삭제, X는 전체 호출 삭제다. 한 핸들러를 편집하고 실행한다. 기본 예제의 큐는 1 → 2 → 3 → 4로 계산되지만 핸들러는 0을 출력한다. 화면 반영 후 N으로 다시 클릭하면 초기화 코드가 같은 채 4에서 시작한다. 일반적인 동기 이벤트를 설명하기 위한 모델이며 실제 내부 스케줄링과 렌더 횟수는 달라질 수 있다. [React의 상태 스냅샷](https://react.dev/learn/state-as-a-snapshot)과 [업데이트 큐](https://react.dev/learn/queueing-a-series-of-state-updates)를 참고했다.

### JavaScript 실행 기록

웹과 터미널의 코드 문제에서 ‘실행 단계 따라가기’를 연다. 초안과 예제 하나를 선택하면 기존 채점기의 입력 변환을 거쳐 `solve`를 호출한다. ‘자유 실험’에서는 별도 임시 코드를 편집한다. 터미널에서는 Chromium이 필요하다. 실행 중 웹은 ‘실행 취소’, 터미널은 Esc로 중단한다.

- Acorn으로 문장, 조건, 반복 본문, 함수 진입과 반환 표현식에 관찰 지점을 삽입한다. 원문을 바꾸면 기록을 버린다. 실행은 기존 격리 Worker에서 한 번 하고 이전 단계는 보관한 문자열을 읽는다. `console.log`와 실행 결과 등 위치가 없는 이벤트에는 줄 번호를 붙이지 않는다.
- 최대 20,000자, 계측 후 400,000자, 실행 2초, 기록 199단계와 제한 안내 한 단계다. 각 단계에서 최대 12개 바인딩, 객체당 앞 6개 항목, 깊이 3, 상태 1,000자만 표시한다. 접근자는 호출하지 않는다. 순환은 ↻로 표시한다. 변경 표시는 같은 이름의 표시값 비교이며 객체 동일성 판정에는 쓸 수 없다.
- 일반 JavaScript와 자유 코드의 최상위 `await`, 예제에서 반환한 Promise를 지원한다. 별도 타이머와 기다리지 않은 비동기 작업은 일부 누락될 수 있다. 모든 표현식, 내부 슬롯, 호출 스택을 재현하지 않는다. JSX, TypeScript, 모듈, DOM, React 앱 실행은 지원하지 않는다. Proxy, 동적 코드 생성, 내장 객체 변조는 관찰 의미를 보장할 수 없다. 직접적인 Proxy 사용은 분석 단계에서 거절한다.

### 공통 모델과 새 실험 추가

[Python Tutor의 실행 기록](https://pg.ucsd.edu/publications/Python-Tutor-scalable-sustainable-research-software_UIST-2021.pdf)처럼 실행과 재생을 분리했다. [Presentation Model](https://martinfowler.com/eaaDev/PresentationModel.html)과 [Ports and Adapters](https://alistair.cockburn.us/hexagonal-architecture)를 참고해 `lib/lab/model.ts`가 입력, 단계, 공개 시점, 재시작을 관리한다. Web과 TUI는 같은 모델을 렌더링하고 입력만 전달한다. 앱 내부 순수 함수와 기존 실행기로 두 화면을 지원하므로 별도 패키지, 전역 저장소, 서버 실행기는 추가하지 않았다.

1. 아래 문제 세트 규칙에 따라 카탈로그와 `lib/principles.ts`에 같은 ID를 등록한다.
2. `lib/lab/`의 해당 주제 객체에 그 ID로 `Lab` 하나를 추가한다. `label`에는 입력 형식, `prompt`에는 예측 질문, `samples`에는 결과가 다른 입력을 두 개 이상 둔다. 첫 입력이 기본 조건이다.
3. `run(input, emit)`에서 입력 범위를 먼저 검증하고 상태가 변할 때마다 `emit(동작, 상태, 이유)`을 호출한다. 마지막에 예측과 대조할 결과를 반환한다. 작은 입력에 한정하고 외부 요청이나 사용자 문자열 실행을 넣지 않는다.
4. `lib/__tests__/lab.test.ts`에 대표 전이와 실패 사례를 추가한다. 카탈로그 누락, 중복 ID, 예제별 결과, 정답 공개 시점은 공통 검사가 맡는다. 일반 실험은 양쪽 UI에 추가 등록할 필요가 없다.

### 문제 세트 추가

문제와 기록은 웹과 터미널이 함께 읽는 `lib/`에만 둔다. 화면마다 따로 등록하는 곳은 없다.

- 선택형 문제: `lib/questions/`에 세트 파일을 만들고 `lib/curriculum.ts`의 `questions`에 한 줄을 더한다. 새 `topic`은 양쪽의 분류와 오늘 화면의 진도에 자동으로 나온다.
- 코드 문제: `lib/problems/`에 파일을 만들고 `lib/problems/index.ts`에 더한다. 새 분야는 `lib/problems/types.ts`의 `categories`에 넣는다.
- 모든 문제는 `lib/principles.ts`에 원리 그림이 하나씩 있어야 한다. 빠지면 `principles.test.ts`가 실패한다.
- 한 번 쓴 문제 id는 바꾸거나 다른 문제에 다시 쓰지 않는다. 저장된 기록이 id로 연결된다.

`lib/__tests__/catalog.test.ts`가 가짜 세트 하나를 등록해 분류, 기록 저장과 복원, 간격 복습, 터미널 목록에서 열기까지 확인한다.

## 배포

Vercel 프로젝트를 GitHub 저장소에 연결했고 production branch는 `main`이다. `vercel.json`의 `git.deploymentEnabled`가 `main` 외 브랜치와 PR 배포를 막으므로 운영 반영 시점은 release PR의 `main` merge다. develop 병합만으로는 운영이 바뀌지 않는다. Vercel은 Root Directory의 `vercel.json`을 읽어 함수 리전 `hnd1`을 적용한다.

긴급 재배포는 저장소 루트에서 CLI로 한다. CLI가 앱 디렉터리의 설정을 읽도록 경로를 명시한다.

```sh
vercel deploy --prod --yes --archive=tgz --local-config apps/interview/vercel.json
```

운영 인증/DB 값은 Vercel의 Production 환경에만 설정하며 Preview에는 운영 기록을 연결하지 않는다. 롤백은 Vercel의 이전 정상 배포를 복원하되, 새 문제 기록을 모르는 이전 버전은 엄격한 스키마 검증으로 읽기를 거부할 수 있으므로 기능 확장 전후 데이터 호환성을 먼저 확인한다.

운영 주소: https://interview.wannysim.com (Cloudflare DNS only CNAME). `INTERVIEW_ORIGIN`도 이 값이어야 한다. 세션 서명에 origin이 들어가므로 바꾸면 모든 기기에서 다시 로그인하고, 브라우저에 남은 미전송 초안은 이전 주소에서만 보인다.

### 오늘의 한 정거장

홈에서 질문 하나에 말하거나 글로 답하고, 꼬리질문까지 마치면 답변 카드가 남는다. 같은 질문을 다시 연습하면 이전 첫 답변과 비교할 수 있다. 월요일부터 서로 다른 3일에 연습하면 이번 주 노선이 완성된다. 시간제 문제 풀이도 하루 한 칸에 포함한다.

마이크는 HTTPS 또는 localhost에서 사용할 수 있다. 각 녹음은 최대 30초이며 녹음 종료 시 인증된 서버를 거쳐 OpenAI 전사 API로 전달된다. 앱은 원본 오디오를 저장하지 않는다. 받아쓴 글은 수정할 수 있고, 꼬리질문을 요청할 때 현재 문제와 첫 답변만 전송한다. 기존 서버의 `OPENAI_API_KEY`를 사용한다. AI 연결이 어려우면 글 입력과 미리 준비한 꼬리질문으로 마칠 수 있다. 최근 답변 카드 90장은 기존 기록 동기화와 백업에 포함된다.

### 백지 회상과 간격 복습

오늘 화면의 ‘백지에서 꺼내기’는 원리 그림을 보여주지 않고 제목만 제시한다. 종이나 머릿속에 세 단계와 규칙 한 문장을 떠올린 뒤 정본과 대조하고, 놓친 부분만 눌러 표시한다. 하나라도 놓치면 그날 다시 나오고, 모두 떠올리면 1일·3일·7일·21일 뒤에 돌아온다. 서로 다른 날 다섯 번 떠올리면 졸업한다. 하루에 여러 번 맞혀도 한 단계만 오른다. 한 번에 최대 8장이며, 밀린 그림이 없을 때만 새 그림을 3장까지 더한다.

- 회상 결과는 학습 기록의 `recalls`에 저장되어 동기화·백업에 포함되고 이번 주 정거장의 하루로 센다. 적어 본 글은 대조용이며 저장하지 않는다.
- 선택형 문제에도 같은 간격을 적용한다. 맞힌 문제도 복습할 날이 되면 ‘다시 볼 문제’와 시간 연습의 첫 문제로 돌아온다. 일정은 기존 `attempts`에서 계산하며 별도로 저장하지 않는다.
- `recalls`를 모르는 이전 버전으로 롤백하면 기록을 읽을 수는 있지만 다음 저장에서 회상 기록이 빠진다. 롤백 전에 기록 탭에서 백업한다.
- 터미널 메뉴의 첫 줄 ‘백지 회상’도 같은 규칙과 기록을 쓴다(`lib/recall.ts`). H로 단계 이름만 보고, Enter로 정본과 대조한 뒤 1–4로 놓친 부분을 표시한다. 적어 보기 칸은 웹에만 있다. 이전 버전 서버에 연결된 터미널에는 메뉴가 나오지 않는다.

### 터미널에서 연습

Node 24와 워크스페이스 의존성을 설치한 뒤 저장소에서 실행한다. 첫 로그인에는 웹과 같은 접속 키를 입력한다.

```sh
pnpm --filter interview tui
pnpm --filter interview tui --menu
pnpm --filter interview tui --answer
pnpm --filter interview tui --logout
```

- 기본 화면은 기존 학습 기록에서 복습 문제를 먼저 고른다. 방향키나 번호로 선택하고 Enter로 채점한다. 저장되면 Enter로 다음 문제를 풀거나 Esc로 종료한다. `?`는 문제를 복습 목록에 추가한다. 좁은 창에서 긴 질문이나 해설은 Page Up·Down으로 읽는다.
- `Ctrl+G` 또는 `--menu`로 문제 검색·분류, 복습 목록, 코드 연습, 내 이야기, 학습 기록과 5·10·15분 시간 연습을 연다.
- 코드 연습의 초안과 풀이 메모는 웹과 공유한다. 코드 편집과 이야기 메모는 `Ctrl+S`로 저장한다. 코드 테스트는 별도의 Chromium에 웹과 같은 격리 실행기를 사용한다. 브라우저가 없으면 `pnpm --filter interview exec playwright install chromium`으로 설치한다.
- 메뉴 항목, 퀴즈 보기, 백지 회상의 각 부분과 하단 키 안내는 클릭해도 된다. 메뉴는 첫 줄이 선택된 채로 열리고, 선택된 줄은 `▸`와 강조색으로 표시한다. 마우스를 올린 줄이 같은 모양으로 선택된다. 퀴즈 보기는 아무것도 선택하지 않은 채로 시작한다(Enter 연타로 고르지 않은 답이 채점되는 것을 막는다). 보기에 마우스를 올리거나 클릭하면 선택만 되고, 채점은 Enter나 ‘Enter 채점’ 클릭으로 한다. 휠은 본문을 움직인다. 클릭을 받는 동안 글자를 드래그해 복사하려면 Shift(iTerm2·Terminal.app은 Option)를 누른다. 모든 동작은 키보드만으로도 된다.
- 각 화면 하단의 키 안내는 창 너비에 맞춰 줄을 나눈다. 메뉴의 Esc는 이전 목록으로 돌아가고, 편집기에서는 변경을 취소한다.
- 퀴즈 화면에서 Tab을 누르거나 `--answer`로 실행하면 오늘의 한 정거장에 글로 답할 수 있다. Enter는 답변을 제출하고 Shift+Enter는 줄을 바꾼다. AI가 응답하지 않으면 준비된 꼬리질문을 표시한다.
- 풀이·복습·답변 카드는 웹과 같은 서버 기록에 저장된다. 웹에서 동시 수정한 내용이 있으면 최신 기록에 이번 풀이를 추가한다.
- 기본 서버는 `https://interview.wannysim.com`이다. 개발 중에는 `INTERVIEW_TUI_ORIGIN=http://localhost:3008`처럼 학습 서버 주소를 지정할 수 있다.
- 세션은 서버 주소별로 `${XDG_STATE_HOME:-~/.local/state}/mumak-interview`에 권한 600으로 저장한다. 세션 유효 기간은 웹과 동일하며, `--logout`은 해당 주소의 터미널 세션 파일을 지운다.
