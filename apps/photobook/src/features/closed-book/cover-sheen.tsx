import { quatToMatrix } from '@/model/book/quaternion';
import type { Orientation } from '@/model/book/rotation';
import type { Vec2 } from '@/model/fold';
import { createCoverReflection } from '@/render/cover-reflection';

import { useBookCanvas } from './use-book-canvas';

function CoverSheen({
  orientation,
  back = false,
  offset,
}: {
  orientation: Orientation;
  back?: boolean;
  offset: Vec2 & { strength: number };
}) {
  const matrix = quatToMatrix(orientation);
  const sign = back ? -1 : 1;
  // 뒤집거나 옆으로 돌려 둔 책에서도 화면의 움직임을 해당 표지의 두 축으로 옮긴다.
  const x = sign * (matrix[0] * offset.x + matrix[3] * offset.y);
  const y = matrix[1] * offset.x + matrix[4] * offset.y;
  const strength = matrix[8] * sign > 0 ? offset.strength : 0;
  const canvas = useBookCanvas(createCoverReflection, strength > 0 ? { x, y } : null);

  return (
    <canvas
      ref={canvas}
      className="closed-book__sheen"
      width={384}
      height={512}
      style={{
        opacity: strength,
        backgroundPosition: `${50 - x * 45}% ${50 - y * 45}%`,
      }}
    />
  );
}

export { CoverSheen };
