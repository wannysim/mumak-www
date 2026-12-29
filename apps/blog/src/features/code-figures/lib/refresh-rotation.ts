type Sender = 'tabA' | 'tabB' | 'attacker';

const SENDERS: Sender[] = ['tabA', 'tabB', 'attacker'];

/** 토큰은 발급 순서대로 1부터 센다. 끊기기 전까지는 마지막에 발급한 토큰만 살아 있다. */
interface Rotation {
  issued: number;
  held: Record<Sender, number>;
  lastRequest?: { sender: Sender; token: number };
  isCut: boolean;
}

/**
 * refresh 요청이 도착한 순서대로 서버의 판정을 되풀이한다.
 * 탭 둘은 쿠키를 함께 쓴다. 줄을 서면 뒤의 탭이 바뀐 쿠키를 싣고, 아니면 이미 1번을 싣고 떠난 뒤다.
 */
function replay(arrivals: Sender[], tabsTakeTurns: boolean): Rotation {
  const rotation: Rotation = { issued: 1, held: { tabA: 1, tabB: 1, attacker: 1 }, isCut: false };
  for (const sender of arrivals) {
    const token = rotation.held[sender];
    rotation.lastRequest = { sender, token };
    if (token !== rotation.issued) {
      rotation.isCut = true;
      break;
    }
    rotation.issued += 1;
    rotation.held[sender] = rotation.issued;
    if (tabsTakeTurns && sender !== 'attacker') {
      rotation.held.tabA = rotation.issued;
      rotation.held.tabB = rotation.issued;
    }
  }
  return rotation;
}

export { replay, SENDERS, type Sender };
