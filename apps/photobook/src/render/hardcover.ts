import type { ClosedPlacement } from '@/model/book/geometry';
import { BOARD_RATIO, PAPER_INSET_RATIO } from '@/model/book/geometry';
import type { SceneLight } from '@/model/book/light';
import { FACE_LIGHT } from '@/model/book/light';
import type { Quat } from '@/model/book/quaternion';
import { quatToMatrix } from '@/model/book/quaternion';
import type { Vec2 } from '@/model/fold';

import { createBookProgram } from './book-program';

export type BindingFrame = {
  orientation: Quat;
  placement: ClosedPlacement;
  /** 캔버스 한 변의 절반(CSS px). 캔버스는 책 중심에 놓인 정사각형이다. */
  extent: number;
  light: SceneLight;
  /** 보는 쪽 표지 위에서 포인터를 따라가는 코팅 반사. strength 0이면 그리지 않는다. */
  sheen: Vec2 & { strength: number };
};

/**
 * 닫힌 책 한 권을 캔버스 한 장에 그린다. 캔버스는 DOM 표지 위에 놓인다.
 * - 표지 바깥 면과 책등은 DOM(그림·글자)이 그대로 보이도록 빛만 얹는다: 어둡게는 알파로, 반사는 흰 막으로(premultiplied alpha).
 * - 판 옆면·판 안쪽·속지·책등 위아래·헤드밴드는 불투명하게 칠한다.
 * - 면 밝기 식과 계수는 CSS 음영 막(light.ts faceShade)과 같다. 펼칠 때 CSS 면으로 넘어가도 평균 밝기가 이어진다.
 *   DOM 위에 곱하는 값이라 선형 공간으로 바꾸지 않고 화면 색 그대로 곱한다.
 * 좌표축은 projection.ts와 같다: x 오른쪽, y 아래, z 보는 사람 쪽. 책등은 -x, 책배는 +x다.
 * 치수·색·세기는 모두 임시, open-decisions G0 "닫힌 책 형태·재질·조명, 그림자".
 */

