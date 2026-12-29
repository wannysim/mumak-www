/** 선형 sRGB의 빨강, 초록, 파랑. */
type Rgb = readonly [red: number, green: number, blue: number];
type Cast = 'neutral' | 'warm' | 'cool';

const NOON = 5500;
const LIGHTS = { lamp: 3000, noon: NOON, shade: 8000 } as const;
type Light = keyof typeof LIGHTS;

/** 슬라이더가 멈추는 값. LIGHTS의 값이 모두 들어 있어야 중성을 정확히 맞출 수 있다. */
const KELVIN = { min: 2500, max: 12000, step: 500 };

/** 흑체가 내는 빛의 xy 좌표. Kang et al. (2002)의 흑체 궤적 근사식에서 2222K부터 25000K까지를 옮겼다. */
function getChromaticity(kelvin: number): { x: number; y: number } {
  if (kelvin <= 4000) {
    const x = -0.2661239e9 / kelvin ** 3 - 0.2343589e6 / kelvin ** 2 + 0.8776956e3 / kelvin + 0.17991;
    return { x, y: -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867 };
  }
  const x = -3.0258469e9 / kelvin ** 3 + 2.1070379e6 / kelvin ** 2 + 0.2226347e3 / kelvin + 0.24039;
  return { x, y: 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483 };
}

/** 빛의 색을 선형 sRGB로 바꾼다. 행렬은 sRGB 표준(IEC 61966-2-1)의 XYZ → RGB다. */
function getLightColor(kelvin: number): Rgb {
  const { x, y } = getChromaticity(kelvin);
  const X = x / y;
  const Z = (1 - x - y) / y;

  return [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z];
}

/** 빛의 색을 곱하고 적은 값의 색으로 나눈 결과. 가장 밝은 채널을 1로 맞춰 흰색이 잘리지 않게 한다. */
function correctLight(light: number, entered: number): Rgb {
  const [lightRed, lightGreen, lightBlue] = getLightColor(light);
  const [enteredRed, enteredGreen, enteredBlue] = getLightColor(entered);
  const red = lightRed / enteredRed;
  const green = lightGreen / enteredGreen;
  const blue = lightBlue / enteredBlue;
  const peak = Math.max(red, green, blue);

  return [red / peak, green / peak, blue / peak];
}

/** 원래 무채색인 물건이 어느 쪽으로 떴는지 본다. */
function getCast([red, , blue]: Rgb): Cast {
  if (red === blue) return 'neutral';
  return red > blue ? 'warm' : 'cool';
}

export { correctLight, getCast, getChromaticity, KELVIN, LIGHTS, NOON };
export type { Light, Rgb };
