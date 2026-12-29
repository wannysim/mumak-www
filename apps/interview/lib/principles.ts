export const chapters = [
  {
    title: '실행 순서와 상태',
    lessons: [
      {
        id: 'event-loop',
        title: '작업 큐의 우선순위',
        steps: [
          {
            label: '동기 실행',
            state: 'A → D',
          },
          {
            label: '마이크로태스크',
            state: 'C',
          },
          {
            label: '다음 타이머',
            state: 'B',
          },
        ],
        rule: '현재 스크립트가 끝나면 브라우저는 마이크로태스크 큐를 비워요. 타이머 콜백 하나가 끝날 때마다 다음 타이머로 넘어가기 전에 이 과정을 반복해요. 이 실험은 같은 창에서 등록한 0ms 타이머를 등록 순서대로 다뤄요.',
        prompt: 'C 안에서 Promise.resolve().then으로 E를 예약하면?',
        answer: 'A D C E B. 큐를 비우는 도중 추가한 E도 다음 타이머보다 앞서요.',
      },
      {
        id: 'await-order',
        title: 'await에서 나뉘는 함수',
        steps: [
          {
            label: '바로 호출',
            state: '1 → 3',
          },
          {
            label: '호출한 쪽으로',
            state: '6',
          },
          {
            label: '나머지 재개',
            state: '2 → 5 → 4',
          },
        ],
        rule: 'async 함수도 첫 await까지는 바로 실행돼요. await는 오른쪽 함수를 먼저 호출하고, 결과가 이미 준비됐어도 지금 함수를 빠져나가요. 기다리던 Promise가 끝나면 await 다음 줄부터 마이크로태스크로 줄을 서요.',
        prompt: 'load에서 save() 앞의 await를 지우면?',
        answer: '1 3 2 6 5 4. load가 멈추지 않으니 2까지 출력한 뒤에야 호출한 쪽의 6으로 돌아가요.',
      },
      {
        id: 'closures',
        title: '함수가 읽는 변수',
        steps: [
          {
            label: '생성',
            state: 'value = 1',
          },
          {
            label: '연결',
            state: 'read → value',
          },
          {
            label: '변경 후 호출',
            state: 'read() → 2',
          },
        ],
        rule: '함수는 정의된 환경의 변수에 접근해요. 같은 환경에서 대입하면 나중에 호출한 함수도 그 변화를 봐요.',
        prompt: '팩토리를 두 번 호출해 각각 카운터를 만들면?',
        answer: '호출마다 지역 변수가 새로 생겨 한 카운터의 증가가 다른 쪽에 전파되지 않아요.',
      },
      {
        id: 'state-snapshot',
        title: '교체와 누적',
        steps: [
          {
            label: '렌더',
            state: 'count = 0',
          },
          {
            label: '교체 예약',
            state: '1 → 1 → 1',
          },
          {
            label: '다음 렌더',
            state: 'count = 1',
          },
        ],
        rule: '핸들러가 보는 값은 한 렌더에 묶여 있어요. 업데이트 함수는 큐에서 앞선 계산 결과를 인자로 받아요.',
        prompt: '5로 교체한 뒤 +1 함수를 두 번 넣으면?',
        answer: '5 → 6 → 7. 교체 이후부터는 각 함수가 직전 결과를 사용해요.',
      },
      {
        id: 'derived-state',
        title: '원본과 파생 값',
        steps: [
          {
            label: '원본',
            state: '[2, 3]',
          },
          {
            label: '렌더',
            state: '2 + 3 = 5',
          },
          {
            label: '수량 변경',
            state: '[2, 4] → 6',
          },
        ],
        rule: '원본에서 매번 계산하면 두 값이 어긋날 중간 상태가 사라져요. 캐시는 계산을 건너뛰는 최적화예요.',
        prompt: '주문 당시의 가격도 현재 상품에서 읽으면 될까요?',
        answer: '가격이 바뀌면 과거 주문까지 변해요. 확정 시점의 가격은 별도 사실로 보관해요.',
      },
      {
        id: 'keys',
        title: '위치와 정체성',
        steps: [
          {
            label: '삭제 전',
            state: '0:A  1:B',
          },
          {
            label: 'A 삭제',
            state: '0:B',
          },
          {
            label: '키가 B라면',
            state: 'B → B의 입력',
          },
        ],
        rule: '같은 부모 아래 같은 타입의 항목은 키로 이전 인스턴스와 연결돼요. 위치를 키로 쓰면 자리가 바뀔 때 다른 항목의 상태를 물려받아요.',
        prompt: '매 렌더마다 새 UUID를 만들면?',
        answer: '모든 키가 달라져 매번 새로 마운트되고 입력 상태와 포커스를 잃을 수 있어요.',
      },
      {
        id: 'union',
        title: '가능한 상태만 표현하기',
        steps: [
          {
            label: '초기',
            state: 'idle',
          },
          {
            label: '요청',
            state: 'loading',
          },
          {
            label: '완료',
            state: 'success 또는 error',
          },
        ],
        rule: '태그 하나로 경우를 나누면 각 경우에서 필요한 데이터만 읽을 수 있어요. 독립된 불리언 두 개는 네 조합을 허용해요.',
        prompt: '새로고침 중에도 이전 데이터를 보여주려면?',
        answer: '이전 데이터가 필수인 refreshing 상태를 추가하면 로딩 중 데이터 유무를 추측할 필요가 없어요.',
      },
      {
        id: 'race',
        title: '응답의 소유권',
        steps: [
          {
            label: '요청',
            state: 'A₁ → AB₂',
          },
          {
            label: '먼저 도착',
            state: 'AB₂ ✓',
          },
          {
            label: '늦게 도착',
            state: 'A₁ ×',
          },
        ],
        rule: '시작 순서와 완료 순서는 달라요. 화면을 바꿀 권한을 최신 요청 번호에 주고 성공과 실패 모두 검사해요.',
        prompt: '검색어가 A → AB → A로 돌아왔다면?',
        answer: '문자열만 비교하면 첫 A도 통과해요. 매 요청마다 다른 번호가 필요해요.',
      },
      {
        id: 'search-reducer',
        title: '허용되는 전이',
        steps: [
          {
            label: '시작',
            state: 'loading #7',
          },
          {
            label: '성공',
            state: 'success #7',
          },
          {
            label: '뒤늦은 오류',
            state: '상태 유지',
          },
        ],
        rule: '요청 번호가 같아도 이미 완료했다면 전이를 거부해요. 현재 상태와 이벤트를 함께 검사하는 것이 상태 머신의 역할이에요.',
        prompt: 'reset 직후 #7 성공이 오면?',
        answer: 'idle에는 진행 중인 요청이 없어 응답을 버려요. 이전 데이터가 다시 나타나지 않아요.',
      },
      {
        id: 'optimistic',
        title: '겹친 변경 되돌리기',
        steps: [
          {
            label: '원본',
            state: '10',
          },
          {
            label: 'A와 B 적용',
            state: '10 + 1 + 2',
          },
          {
            label: 'A 실패',
            state: '10 + 2 = 12',
          },
        ],
        rule: '변경마다 식별자를 붙이고 확정된 값에 대기 중인 변경을 다시 적용해요. 전체 스냅샷 복원은 나중 변경까지 지울 수 있어요.',
        prompt: '두 변경이 모두 이름 교체라면?',
        answer: '교체는 순서에 따라 결과가 달라요. 버전과 적용 순서를 확인하고 충돌 시 서버 값을 다시 읽어요.',
      },
      {
        id: 'idempotence',
        title: '재시도와 중복 효과',
        steps: [
          {
            label: '첫 요청',
            state: 'K → 결제 1건',
          },
          {
            label: '응답 유실',
            state: '클라이언트 대기',
          },
          {
            label: '재시도',
            state: 'K → 기존 결과',
          },
        ],
        rule: '같은 의도를 같은 키로 묶고 서버가 키 선점과 결과 기록을 일관되게 처리해야 해요. 동시에 도착해도 한 요청만 실행권을 얻어야 해요.',
        prompt: '같은 키에 금액이 다른 요청이 오면?',
        answer: '원래 요청의 내용과 대조해 충돌로 거절해요. 새 의도에는 새 키가 필요해요.',
      },
      {
        id: 'testing',
        title: '관찰할 수 있는 계약',
        steps: [
          {
            label: '준비',
            state: '빈 장바구니',
          },
          {
            label: '행동',
            state: '상품 2개 추가',
          },
          {
            label: '관찰',
            state: '수량 2 · 합계 표시',
          },
        ],
        rule: '사용자가 관찰할 결과를 검증하면 내부 저장 방식이 바뀌어도 테스트가 의미를 유지해요.',
        prompt: '합계만 검사하면 어떤 오류를 놓칠까요?',
        answer: '같은 합계의 다른 상품이 담겨도 통과해요. 상품명과 수량도 함께 확인해요.',
      },
    ],
  },
  {
    title: '값과 인덱스',
    lessons: [
      {
        id: 'money',
        title: '표현 가능한 수',
        steps: [
          {
            label: '십진수',
            state: '0.1',
          },
          {
            label: '이진수',
            state: '0.000110011…',
          },
          {
            label: '센트 단위',
            state: '10 + 20 = 30',
          },
        ],
        rule: '유한한 이진 소수의 분모는 2의 거듭제곱이에요. 1/10은 근삿값으로 저장되므로 최소 화폐 단위의 안전 정수로 합산해요.',
        prompt: '1원을 세 명에게 나누면?',
        answer: '정수로도 나머지는 생겨요. 한 명에게 1원을 배정하는 등 합계를 보존할 규칙이 필요해요.',
      },
      {
        id: 'cart',
        title: '누적 합과 할인 범위',
        steps: [
          {
            label: '품목',
            state: '100×2, 50×1',
          },
          {
            label: '소계',
            state: '0 → 200 → 250',
          },
          {
            label: '쿠폰 80',
            state: '250 − 80 = 170',
          },
        ],
        rule: '매 단계의 누적값은 지금까지 읽은 품목의 합이에요. 주문 전체에 적용하는 할인은 합산 후 한 번만 빼요.',
        prompt: '쿠폰이 300원이라면?',
        answer: '차액 −50을 하한 0으로 제한해요. 각 품목에서 빼면 할인 횟수가 달라져요.',
      },
      {
        id: 'map',
        title: '탐색 비용을 미리 지불하기',
        steps: [
          {
            label: '목록',
            state: 'A B C',
          },
          {
            label: '색인',
            state: 'A↦0 B↦1 C↦2',
          },
          {
            label: '조회',
            state: 'C → 2',
          },
        ],
        rule: '목록을 한 번 읽어 키와 위치를 연결하면 반복 탐색을 평균 상수 시간 조회로 바꿀 수 있어요. 그만큼 저장 공간을 더 써요.',
        prompt: '첫 번째 중복만 남기려면?',
        answer: '키가 없을 때만 삽입해요. 뒤에서 같은 키를 덮어쓰면 마지막 값이 남아요.',
      },
      {
        id: 'events',
        title: '처음 본 항목 유지',
        steps: [
          {
            label: '입력',
            state: 'A₁ B A₂',
          },
          {
            label: '방문 집합',
            state: '∅ → A → A,B',
          },
          {
            label: '결과',
            state: 'A₁ B',
          },
        ],
        rule: '왼쪽부터 읽고 처음 보는 ID만 결과에 추가하면 입력 순서와 첫 객체가 함께 유지돼요.',
        prompt: 'A₁과 A₂가 서로 다른 객체라면?',
        answer: '객체 자체를 집합에 넣으면 두 참조가 달라요. 중복 기준인 ID를 저장해야 해요.',
      },
      {
        id: 'movie-pages',
        title: '순서와 값 분리',
        steps: [
          {
            label: '첫 페이지',
            state: 'A=4 B=3',
          },
          {
            label: '다음 페이지',
            state: 'A=0',
          },
          {
            label: '최종',
            state: 'A=0 B=3',
          },
        ],
        rule: 'Map의 기존 키를 갱신해도 삽입 순서는 유지돼요. 값의 참·거짓과 키 존재 여부를 구분해요.',
        prompt: '갱신 전에 A를 지웠다가 넣으면?',
        answer: '새로 삽입한 A가 B 뒤로 이동해 최초 등장 순서가 깨져요.',
      },
      {
        id: 'report-notices',
        title: '관계의 중복 제거',
        steps: [
          {
            label: '신고',
            state: 'A→C A→C B→C',
          },
          {
            label: '역색인',
            state: 'C ← {A,B}',
          },
          {
            label: '기준 2',
            state: 'A와 B에 알림',
          },
        ],
        rule: '대상별로 신고자 집합을 만들면 한 사람이 같은 대상을 여러 번 신고해도 한 표예요. 제재된 대상의 집합만 순회해 알림을 더해요.',
        prompt: 'A가 D도 신고했고 D는 한 표라면?',
        answer: 'D는 기준에 못 미쳐 A의 알림은 여전히 한 건이에요.',
      },
    ],
  },
  {
    title: '연속 구간과 경계',
    lessons: [
      {
        id: 'window-fixed',
        title: '겹치는 합 재사용',
        steps: [
          {
            label: '폭 2',
            state: '[2 5] 3 = 7',
          },
          {
            label: '이동',
            state: '7 − 2 + 3',
          },
          {
            label: '다음',
            state: '2 [5 3] = 8',
          },
        ],
        rule: '인접한 두 창의 내부는 같아요. 나가는 값과 들어오는 값만 반영하면 창마다 다시 더할 필요가 없어요.',
        prompt: '모두 음수일 때 최대값을 0으로 시작하면?',
        answer: '존재하지 않는 빈 창이 이겨요. 첫 유효한 창의 합으로 시작해요.',
      },
      {
        id: 'window-unique',
        title: '중복을 없애는 왼쪽 경계',
        steps: [
          {
            label: '초기',
            state: '[a b]',
          },
          {
            label: '추가',
            state: '[a b b]',
          },
          {
            label: '축소',
            state: 'a b [b]',
          },
        ],
        rule: '중복된 문자 이전 위치를 지나야 유효한 창이 돼요. 왼쪽 경계는 뒤로 가지 않아 각 문자를 상수 번만 처리해요.',
        prompt: 'abba의 마지막 a에서 왼쪽을 1로 옮겨도 될까요?',
        answer: '이미 2까지 전진했어요. 1로 돌아가면 b가 두 번 들어오므로 기존 경계와 후보 중 큰 값을 써요.',
      },
      {
        id: 'window-min-sum',
        title: '양수와 단조성',
        steps: [
          {
            label: '목표 5',
            state: '[2 3] = 5',
          },
          {
            label: '축소',
            state: '2 [3] = 3',
          },
          {
            label: '확장',
            state: '2 [3 5] → [5]',
          },
        ],
        rule: '양수만 있으면 오른쪽을 늘릴수록 합이 커지고 왼쪽을 빼면 작아져요. 목표 이상인 동안 줄여 최단 길이를 기록해요.',
        prompt: '음수를 허용하면 왜 깨질까요?',
        answer: '[-2,5]의 합은 3이지만 앞을 빼면 5예요. 목표 미달이어도 축소가 유리할 수 있어요.',
      },
      {
        id: 'window-k-distinct',
        title: '개수와 종류 수',
        steps: [
          {
            label: 'K=2',
            state: '[a a b]',
          },
          {
            label: '추가',
            state: 'a:2 b:1 c:1',
          },
          {
            label: '축소',
            state: 'a a [b c]',
          },
        ],
        rule: '빈도가 0이 되는 순간에만 종류가 사라져요. 종류 수가 K를 넘으면 다시 조건을 만족할 때까지 왼쪽을 줄여요.',
        prompt: 'a 하나만 빼면?',
        answer: 'a가 하나 남아 여전히 세 종류예요. 두 번째 a까지 빼야 해요.',
      },
      {
        id: 'window-cover',
        title: '필요량을 채우는 창',
        steps: [
          {
            label: '목표',
            state: 'A×2 B×1',
          },
          {
            label: '입력',
            state: 'X A B A',
          },
          {
            label: '최소',
            state: 'X [A B A]',
          },
        ],
        rule: '각 문자가 필요한 횟수에 도달한 종류를 세요. 모두 채웠을 때만 왼쪽을 줄여 더 짧은 후보를 찾아요.',
        prompt: 'A가 세 개일 때 하나 빼면?',
        answer: '두 개가 남아 여전히 충족해요. 필요량 아래로 떨어질 때만 충족 종류를 줄여요.',
      },
      {
        id: 'prefix-sum',
        title: '두 경계의 차이',
        steps: [
          {
            label: '입력',
            state: '1 −1 2',
          },
          {
            label: '누적',
            state: '0 → 1 → 0 → 2',
          },
          {
            label: '목표 2',
            state: '2 − 0 두 번',
          },
        ],
        rule: '끝 누적합에서 목표를 빼면 필요한 시작 누적합이에요. 같은 합이 나온 경계마다 서로 다른 구간을 만들어요.',
        prompt: '목표 0에서 현재 합을 먼저 등록하면?',
        answer: '자기 자신과의 차이도 0이라 빈 구간이 섞여요. 조회 후 등록해요.',
      },
      {
        id: 'intervals',
        title: '정렬로 비교 범위 줄이기',
        steps: [
          {
            label: '정렬',
            state: '[1,5] [2,3] [5,7]',
          },
          {
            label: '포함',
            state: '[1,5] 유지',
          },
          {
            label: '접점',
            state: '[1,7]',
          },
        ],
        rule: '시작점 순서로 읽으면 이미 끝난 구간은 다시 겹치지 않아요. 마지막 구간의 끝점은 기존 값과 새 값 중 큰 쪽이에요.',
        prompt: '끝을 제외하는 구간에서 접점도 겹칠까요?',
        answer: '[1,5)와 [5,7)은 공유하는 점이 없어요. 겹침만 합친다면 엄격한 부등식을 써요.',
      },
      {
        id: 'lower-bound',
        title: '답을 놓치지 않는 이분 탐색',
        steps: [
          {
            label: '목표 2',
            state: '1 2 2 4',
          },
          {
            label: '중간 2번',
            state: 'hi = 2',
          },
          {
            label: '경계',
            state: '1 [2] 2 4',
          },
        ],
        rule: 'lo 왼쪽은 목표 미만, hi부터는 목표 이상으로 확정해요. 같은 값도 첫 위치 후보이므로 hi를 중간 위치로 옮겨요.',
        prompt: '목표가 5라면?',
        answer: '모든 원소가 작아서 lo와 hi가 배열 길이 4에서 만나요.',
      },
      {
        id: 'visible-rows',
        title: '픽셀을 행으로 변환하기',
        steps: [
          {
            label: '행 높이 10',
            state: '[0,10) [10,20)',
          },
          {
            label: '화면',
            state: '[9,20)',
          },
          {
            label: '행 범위',
            state: '[0,2)',
          },
        ],
        rule: '시작은 내림해 걸친 첫 행을 포함하고 끝은 올림해 마지막 행 다음을 구해요. 화면 끝과 시작이 같은 행은 제외해요.',
        prompt: '끝을 21로 늘리면?',
        answer: '세 번째 행의 1픽셀이 보여요. 행이 충분하면 끝 인덱스가 3이 돼요.',
      },
    ],
  },
  {
    title: '참조와 자료구조',
    lessons: [
      {
        id: 'list-basic',
        title: '양 끝의 일관성',
        steps: [
          {
            label: '빈 목록',
            state: 'head = tail = ∅',
          },
          {
            label: 'A 추가',
            state: 'head → A ← tail',
          },
          {
            label: 'B 추가',
            state: 'A → B ← tail',
          },
        ],
        rule: '첫 노드는 양 끝을 동시에 맡아요. 끝 노드를 유지하면 매번 처음부터 걷지 않고 새 노드를 붙일 수 있어요.',
        prompt: '마지막 한 노드를 삭제하면?',
        answer: '두 참조를 모두 비우고 크기를 0으로 만들어요. tail만 남으면 다음 삽입이 끊어진 노드에 붙을 수 있어요.',
      },
      {
        id: 'list-reverse',
        title: '끊기 전에 보관하기',
        steps: [
          {
            label: '시작',
            state: 'A → B → C',
          },
          {
            label: '다음 보관',
            state: 'next = B',
          },
          {
            label: '방향 전환',
            state: '∅ ← A   B → C',
          },
        ],
        rule: '뒤집은 앞부분과 아직 읽지 않은 뒷부분을 따로 유지해요. 다음 노드를 저장해야 연결을 바꾼 후에도 나머지로 이동할 수 있어요.',
        prompt: 'B를 처리한 직후 두 부분은?',
        answer: 'B → A → ∅ 와 C → ∅예요. 마지막까지 처리하면 C가 새 머리가 돼요.',
      },
      {
        id: 'list-cycle',
        title: '속도 차이와 나머지',
        steps: [
          {
            label: '구조',
            state: 'A → B → C → B…',
          },
          {
            label: '두 배속과 만남',
            state: 'C에서 일치',
          },
          {
            label: '한쪽을 A로',
            state: 'A→B, C→B',
          },
        ],
        rule: '한 칸과 두 칸씩 이동해 만나면 거리 차이인 느린 쪽의 이동 거리가 순환 길이의 배수예요. 그래서 머리와 만난 지점에서 한 칸씩 함께 걸으면, 한쪽이 몇 바퀴를 더 돌더라도 입구에서 만나요.',
        prompt: '값이 같은 두 노드도 만남일까요?',
        answer: '서로 다른 노드일 수 있어요. 같은 객체를 가리킬 때만 만남으로 판정해요.',
      },
      {
        id: 'list-deque',
        title: '양방향 연결 복구',
        steps: [
          {
            label: '초기',
            state: 'A ⇄ B ⇄ C',
          },
          {
            label: '앞 제거',
            state: 'head → B',
          },
          {
            label: '복구',
            state: '∅ ← B ⇄ C',
          },
        ],
        rule: '한쪽 끝을 옮길 때 새 끝에서 이전 노드로 가는 링크도 끊어야 역방향으로 삭제한 노드에 닿지 않아요.',
        prompt: '뒤에서 C를 제거하면?',
        answer: 'head와 tail 모두 B를 가리키고 B의 두 링크는 비어요.',
      },
      {
        id: 'lru-cache',
        title: '탐색과 순서 갱신 분리',
        steps: [
          {
            label: '오래된 순',
            state: 'A ⇄ B',
          },
          {
            label: 'A 조회',
            state: 'B ⇄ A',
          },
          {
            label: 'C 삽입',
            state: 'A ⇄ C',
          },
        ],
        rule: '용량 2에서 가장 오래된 B가 나가요. 키로 노드를 찾는 해시 색인과 노드를 바로 떼어 붙이는 이중 연결 리스트를 조합해요.',
        prompt: '기존 A의 값을 갱신하면?',
        answer: 'A가 가장 최근이 돼 C ⇄ A가 돼요. 키 개수는 그대로라 퇴출은 없어요.',
      },
      {
        id: 'list-random',
        title: '참조 관계 복제',
        steps: [
          {
            label: '원본',
            state: 'A.random → B',
          },
          {
            label: '대응',
            state: 'A↦A′  B↦B′',
          },
          {
            label: '복사',
            state: 'A′.random → B′',
          },
        ],
        rule: '모든 복사 노드를 먼저 만들면 앞으로 가는 참조와 자기 참조도 연결할 수 있어요. 원본 한 개에 복사본 한 개가 대응해요.',
        prompt: '두 노드가 같은 대상을 가리키면?',
        answer: '복사 후에도 두 포인터가 같은 복사본을 공유해야 해요. 매번 새로 만들면 관계가 달라져요.',
      },
      {
        id: 'brackets',
        title: '가장 최근에 연 쌍',
        steps: [
          {
            label: '입력 ([',
            state: '스택 ( [',
          },
          {
            label: '입력 ]',
            state: '스택 (',
          },
          {
            label: '입력 )',
            state: '스택 ∅',
          },
        ],
        rule: '중첩된 구조는 가장 안쪽부터 닫혀요. 닫는 기호는 스택 맨 위와 종류가 맞아야 하고 마지막에는 스택이 비어야 해요.',
        prompt: '([)]도 개수는 맞는데 왜 실패할까요?',
        answer: '첫 닫는 괄호가 )인데 맨 위는 [예요. 열린 순서와 닫힌 순서가 교차해요.',
      },
      {
        id: 'next-warmer',
        title: '아직 답이 없는 날',
        steps: [
          {
            label: '기온',
            state: '20 18 21',
          },
          {
            label: '대기 인덱스',
            state: '[0,1]',
          },
          {
            label: '21 도착',
            state: '1↦1일 0↦2일',
          },
        ],
        rule: '현재보다 낮은 기온의 날을 위에서부터 꺼내요. 스택은 아래에서 위로 갈수록 기온이 같거나 낮아요. 각 날은 한 번 들어가고 최대 한 번 빠져 전체가 O(n)이에요.',
        prompt: '20 다음에도 20이라면?',
        answer: '더 따뜻하지 않아 둘 다 남아요. 다음 21에서 각각 2일과 1일로 확정돼요.',
      },
      {
        id: 'heap-kth',
        title: '상위 K개의 문턱',
        steps: [
          {
            label: 'K=2',
            state: '4, 1 → [1,4]',
          },
          {
            label: '3 도착',
            state: '1 제거',
          },
          {
            label: '최소 힙',
            state: '[3,4] → 3',
          },
        ],
        rule: '큰 값 두 개만 남기면 그중 작은 값이 두 번째로 커요. 루트보다 작은 새 값은 상위 두 값을 바꿀 수 없어요.',
        prompt: '4가 하나 더 들어오면?',
        answer: '중복도 한 자리씩 차지해 [4,4]가 되고 문턱은 4로 올라가요.',
      },
    ],
  },
  {
    title: '탐색과 최적화',
    lessons: [
      {
        id: 'tree-level',
        title: '한 층의 경계 고정',
        steps: [
          {
            label: '현재 큐',
            state: '[A,B]',
          },
          {
            label: 'A의 자식 추가',
            state: '[B,C,D]',
          },
          {
            label: 'B 처리 완료',
            state: '[C,D,E]',
          },
        ],
        rule: '층을 시작할 때 큐 길이를 고정하면 처리 중 추가된 자식은 다음 층까지 기다려요. 부모 순서와 자식의 좌우 순서가 보존돼요.',
        prompt: '반복 중 큐가 빌 때까지 꺼내면?',
        answer: '자식까지 같은 층에 들어가 깊이 정보가 사라져요.',
      },
      {
        id: 'graph-distance',
        title: '거리 순으로 퍼지는 탐색',
        steps: [
          {
            label: '거리 0',
            state: 'A',
          },
          {
            label: '거리 1',
            state: 'B C',
          },
          {
            label: '거리 2',
            state: 'B→D, C→D',
          },
        ],
        rule: '간선 비용이 같으면 먼저 들어온 정점의 거리가 더 길 수 없어요. 큐에 넣을 때 방문 표시하면 D를 한 번만 예약해요.',
        prompt: '직행 비용 10, 두 간선 비용이 각각 1이면?',
        answer:
          '간선 수가 적은 길이 더 비싸요. 음이 아닌 비용에서는 누적 비용이 작은 정점부터 확정하는 다익스트라를 써요.',
      },
      {
        id: 'moving-marker',
        title: '위치와 시간을 함께 탐색하기',
        steps: [
          {
            label: '시작',
            state: '추적 2 · 목표 3',
          },
          {
            label: '1초',
            state: '{1,3,4} · 목표 4',
          },
          {
            label: '교집합',
            state: '4에서 만남',
          },
        ],
        rule: '매초 가능한 위치의 집합을 새로 만들고 같은 초의 목표 위치와 비교해요. 목표가 움직여 예전에 방문한 칸도 다시 필요할 수 있어요.',
        prompt: '처음부터 같은 칸이라면?',
        answer: '이동 전에 비교해야 0초를 돌려줘요. 첫 이동부터 검사하면 놓쳐요.',
      },
      {
        id: 'dependency-cycle',
        title: '선행 조건을 지워 나가기',
        steps: [
          {
            label: '의존',
            state: 'A→B, B⇄C',
          },
          {
            label: 'A 제거',
            state: 'B⇄C',
          },
          {
            label: '진입 차수',
            state: 'B=1 C=1',
          },
        ],
        rule: '들어오는 간선이 없는 작업부터 완료해요. 작업이 남았는데 시작할 수 없다면 선행 조건을 거슬러 가다 같은 정점을 다시 만나게 돼요.',
        prompt: '서로 같은 간선이 두 개라면?',
        answer: '두 번 셌다면 제거도 두 번 해야 해요. 한쪽만 중복 제거하면 가짜 순환이 생겨요.',
      },
      {
        id: 'cursor-history',
        title: '방문한 토큰으로 종료하기',
        steps: [
          {
            label: '응답',
            state: 'A→B, B→A',
          },
          {
            label: '방문',
            state: '[A,B]',
          },
          {
            label: '다음 A',
            state: '이미 방문 → 종료',
          },
        ],
        rule: '토큰을 정점으로 보면 각 페이지에서 나가는 간선은 최대 하나예요. 이미 읽은 토큰 뒤로는 같은 경로가 반복돼요.',
        prompt: 'B의 응답이 없다면?',
        answer: '확인할 수 있는 A만 기록하고 멈춰요. 다음 토큰이 있다고 응답도 있는 건 아니에요.',
      },
      {
        id: 'coin-change',
        title: '작은 최적해 재사용하기',
        steps: [
          {
            label: '동전',
            state: '1, 3, 4',
          },
          {
            label: '금액 6',
            state: '5+1, 3+3, 2+4',
          },
          {
            label: '최소',
            state: '3 + 3 → 2개',
          },
        ],
        rule: '마지막 동전 하나를 빼면 더 작은 금액의 문제예요. 나머지의 최소 개수에 1을 더한 후보 중 가장 작은 것을 택해요.',
        prompt: '큰 동전부터 고르면?',
        answer: '4 + 1 + 1로 세 개가 필요해요. 첫 선택이 가장 커도 전체 개수는 최소가 아닐 수 있어요.',
      },
      {
        id: 'combinations',
        title: '중복 없는 탐색 트리',
        steps: [
          {
            label: '1부터 3 중 둘',
            state: '첫 선택 1 또는 2',
          },
          {
            label: '1의 자식',
            state: '[1,2] [1,3]',
          },
          {
            label: '2의 자식',
            state: '[2,3]',
          },
        ],
        rule: '마지막 값보다 큰 수만 이어 붙이면 각 집합은 오름차순 경로 하나로 표현돼요. 남은 수가 부족한 가지는 잘라요.',
        prompt: '0개를 고르는 방법은 몇 개일까요?',
        answer: '아무것도 고르지 않는 한 가지예요. 결과는 빈 조합 하나를 담은 [[]]예요.',
      },
    ],
  },
  {
    title: '비동기와 인터페이스',
    lessons: [
      {
        id: 'queue',
        title: '동시 실행과 결과 순서',
        steps: [
          {
            label: '한도 2',
            state: 'A B 실행, C 대기',
          },
          {
            label: 'B 완료',
            state: 'A C 실행',
          },
          {
            label: '완료 B C A',
            state: '결과 [A,B,C]',
          },
        ],
        rule: '빈 실행 슬롯이 생길 때만 대기 작업을 시작해요. 완료 순서가 달라도 입력 위치에 결과를 쓰면 순서가 보존돼요.',
        prompt: '이미 실행 중인 Promise를 받으면?',
        answer: '작업이 시작된 뒤라 동시 실행을 제어하기 어려워요. 호출 시 시작하는 함수를 받아야 해요.',
      },
      {
        id: 'emitter',
        title: '구독의 생명주기',
        steps: [
          {
            label: '등록',
            state: 'on A, once B',
          },
          {
            label: '첫 발행',
            state: 'A → B',
          },
          {
            label: '두 번째',
            state: 'A',
          },
        ],
        rule: '이벤트별로 등록 순서를 유지하고 일회성 구독은 첫 전달 이후 제거해요. 같은 ID라도 다른 이벤트의 구독은 독립적이에요.',
        prompt: 'A와 C 중 A를 빼고 다시 넣으면?',
        answer: '재등록은 새 삽입이므로 다음 전달 순서는 C → A예요.',
      },
      {
        id: 'debounce-log',
        title: '마지막 입력으로 예약 갱신',
        steps: [
          {
            label: '대기 5',
            state: '입력 0 → 예약 5',
          },
          {
            label: '입력 3',
            state: '5 취소 → 예약 8',
          },
          {
            label: '입력 8',
            state: '저장 8 → 예약 13',
          },
        ],
        rule: '대기 시간이 지나기 전의 입력만 직전 예약을 대체해요. 이 문제는 정확히 같은 시각에는 저장을 먼저 처리해요.',
        prompt: '마지막 입력이 8 대신 7이면?',
        answer: '예약 8도 취소돼 12에 한 번만 저장해요. 계속 입력하면 저장이 계속 밀릴 수 있어요.',
      },
      {
        id: 'tab-focus',
        title: '순환하는 인덱스',
        steps: [
          {
            label: '활성',
            state: 'A · C',
          },
          {
            label: 'C에서 오른쪽',
            state: 'C → A',
          },
          {
            label: 'A에서 왼쪽',
            state: 'A → C',
          },
        ],
        rule: '활성 인덱스만 모으면 양 끝을 연결한 고리가 돼요. 왼쪽 이동은 길이를 더한 뒤 나머지를 구해 음수 인덱스를 피해요.',
        prompt: '활성 탭이 하나라면?',
        answer: '길이 1로 나눈 나머지는 항상 0이라 어느 방향으로 가도 같은 탭이에요.',
      },
    ],
  },
];
export const principles = new Map(
  chapters.flatMap(chapter =>
    chapter.lessons.map(
      (lesson, index) =>
        [
          lesson.id,
          {
            ...lesson,
            chapter: chapter.title,
            position: index + 1,
            total: chapter.lessons.length,
            previous: chapter.lessons[index - 1]?.id,
            next: chapter.lessons[index + 1]?.id,
          },
        ] as const
    )
  )
);