// 상자 네 개: 앞판(0), 뒤판(1), 속지 묶음(2), 책등(3).
const VERTEX = `#version 300 es
layout(location = 0) in vec3 corner;
layout(location = 1) in vec3 faceNormal;
layout(location = 2) in float partIndex;
uniform mat3 rotation;
uniform vec3 size;
uniform vec2 binding;
uniform float extent;
out vec3 local;
out vec3 inPart;
flat out vec3 partHalf;
flat out int part;
flat out vec3 face;

const float INNER_FACE_DEPTH_BIAS = 0.01;

void main() {
  part = int(partIndex + 0.5);
  float board = binding.x;
  float inset = binding.y;
  vec3 outer = size * 0.5;
  float inner = outer.z - board;
  // 맞닿는 상자끼리 꼭짓점이 비트까지 같아야 이음매에 빈 픽셀이 생기지 않는다. 그래서 끝 좌표를 같은 식으로 고른다.
  vec3 low = -outer;
  vec3 high = outer;
  if (part == 0) {
    low.z = inner;
  } else if (part == 1) {
    high.z = -inner;
  } else if (part == 2) {
    low = vec3(-outer.x + inset, -outer.y + inset, -inner);
    high = vec3(outer.x - inset, outer.y - inset, inner);
  } else {
    low.z = -inner;
    high = vec3(-outer.x + inset, outer.y, inner);
  }
  face = faceNormal;
  partHalf = (high - low) * 0.5;
  local = vec3(corner.x < 0.0 ? low.x : high.x, corner.y < 0.0 ? low.y : high.y, corner.z < 0.0 ? low.z : high.z);
  inPart = local - (low + high) * 0.5;
  // TS의 행 우선 행렬은 GLSL에서 전치돼 있으므로 벡터를 왼쪽에 곱한다.
  vec3 p = local * rotation;
  gl_Position = vec4(p.x / extent, -p.y / extent, -p.z / extent, 1.0);

  // 다른 상자에 붙어 늘 가려지는 면은 그리지 않는다. 그려 두면 맞닿은 모서리에서 깊이가 같아져 점점이 비친다.
  bool towardBoards = abs(faceNormal.z) > 0.5;
  bool hidden = part == 2 ? towardBoards || faceNormal.x < -0.5 : part == 3 && (towardBoards || faceNormal.x > 0.5);
  if (hidden) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
  // 판 안쪽 면은 속지 둘레로 튀어나온 자리에서만 보인다. 책등·속지와 만나는 모서리에서 지도록 조금 뒤로 민다.
  if (part < 2 && faceNormal.z * (part == 0 ? 1.0 : -1.0) < -0.5) {
    gl_Position.z += INNER_FACE_DEPTH_BIAS;
  }
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform mat3 rotation;
uniform vec3 size;
uniform vec2 binding;
uniform vec4 sun;
uniform vec3 model;
uniform vec3 sheen;
in vec3 local;
in vec3 inPart;
flat in vec3 partHalf;
flat in int part;
flat in vec3 face;
out vec4 color;

const vec3 CLOTH = vec3(1.0, 0.988, 0.945);
const vec3 PAPER = vec3(0.964, 0.945, 0.888);
// index.css --primary oklch(0.65 0.2 45)를 sRGB로 옮긴 값.
const vec3 HEADBAND = vec3(0.926, 0.351, 0.0);
const float PI = 3.14159265;
const float COVER_CORNER_RADIUS = 0.009;
const float SHEETS = 118.0;
const float SIGNATURES = 9.0;
const float HEADBAND_STRIPES = 13.0;
// 해와 눈을 책 높이의 이 배수만큼 떨어진 점으로 본다. 평평한 면에서도 자리마다 빛과 시선의 각도가 조금씩 달라,
// 책을 돌리면 반사가 면 위를 지나간다. 투영은 평행 그대로다.
const float LIGHT_DISTANCE = 2.6;
const float EYE_DISTANCE = 3.4;

float hash(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

// 화면에서 한 주기가 한 픽셀보다 좁아지면 평균값으로 가라앉는 cos. 회전할 때 줄무늬가 울지 않는다.
float filteredCos(float x) {
  float w = fwidth(x) * 0.5;
  return cos(x) * (w < 1e-3 ? 1.0 : clamp(sin(w) / w, 0.0, 1.0));
}

// 밝기는 light.ts faceShade와 같은 식이다. gloss는 그 위에 얹는 반사의 세기(0..1)다:
// 해가 비친 자리의 넓은 광택과, 비스듬히 볼수록 위쪽 하늘이 비치는 코팅의 반사.
float lit(vec3 n, vec3 stage, out float gloss) {
  vec3 l = normalize(sun.xyz * (LIGHT_DISTANCE * size.y) - stage);
  vec3 v = normalize(vec3(-stage.xy, EYE_DISTANCE * size.y - stage.z));
  vec3 h = normalize(l + v);
  float facing = max(0.0, dot(n, v));
  float sky = smoothstep(-0.1, 0.7, -reflect(-v, n).y);
  gloss = 0.45 * pow(max(0.0, dot(n, h)), 24.0) * sun.w + pow(1.0 - facing, 4.0) * sky;
  return clamp(model.x + model.y * max(0.0, dot(n, l)) * sun.w + model.z * max(0.0, n.z), 0.0, 1.0);
}

// 포인터를 따라 움직이는 코팅 반사. 같은 중심의 미세한 홈과, 보는 각도에 따라 돌아가는 부채꼴 반사.
vec4 coating(vec2 p, vec2 pointer) {
  vec2 light = pointer * vec2(0.27, 0.34) - vec2(0.06, 0.07);
  vec2 direction = normalize(vec2(1.0, 0.42 + 0.38 * pointer.y));
  float distanceToLight = dot(p - light, direction);
  float falloff = exp(-4.5 * dot(p - light, p - light));
  float soft = exp(-24.0 * distanceToLight * distanceToLight);
  float gloss = exp(-210.0 * distanceToLight * distanceToLight);
  float radius = length(p);
  float alignment = dot(p / max(radius, 0.001), normalize(vec2(0.55 + pointer.x, -1.0 + pointer.y * 0.45)));
  float fan = pow(abs(alignment), 14.0) * smoothstep(0.02, 0.22, radius);
  float grooves = 0.9 + 0.1 * filteredCos(radius * 580.0);
  float alpha = (0.105 * soft + 0.085 * gloss) * falloff + 0.095 * fan * grooves;
  vec3 tint = mix(vec3(1.0, 0.94, 0.83), vec3(0.83, 0.94, 1.0), smoothstep(-0.12, 0.12, distanceToLight));
  return vec4(tint, alpha);
}

void main() {
  float board = binding.x;
  float inset = binding.y;
  float outward = part == 0 ? 1.0 : -1.0;
  bool isBoard = part < 2;
  bool isOuterCover = isBoard && face.z * outward > 0.5;
  bool isSpineSide = face.x < -0.5;
  // 책 바깥 z면에서 안으로 들어온 깊이.
  float depth = size.z * 0.5 - abs(local.z);

  vec3 n = face;
  vec3 albedo = CLOTH;
  float occlusion = 1.0;

  if (isSpineSide) {
    // 책등은 앞판에서 뒤판까지 한 장의 천이다. 가운데는 거의 평평하고 양 어깨에서 표지 쪽으로 둥글게 넘어간다.
    float u = local.z / (size.z * 0.5);
    float bend = 0.2 * abs(u) + 0.8 * smoothstep(0.6, 1.0, abs(u));
    n = normalize(vec3(-1.0, 0.0, sign(u) * bend));
  } else if (isBoard) {
    // 판지를 감싼 둥근 모서리. 표지 면에서는 판 두께만큼, 옆면에서는 두께 전체가 반원처럼 돈다.
    vec3 radius = vec3(board, board, board * 0.5);
    vec3 bevel = max(abs(inPart) - (partHalf - radius), 0.0) / radius * sign(inPart);
    n = normalize(bevel + face * 1e-4);
  }

  if (isOuterCover) {
    // 책등 옆 홈(표지가 꺾이는 자리). 높이 -(1 - t²)²의 기울기로 법선을 눕히고 바닥을 조금 가린다.
    float t = (local.x + size.x * 0.5 - size.x * 0.052) / (size.x * 0.017);
    if (abs(t) < 1.0) {
      float dip = 1.0 - t * t;
      n = normalize(n + vec3(-1.5 * t * dip, 0.0, 0.0));
      occlusion -= 0.1 * dip * dip;
    }
  } else if (isBoard && abs(face.z) > 0.5) {
    // 판 안쪽(면지). 책등이 덮은 띠는 보일 일이 없는데, 그려 두면 책등과 만나는 모서리에서 표본 하나씩 비친다.
    if (local.x < inset - size.x * 0.5) {
      discard;
    }
    // 속지가 덮은 자리로 들어갈수록 그늘진다.
    float lip = min(size.x * 0.5 - abs(local.x), size.y * 0.5 - abs(local.y));
    occlusion -= 0.3 * smoothstep(0.0, inset, lip);
  } else if (part == 2) {
    // 속지 단면. 낱장의 결, 장마다 조금 다른 밝기, 접지 묶음 사이의 틈.
    float page = local.z / (size.z - 2.0 * board);
    float layers = page * SHEETS;
    float resolved = 1.0 - smoothstep(0.35, 1.0, fwidth(layers));
    float sheet = (hash(floor(layers)) - 0.5) * resolved;
    // 낱장이 화면 픽셀보다 얇아져도 몇 장씩 뭉친 결은 남는다.
    float bundles = layers / 3.0;
    float bundle = (hash(floor(bundles) + 61.0) - 0.5) * (1.0 - smoothstep(0.35, 1.0, fwidth(bundles)));
    float section = page * SIGNATURES;
    float sectionWidth = fwidth(section);
    float gap = 1.0 - smoothstep(0.0, 0.05 + sectionWidth, 0.5 - abs(fract(section) - 0.5));
    gap *= 0.05 / (0.05 + sectionWidth);
    albedo = PAPER * (0.985 + 0.035 * filteredCos(layers * 2.0 * PI) + 0.05 * sheet + 0.045 * bundle - 0.07 * gap);
    // 표지판이 속지보다 튀어나와 있어 판 가까이는 빛이 덜 든다.
    occlusion -= 0.32 * exp(-max(0.0, depth - board) / (0.53 * inset));

    if (abs(face.y) > 0.5) {
      // 책머리·책밑의 헤드밴드. 책등 쪽 끝에 붙은 줄무늬 띠가 둥글게 올라와 있다.
      float width = inset * 1.15;
      float across = inPart.x + partHalf.x;
      float band = 1.0 - smoothstep(width - fwidth(across), width, across);
      // 미분(fwidth)은 픽셀마다 갈리는 분기 밖에서 구한다.
      float stripe = 0.5 + 0.5 * filteredCos(page * HEADBAND_STRIPES * 2.0 * PI);
      if (band > 0.0) {
        float v = clamp(across / width * 2.0 - 1.0, -1.0, 1.0);
        albedo = mix(albedo, mix(HEADBAND, CLOTH * 0.97, stripe), band);
        n = normalize(mix(n, face + vec3(v * 0.9, 0.0, 0.0), band));
        occlusion -= 0.22 * band * smoothstep(0.55, 1.0, v);
      }
    }
  }

  float gloss;
  float shade = lit(n * rotation, local * rotation, gloss) * occlusion;
  // 8비트 계단이 넓은 면에서 띠로 보이지 않게 흩뿌린다.
  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

  if (isOuterCover || isSpineSide) {
    // DOM 표지·책등 위에 얹는 막: 아래 색 × shade, 그 위에 흰 반사, 그 위에 포인터 반사.
    float specular = 0.2 * gloss;
    vec4 coat = vec4(0.0);
    if (isOuterCover && sheen.z > 0.0) {
      coat = coating(vec2(outward * local.x / size.x * 0.75, local.y / size.y), sheen.xy);
      coat.a *= sheen.z;
    }
    float through = shade * (1.0 - specular) * (1.0 - coat.a);
    color = vec4(vec3(specular * (1.0 - coat.a)) + coat.rgb * coat.a, 1.0 - through + dither);
    if (isOuterCover) {
      // DOM 표지는 모서리가 둥글다(closed-book.css의 0.9%). 그 바깥 귀퉁이에는 비칠 표지가 없으므로 판지를 칠한다.
      float radius = size.x * COVER_CORNER_RADIUS;
      float corner = length(max(abs(local.xy) - (size.xy * 0.5 - radius), 0.0)) - radius;
      float outside = smoothstep(-0.5, 0.5, corner / max(fwidth(corner), 1e-4));
      color = mix(color, vec4(CLOTH * shade + dither, 1.0), outside);
    }
  } else {
    color = vec4(albedo * shade + 0.1 * gloss * occlusion + dither, 1.0);
  }
}`;

