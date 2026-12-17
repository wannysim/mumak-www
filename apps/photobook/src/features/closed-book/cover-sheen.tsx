import { quatToMatrix } from '@/model/book/quaternion';
import type { CoverSide, Orientation } from '@/model/book/rotation';
import type { Vec2 } from '@/model/fold';

type SheenPoint = Vec2 & { strength: number };

/**
 * 화면에서의 포인터 치우침을 그 표지의 두 축으로 옮긴다. 뒤집거나 옆으로 돌려 둔 책에서도 반사가 손을 따라간다.
 * 보는 사람을 등진 표지는 세기가 0이다.
 */
function coverSheenPoint(orientation: Orientation, offset: SheenPoint, side: CoverSide): SheenPoint {
  const matrix = quatToMatrix(orientation);
  const sign = side === 'back' ? -1 : 1;
  return {
    x: sign * (matrix[0] * offset.x + matrix[3] * offset.y),
    y: matrix[1] * offset.x + matrix[4] * offset.y,
    strength: matrix[8] * sign > 0 ? offset.strength : 0,
  };
}

/** 두 표지 가운데 보는 쪽의 반사 위치. WebGL 렌더러에 넘긴다. */
function facingSheenPoint(orientation: Orientation, offset: SheenPoint): SheenPoint {
  const front = coverSheenPoint(orientation, offset, 'front');
  return front.strength > 0 ? front : coverSheenPoint(orientation, offset, 'back');
}

/** WebGL2를 쓸 수 없을 때의 코팅 반사. 쓸 수 있으면 CSS가 숨기고 같은 값을 렌더러가 표지 위에 그린다. */
function CoverSheen({ orientation, side, offset }: { orientation: Orientation; side: CoverSide; offset: SheenPoint }) {
  const { x, y, strength } = coverSheenPoint(orientation, offset, side);
  return (
    <div
      className="closed-book__sheen"
      style={{
        opacity: strength,
        backgroundPosition: `${50 - x * 45}% ${50 - y * 45}%`,
      }}
    />
  );
}

export { CoverSheen, facingSheenPoint };
