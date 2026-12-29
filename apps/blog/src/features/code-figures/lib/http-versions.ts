const VERSIONS = ['1.1', '2', '3'] as const;
const PROBLEMS = ['none', 'slow', 'loss'] as const;
const FILES = ['css', 'image', 'js'] as const;

type Version = (typeof VERSIONS)[number];
type Problem = (typeof PROBLEMS)[number];
type FileName = (typeof FILES)[number];

/** 가정: 연결 하나가 한 칸에 패킷 하나를 받고, 느린 CSS와 잃은 패킷은 각각 정해진 칸만큼 늦게 온다. 측정값이 아니다. */
const PACKETS_PER_FILE = 3;
const SLOW_DELAY = 6;
const RESEND_DELAY = 8;

interface Packet {
  file: FileName;
  arrivesAt: number;
  /** 처음 보냈다가 잃어버린 칸. arrivesAt은 다시 보낸 것이 도착한 칸이다. */
  lostAt?: number;
}

interface FileTimeline {
  file: FileName;
  packets: (Packet & { isHeld: boolean })[];
  /** 파일을 쓸 수 있게 된 칸. */
  doneAt: number;
}

function sendPackets(version: Version, problem: Problem): Packet[] {
  const packets: Packet[] = [];
  const left = { css: PACKETS_PER_FILE, image: PACKETS_PER_FILE, js: PACKETS_PER_FILE };
  const isReceived = (file: FileName, now: number) =>
    left[file] === 0 && packets.every(packet => packet.file !== file || packet.arrivesAt < now);

  for (let now = 0; FILES.some(file => left[file] > 0); now++) {
    const ready = FILES.filter((file, i) => {
      if (left[file] === 0) return false;
      if (file === 'css' && problem === 'slow' && now < SLOW_DELAY) return false;
      // 1.1은 앞 파일을 다 받아야 다음 파일을 받는다.
      return version !== '1.1' || FILES.slice(0, i).every(front => isReceived(front, now));
    });
    // 2와 3은 준비된 파일을 번갈아 받는다.
    const file = ready.toSorted((a, b) => left[b] - left[a])[0];
    if (!file) continue;

    left[file] -= 1;
    const isLost = problem === 'loss' && file === 'css' && left.css === 1;
    packets.push(isLost ? { file, arrivesAt: now + RESEND_DELAY, lostAt: now } : { file, arrivesAt: now });
  }
  return packets;
}

function receiveFiles(version: Version, problem: Problem): FileTimeline[] {
  const packets = sendPackets(version, problem).map((packet, i, sent) => {
    // TCP는 연결 전체를, QUIC는 스트림마다 따로 순서를 맞춘다. 앞 패킷이 모두 와야 쓸 수 있다.
    const line = sent.slice(0, i + 1).filter(({ file }) => version !== '3' || file === packet.file);
    const usableAt = Math.max(...line.map(({ arrivesAt }) => arrivesAt));
    return { ...packet, usableAt, isHeld: usableAt > packet.arrivesAt };
  });
  return FILES.map(file => {
    const own = packets.filter(packet => packet.file === file);
    return { file, packets: own, doneAt: Math.max(...own.map(({ usableAt }) => usableAt)) + 1 };
  });
}

export { PROBLEMS, receiveFiles, RESEND_DELAY, SLOW_DELAY, VERSIONS };
export type { Problem };
