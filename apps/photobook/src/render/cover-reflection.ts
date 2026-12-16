import type { Vec2 } from '@/model/fold';

import { createBookProgram } from './book-program';

// 투명한 코팅층만 그린다. 표지 원본과 글자는 캔버스 해상도에 영향을 받지 않는다.
const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 pointer;
out vec4 color;

void main() {
  vec2 p = (uv - 0.5) * vec2(0.75, 1.0);
  vec2 light = pointer * vec2(0.27, 0.34) - vec2(0.06, 0.07);
  vec2 direction = normalize(vec2(1.0, 0.42 + 0.38 * pointer.y));
  float distanceToLight = dot(p - light, direction);
  float falloff = exp(-4.5 * dot(p - light, p - light));
  float soft = exp(-24.0 * distanceToLight * distanceToLight);
  float gloss = exp(-210.0 * distanceToLight * distanceToLight);

  // 같은 중심을 가진 미세한 홈과, 보는 각도에 따라 돌아가는 바이닐의 부채꼴 반사.
  float radius = length(p);
  float alignment = dot(p / max(radius, 0.001), normalize(vec2(0.55 + pointer.x, -1.0 + pointer.y * 0.45)));
  float fan = pow(abs(alignment), 14.0) * smoothstep(0.02, 0.22, radius);
  float grooves = 0.9 + 0.1 * cos(radius * 580.0);
  float alpha = (0.105 * soft + 0.085 * gloss) * falloff + 0.095 * fan * grooves;
  vec3 tint = mix(vec3(1.0, 0.94, 0.83), vec3(0.83, 0.94, 1.0), smoothstep(-0.12, 0.12, distanceToLight));
  color = vec4(tint * alpha, alpha);
}`;

export function createCoverReflection(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: true });
  if (!gl) return null;
  const program = createBookProgram(gl, VERTEX, FRAGMENT);
  if (!program) return null;
  const pointer = gl.getUniformLocation(program, 'pointer');
  return {
    draw(point: Vec2) {
      gl.uniform2f(pointer, point.x, point.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