/** 정육면체 36개 꼭짓점: 위치(±1) 3개 + 면 법선 3개. 여섯 면 모두 바깥에서 볼 때 같은 방향으로 감는다. */
function cubeVertices(): Float32Array {
  const data: number[] = [];
  for (let axis = 0; axis < 3; axis += 1) {
    for (const sign of [1, -1]) {
      for (const corner of sign > 0 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 1, 2, 3]) {
        const point = [0, 0, 0];
        point[axis] = sign;
        point[(axis + 1) % 3] = (corner & 1) === 0 ? -1 : 1;
        point[(axis + 2) % 3] = (corner & 2) === 0 ? -1 : 1;
        const normal = [0, 0, 0];
        normal[axis] = sign;
        data.push(...point, ...normal);
      }
    }
  }
  return new Float32Array(data);
}

const PARTS = new Float32Array([0, 1, 2, 3]);
const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;

export function createHardcover(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true });
  if (!gl) return null;
  const program = createBookProgram(gl, VERTEX, FRAGMENT);
  if (!program) return null;

  // gl_VertexID·gl_InstanceID만으로 그리면 드라이버에 따라 깨지는 사례가 있어 꼭짓점 버퍼를 둔다.
  const vertexArray = gl.createVertexArray();
  const cube = gl.createBuffer();
  const parts = gl.createBuffer();
  gl.bindVertexArray(vertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, cube);
  gl.bufferData(gl.ARRAY_BUFFER, cubeVertices(), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 6 * FLOAT_BYTES, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 6 * FLOAT_BYTES, 3 * FLOAT_BYTES);
  gl.bindBuffer(gl.ARRAY_BUFFER, parts);
  gl.bufferData(gl.ARRAY_BUFFER, PARTS, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(2, 1);

  gl.enable(gl.DEPTH_TEST);
  // 화면 y가 아래로 자라 감는 방향이 뒤집힌다. 등진 면은 칠하지 않는다.
  gl.enable(gl.CULL_FACE);
  gl.frontFace(gl.CW);
  gl.clearColor(0, 0, 0, 0);
  const location = (name: string) => gl.getUniformLocation(program, name);
  const rotation = location('rotation');
  const size = location('size');
  const binding = location('binding');
  const extent = location('extent');
  const sun = location('sun');
  const sheen = location('sheen');
  gl.uniform3f(location('model'), FACE_LIGHT.ambient, FACE_LIGHT.key, FACE_LIGHT.viewFill);

  return {
    draw(frame: BindingFrame) {
      const { placement, light } = frame;
      const { width, height } = placement.frontBox;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(rotation, false, quatToMatrix(frame.orientation));
      gl.uniform3f(size, width, height, placement.depth * placement.scale);
      gl.uniform2f(binding, width * BOARD_RATIO, width * PAPER_INSET_RATIO);
      gl.uniform1f(extent, frame.extent);
      gl.uniform4f(sun, light.direction.x, light.direction.y, light.direction.z, light.strength);
      gl.uniform3f(sheen, frame.sheen.x, frame.sheen.y, frame.sheen.strength);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, PARTS.length);
    },
    dispose() {
      gl.bindVertexArray(null);
      gl.deleteVertexArray(vertexArray);
      gl.deleteBuffer(cube);
      gl.deleteBuffer(parts);
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
