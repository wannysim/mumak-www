import type { ClosedPlacement } from '@/model/book/geometry';
import { BOARD_RATIO, PAPER_INSET_RATIO } from '@/model/book/geometry';
import type { SceneLight } from '@/model/book/light';
import type { Quat } from '@/model/book/quaternion';
import { quatToMatrix } from '@/model/book/quaternion';
import type { Rect } from '@/model/fold';

import { createBookProgram } from './book-program';

export type BindingFrame = {
  orientation: Quat;
  placement: ClosedPlacement;
  bounds: Rect;
  light: SceneLight;
};

// 앞판, 뒤판, 속지 묶음, 책등. 좌표축과 소실점은 projection.ts의 DOM 표지 및 입력 판정과 같다.
const VERTEX = `#version 300 es
uniform mat3 rotation;
uniform vec3 size;
uniform vec2 binding;
uniform vec2 center;
uniform vec4 bounds;
out vec3 local;
flat out int part;
flat out vec3 face;
flat out vec3 normal;

void main() {
  part = gl_InstanceID;
  float board = binding.x;
  float inset = binding.y;
  vec3 halfSize = size * 0.5;
  vec3 offset = vec3(0.0);
  if (part < 2) {
    halfSize.z = board * 0.5;
    offset.z = (part == 0 ? 1.0 : -1.0) * (size.z - board) * 0.5;
  } else if (part == 2) {
    halfSize -= vec3(inset, inset, board);
  } else {
    halfSize.x = inset * 0.5;
    halfSize.z -= board;
    offset.x = halfSize.x - size.x * 0.5;
  }

  // 정육면체의 각 면을 두 삼각형으로 쪼갠다. 삼각형 여섯 꼭짓점 중 두 개는 공유한다.
  int axis = gl_VertexID / 12;
  float sign = (gl_VertexID / 6) % 2 == 0 ? 1.0 : -1.0;
  int corner = int[6](0,1,2,2,1,3)[gl_VertexID % 6];
  vec3 point = vec3(0.0);
  point[axis] = sign;
  point[(axis + 1) % 3] = (corner & 1) == 0 ? -1.0 : 1.0;
  point[(axis + 2) % 3] = (corner & 2) == 0 ? -1.0 : 1.0;
  face = vec3(0.0);
  face[axis] = sign;
  // TS의 행 우선 행렬은 GLSL에서 전치돼 있으므로 벡터를 왼쪽에 곱한다.
  normal = face * rotation;
  local = offset + point * halfSize;
  vec3 p = local * rotation;
  vec2 clip = (2.0 * (center - bounds.xy + p.xy) / bounds.zw - 1.0) * vec2(1.0, -1.0);
  gl_Position = vec4(clip, -p.z / size.y, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 size;
uniform vec2 binding;
uniform vec4 sun;
in vec3 local;
flat in int part;
flat in vec3 face;
flat in vec3 normal;
out vec4 color;

void main() {
  float incidence = max(0.0, dot(normal, sun.xyz));
  float shade = 0.73 + 0.2 * incidence * sun.w + 0.24 * max(0.0, normal.z);
  vec3 paper = vec3(0.964, 0.945, 0.888);
  vec3 cloth = vec3(1.0, 0.988, 0.945);
  float depth = size.z * 0.5 - abs(local.z);
  float board = binding.x;
  float inset = binding.y;
  vec3 base = cloth;
  if (part == 2) {
    // 종이 낱장의 가는 결은 멀어지면 평균으로 합쳐서 회전할 때 무늬가 울지 않도록 한다.
    float page = local.z / (size.z - 2.0 * board);
    float layers = page * 118.0;
    float detail = 1.0 - smoothstep(0.22, 0.6, fwidth(layers));
    float grain = 0.034 * cos(layers * 6.28318) * detail;
    float sections = 0.018 * cos(page * 87.96) * (1.0 - smoothstep(0.2, 0.6, fwidth(page * 14.0)));
    float occlusion = exp(-max(0.0, depth - board) / (0.53 * inset));
    base = paper * (0.97 + grain + sections - 0.32 * occlusion);
  } else if (part < 2) {
    float rim = min(depth, board - depth) / board;
    if (abs(face.z) < 0.5) {
      // 표지판을 감싼 종이의 둥근 모서리와 안쪽 접힘.
      base *= 0.94 + 0.07 * smoothstep(0.0, 0.24, rim);
      base *= 1.0 - 0.12 * smoothstep(0.68, 1.0, depth / board);
    } else if (depth > board * 0.5) {
      float lip = min(size.x * 0.5 - abs(local.x), size.y * 0.5 - abs(local.y));
      base *= 1.0 - 0.3 * smoothstep(0.0, inset, lip);
    }
  }
  color = vec4(base * min(1.0, shade), 1.0);
}`;

export function createHardcover(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true });
  if (!gl) return null;
  const program = createBookProgram(gl, VERTEX, FRAGMENT);
  if (!program) return null;
  gl.enable(gl.DEPTH_TEST);
  const location = (name: string) => gl.getUniformLocation(program, name);
  const rotation = location('rotation');
  const size = location('size');
  const binding = location('binding');
  const center = location('center');
  const bounds = location('bounds');
  const sun = location('sun');
  return {
    draw({ placement, orientation, bounds: box, light }: BindingFrame) {
      const { width, height } = placement.frontBox;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(rotation, false, quatToMatrix(orientation));
      gl.uniform3f(size, width, height, placement.depth * placement.scale);
      gl.uniform2f(binding, width * BOARD_RATIO, width * PAPER_INSET_RATIO);
      gl.uniform2f(center, placement.center.x, placement.center.y);
      gl.uniform4f(bounds, box.x, box.y, box.width, box.height);
      gl.uniform4f(sun, light.direction.x, light.direction.y, light.direction.z, light.strength);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, 4);
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
