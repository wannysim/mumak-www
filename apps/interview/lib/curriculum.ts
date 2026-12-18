import { codeProblems } from '@/lib/problems';
import { conceptQuestions } from '@/lib/questions/concepts';
import type { Question } from '@/lib/questions/types';

export type { CodeProblem, CodeTest } from '@/lib/problems/types';
export type { Question };

/**
 * Every exercise the app knows. The web and the terminal both read these lists, so a set registered
 * here (questions) or in lib/problems (code) is searchable, playable and recordable on both.
 */
export const questions: Question[] = [...conceptQuestions];
export { codeProblems };
/** Question topics in the order they first appear. */
export const topics = [...new Set(questions.map(question => question.topic))];

export const stories = [
  {
    id: 'ownership',
    title: '내가 끝까지 책임진 문제',
    subtitle: '오너십 · 제품 영향',
    prompt: '누가 어떤 불편을 겪고 있었나요? 내가 직접 결정하고 실행한 범위를 구분해 보세요.',
    probes: [
      '왜 그 문제부터 풀었나요?',
      '팀의 성과와 본인의 기여를 어떻게 나눌 수 있나요?',
      '다시 한다면 무엇을 다르게 하겠어요?',
    ],
  },
  {
    id: 'consistency',
    title: '숫자와 상태의 일관성',
    subtitle: '설계 · 정확성',
    prompt: '금액 계산이나 여러 화면의 데이터가 어긋났던 사례를 골라, 원본 데이터와 검증 경계를 설명해 보세요.',
    probes: [
      '반올림과 할인 정책은 어디에서 정했나요?',
      '서버와 프론트의 책임은 어떻게 나눴나요?',
      '어떤 경계값 테스트로 결과를 확인했나요?',
    ],
  },
  {
    id: 'race-story',
    title: '타이밍에 숨어 있던 버그',
    subtitle: '비동기 · 문제 해결',
    prompt: '로그인·로그아웃, 검색, 알림처럼 순서가 엇갈렸던 문제를 시간 순서로 설명해 보세요.',
    probes: ['어떻게 재현했나요?', '취소·무시·직렬화 중 무엇을 택했나요?', '회귀가 없다는 근거는 무엇인가요?'],
  },
  {
    id: 'tradeoff',
    title: '추상화의 적정선',
    subtitle: '재사용 · 트레이드오프',
    prompt: '폼이나 공통 모듈을 정리한 경험에서, 묶은 것과 일부러 남겨 둔 차이를 설명해 보세요.',
    probes: [
      '추상화가 오히려 복잡해지는 기준은?',
      '기존 사용처를 어떻게 이전했나요?',
      '공통 코드 변경의 영향 범위를 어떻게 검증했나요?',
    ],
  },
  {
    id: 'measurement',
    title: '개선했다고 말할 수 있는 근거',
    subtitle: '성능 · 검증',
    prompt: '빌드, 검사 도구, 응답 시간 개선 사례 하나를 골라 측정 조건과 한계를 함께 정리해 보세요.',
    probes: [
      '캐시가 있는 경우와 없는 경우는?',
      '일부 단계 개선과 전체 소요 시간 개선을 구분했나요?',
      '속도 외에 품질이나 비용 변화는?',
    ],
  },
  {
    id: 'disagreement',
    title: '다른 의견과 함께 결정하기',
    subtitle: '협업 · 회고',
    prompt: '의견이 달랐던 실제 사례에서 상대가 중요하게 여긴 것, 결정 기준, 결과를 설명해 보세요.',
    probes: [
      '상대의 우려를 어떻게 확인했나요?',
      '본인의 제안이 채택되지 않아도 어떻게 실행했나요?',
      '결과를 보고 생각을 바꾼 부분은?',
    ],
  },
];

export const storySections = [
  '문제와 맥락',
  '내 역할과 선택',
  '다른 대안과 손해',
  '검증과 결과',
  '다시 한다면',
] as const;
export const resources = [
  {
    title: '토스플레이스 Frontend FAQ',
    description: '공식 합류 여정과 직무 안내',
    url: 'https://toss.im/career/article/place_fe_faq',
  },
  {
    title: 'Frontend Fundamentals',
    description: '가독성 · 예측 가능성 · 응집도 · 결합도',
    url: 'https://frontend-fundamentals.com/code-quality/code/',
  },
  {
    title: '토스 합류 가이드',
    description: '면접 전 공식 안내 다시 보기',
    url: 'https://toss.im/career/joining-guide',
  },
];
