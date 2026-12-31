/** One-page summaries to reread before an interview. Web and terminal render the same data. */
export type StudyNote = {
  id: string;
  title: string;
  summary: string;
  sections: readonly {
    title: string;
    text?: string;
    code?: string;
    /** What to look up on the left, what to remember about it on the right. */
    rows?: readonly (readonly [string, string])[];
  }[];
};

export const studyNotes: readonly StudyNote[] = [
  {
    id: 'async-await',
    title: 'async/await 한 장 정리',
    summary: 'await의 오른쪽은 지금 실행하고, 함수에서 나가고, 아래 줄은 나중에 실행해요.',
    sections: [
      {
        title: '이름부터 이해하기',
        text: '카페에서 커피를 주문하면 커피 대신 진동벨을 먼저 받아요. 진동벨이 Promise, 진동벨을 주는 주문이 async 함수, 벨이 울리기를 기다려 커피를 받는 일이 await예요.',
        code: `async function orderCoffee() {
  return '커피';
}
const bell = orderCoffee(); // Promise
const coffee = await bell;  // '커피'`,
        rows: [
          [
            'Promise = 약속',
            '아직 없는 결과를 대신하는 객체예요. 성공하면 값을, 실패하면 이유를 주겠다는 약속이라서 이렇게 불러요.',
          ],
          [
            'async = asynchronous(비동기)의 줄임말',
            '함수가 항상 Promise를 반환하게 해요. 결과를 나중에 줄 수 있다는 표시일 뿐, 늦게 실행하라는 뜻이 아니에요.',
          ],
          ['await = ~을 기다리다', 'Promise가 끝나기를 기다렸다가 안에 든 값을 꺼내요. 기다리는 건 이 함수뿐이에요.'],
          [
            '왜 둘이 같이 다닐까',
            'await는 async 함수 안에서만 쓸 수 있어요(모듈 최상위는 예외). async가 이 함수는 중간에 기다릴 수 있다고 미리 알려 줘요.',
          ],
        ],
      },
      {
        title: '지금일까, 나중일까',
        rows: [
          ['pay() 호출 (async 함수여도)', '지금'],
          ['new Promise(fn)의 fn', '지금'],
          ['await 오른쪽', '지금'],
          ['await 아래 줄', '나중에 · 마이크로태스크 큐'],
          ['.then(fn)의 fn', '나중에 · 마이크로태스크 큐'],
          ['setTimeout(fn)의 fn', '그다음 · 태스크 큐'],
        ],
      },
      {
        title: 'await를 만나면',
        rows: [
          ['1. 호출한다', '오른쪽 함수를 바로 실행해요.'],
          ['2. 나간다', '기다릴 게 없어도, null이어도 함수에서 나가요.'],
          ['3. 부른 곳으로 간다', '이 함수를 호출한 곳에서 다음 코드를 이어서 실행해요.'],
          ['4. 돌아온다', '기다리던 Promise가 완료되면 아래 줄이 큐에 들어가고, 스택이 비면 실행돼요.'],
        ],
      },
      {
        title: '헷갈리면 Promise로 바꿔 보기',
        text: 'await 아래 줄이 .then에 넘긴 함수가 된다고 보면 돼요. 두 코드의 출력 순서는 같아요.',
        code: `async function load() {
  console.log('1');
  await save();
  console.log('2');
}

function load() {
  console.log('1');
  return save().then(() => {
    console.log('2');
  });
}`,
      },
      {
        title: '손으로 따라가기 · A C F D B E',
        code: `async function order() {
  console.log('A');
  await pay();
  console.log('B');
}
async function pay() {
  console.log('C');
  await null;
  console.log('D');
}
setTimeout(() => console.log('E'), 0);
order();
console.log('F');`,
        rows: [
          ['A C', 'order와 pay는 호출하자마자 실행돼요.'],
          ['F', 'pay에서 나가고 order에서도 나가서 스크립트를 마저 실행해요.'],
          ['D', '스택이 비면 pay의 나머지가 실행돼요. 이때 B는 아직 큐에 없어요.'],
          ['B', 'pay가 끝나야 그 Promise가 완료되고, 그제야 B가 큐에 들어가요.'],
          ['E', '마이크로태스크 큐가 다 비어야 타이머 차례예요.'],
        ],
      },
      {
        title: '틀렸던 생각',
        rows: [
          ['await pay()니까 pay도 나중에 실행된다', '호출은 지금이에요. 미뤄지는 건 아래 줄뿐이에요.'],
          ['await null은 바로 아래로 이어진다', '그래도 나가요. 남은 동기 코드가 먼저예요.'],
          [
            'const p = fetchUser() 뒤의 await p가 요청을 다시 보낸다',
            '요청은 fetchUser()를 호출할 때 한 번만 가요. await p는 결과를 꺼내기만 해서, 여러 번 써도 같은 값이에요.',
          ],
          [
            'const user = await getUser()의 다음 줄도 동시에 호출된다',
            '그 줄까지 실행이 도착해야 호출돼요. await에서 멈춘 만큼 늦게 출발해요.',
          ],
          ['D와 B가 함께 큐에 있다', 'B는 pay가 끝나야 들어가요.'],
          ['타이머 안의 then이 타이머보다 먼저다', '타이머 콜백이 실행돼야 then도 예약돼요.'],
          ['Web API가 콜백을 실행한다', '시간 재기와 통신만 맡아요. 콜백은 콜 스택에서 실행돼요.'],
        ],
      },
      {
        title: '몇 초 걸릴까 · 3초 2초 2초',
        text: 'getUser는 1초, getPosts는 2초 걸려요. await의 개수가 아니라 ()로 호출한 시점을 보세요.',
        code: `// 1. 기다린 뒤에 호출
const user = await getUser();
const posts = await getPosts();

// 2. 둘 다 호출한 뒤에 기다리기
const p1 = getUser();
const p2 = getPosts();
const user = await p1;
const posts = await p2;

// 3. 둘 다 호출하고 묶어서 기다리기
const [user, posts] = await Promise.all([
  getUser(),
  getPosts(),
]);`,
        rows: [
          ['1번은 3초', 'await에서 1초 멈춰서 getPosts()는 1초에야 호출돼요. 거기서 2초가 더 걸려요.'],
          ['2번은 2초', '둘 다 0초에 호출돼요. p1을 기다리는 1초 동안 p2도 진행돼서 남은 1초만 기다려요.'],
          ['3번은 2초', '둘 다 0초에 호출돼요. Promise.all은 요청을 보내지 않고, 묶어서 기다리게만 해요.'],
          [
            '2번보다 3번이 나은 이유',
            '2번은 p1을 기다리는 사이 p2가 먼저 실패하면 그 실패를 받을 곳이 없어요. 3번은 둘의 실패를 한곳에서 받아요.',
          ],
        ],
      },
      {
        title: 'Promise.all',
        rows: [
          ['걸리는 시간', '함께 출발하니 가장 느린 요청만큼 걸려요. 1초와 2초면 2초예요.'],
          ['결과 순서', '끝난 순서가 아니라 넣은 순서예요. 늦게 끝나도 첫 번째로 넣었으면 첫 번째 자리예요.'],
          [
            'const [user, posts] =',
            '배열 구조 분해 할당이에요. 배열은 순서로, 객체는 키 이름으로 꺼내요. 튜플은 TypeScript 타입 이름이에요.',
          ],
          ['하나가 실패하면', '기다리지 않고 바로 전체가 실패해요. 성공한 값도 못 받아요.'],
          ['나머지 요청은', '취소되지 않아요. 결과만 버려져요.'],
          ['없어도 되는 데이터', '그 Promise에만 .catch(() => null)을 붙여요.'],
          ['꼭 필요한 데이터', '실패하게 두고 바깥 try/catch에서 에러 화면을 보여줘요.'],
        ],
      },
      {
        title: 'Promise.allSettled',
        text: '성공한 것만이라도 써야 하거나, 실패 이유를 각각 봐야 할 때 써요.',
        code: `const [user, posts] = await Promise.allSettled([
  getUser(),
  getPosts(),
]);
// { status: 'fulfilled', value: ... }
// { status: 'rejected', reason: ... }
if (user.status === 'fulfilled') {
  showUser(user.value);
}`,
        rows: [
          ['하나가 실패하면', '멈추지 않고 전부 끝날 때까지 기다려요.'],
          ['1초에 실패, 2초에 성공이면', 'all은 1초에 거부되고, allSettled는 2초에 이행돼요.'],
          ['결과 모양', '값이 바로 오지 않아요. status를 확인하고 value나 reason을 꺼내요.'],
        ],
      },
      {
        title: '면접에서는 이렇게',
        rows: [
          [
            'Promise가 뭔가요?',
            '아직 끝나지 않은 작업의 결과를 나타내는 객체입니다. 대기 상태로 시작해서 성공하면 값을, 실패하면 이유를 갖게 되고, 한 번 정해지면 바뀌지 않습니다.',
          ],
          [
            'async와 await는요?',
            'async는 함수가 항상 Promise를 반환하게 하는 키워드입니다. await는 Promise가 끝날 때까지 그 함수만 멈췄다가 결과 값을 꺼내는 키워드입니다. 덕분에 비동기 코드를 위에서 아래로 읽히게 쓸 수 있습니다.',
          ],
          [
            'Promise.all과 allSettled는 어떻게 다른가요?',
            'all은 모두 이행되면 넣은 순서대로 값을 주고, 하나라도 거부되면 바로 거부됩니다. allSettled는 전부 끝날 때까지 기다렸다가 각각의 성공과 실패를 알려 줍니다. 전부 있어야 하면 all, 일부만이라도 쓰려면 allSettled를 씁니다.',
          ],
          [
            '실행 순서는 어떻게 되나요?',
            'await는 오른쪽을 바로 실행한 뒤 함수를 빠져나오고, 나머지 코드는 기다리던 Promise가 완료된 시점에 마이크로태스크 큐에 들어갑니다. 그래서 호출한 쪽 코드는 계속 진행됩니다.',
          ],
        ],
      },
    ],
  },
];

export function studyNoteText({ summary, sections }: StudyNote) {
  return [
    summary,
    ...sections.map(({ title, text, code, rows }) =>
      [`■ ${title}`, text, code, rows?.map(([key, value]) => `· ${key}\n  → ${value}`).join('\n')]
        .filter(Boolean)
        .join('\n\n')
    ),
  ].join('\n\n\n');
}
