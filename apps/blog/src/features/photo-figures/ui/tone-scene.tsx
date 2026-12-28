import * as React from 'react';

/**
 * 커브 효과를 보여줄 예시 장면. 검정에 가까운 숲부터 흰색에 가까운 해까지 밝기가 고르게 있어야
 * 어느 영역을 움직여도 변화가 보인다. 사진을 흉내 낸 고정 색이라 테마 토큰을 쓰지 않는다.
 */
function ToneScene({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38547c" />
          <stop offset="0.45" stopColor="#8d8ca3" />
          <stop offset="0.75" stopColor="#dba37c" />
          <stop offset="1" stopColor="#f3d3a4" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.18" stopColor="#fff0d0" />
          <stop offset="0.4" stopColor="#f9d6a0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f3c58e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-lake`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9a681" />
          <stop offset="0.5" stopColor="#7d7a90" />
          <stop offset="1" stopColor="#34445f" />
        </linearGradient>
      </defs>
      <rect width="320" height="240" fill={`url(#${id}-sky)`} />
      <circle cx="160" cy="112" r="78" fill={`url(#${id}-glow)`} />
      <path
        d="M0 58q44-12 92-4t84-3q-38 13-82 11T0 66zM196 44q40-9 124 2v7q-70-7-124-9z"
        fill="#e6c3b4"
        opacity="0.5"
      />
      <path d="M0 122l34-26 28 17 40-37 34 33 26 11 30-24 34 21 38-39 56 45v40H0z" fill="#75738e" />
      <path d="M0 140l42-21 38 17 46-13 42 17 48-19 44 15 60-23v49H0z" fill="#4c5470" />
      <rect y="152" width="320" height="88" fill={`url(#${id}-lake)`} />
      <path d="M132 158h56M124 167h72M137 177h46M145 188h30" stroke="#fbe3bd" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M0 176q46-9 88 11t96 17q70-12 136-34v70H0z" fill="#1f2a35" />
      <path
        d="M22 224l13-62 13 62zM48 228l10-46 10 46zM-6 226l12-50 12 50zM268 224l14-72 14 72zM292 228l13-58 13 58zM246 230l10-42 10 42z"
        fill="#0d1319"
      />
      <path d="M0 214q80-12 160 4t160-6v28H0z" fill="#141b22" />
      <path d="M86 226q20-9 42-5M176 230q26-8 52-4M112 234q24-5 44 0" stroke="#33413f" strokeWidth="2" fill="none" />
    </>
  );
}

export { ToneScene };
