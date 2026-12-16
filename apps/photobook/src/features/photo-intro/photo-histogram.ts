// 인트로 사진에서 한 번만 샘플링한다. 애니메이션 중에는 픽셀을 다시 읽지 않는다.
export function sampleHistogram(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 80;
  const context = canvas.getContext('2d');
  if (!context) return [];

  const { width, height } = canvas;
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const channels = ['#e16345', '#49a276', '#4985c9'].map((color, channel) => {
    const bins = new Uint16Array(64);
    for (let i = channel; i < pixels.length; i += 4) {
      const bin = (pixels[i] ?? 0) >> 2;
      bins[bin] = (bins[bin] ?? 0) + 1;
    }
    return { color, bins };
  });
  const peak = Math.max(1, ...channels.map(({ bins }) => Math.max(...bins)));
  return channels.map(({ color, bins }) => {
    const points = Array.from(
      bins,
      (count, i) => `${(i + 0.5) * 2.5},${(100 - 88 * Math.sqrt(count / peak)).toFixed(1)}`
    );
    return { color, path: `M0 100 L${points.join(' ')} L160 100Z` };
  });
}
