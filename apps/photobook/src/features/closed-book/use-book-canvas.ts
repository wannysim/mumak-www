import { useEffectEvent, useLayoutEffect, useRef } from 'react';

type Renderer<T> = { draw: (frame: T) => void; dispose: () => void };

// 처음 그릴 때만 컨텍스트를 요청한다. 잃은 동안 CSS 면이 대신 보이고, 복구하면 현재 자세를 바로 그린다.
export function useBookCanvas<T>(create: (canvas: HTMLCanvasElement) => Renderer<T> | null, frame: T | null) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer<T> | null | undefined>(undefined);
  const paint = useEffectEvent(() => {
    const layer = canvas.current;
    if (!layer || frame === null) return;
    if (renderer.current === undefined) {
      renderer.current = typeof WebGL2RenderingContext === 'undefined' ? null : create(layer);
      layer.dataset.renderer = renderer.current ? 'webgl2' : 'css';
    }
    renderer.current?.draw(frame);
  });

  useLayoutEffect(() => {
    const layer = canvas.current;
    if (!layer) return;
    const lost = (event: Event) => {
      event.preventDefault();
      renderer.current = null;
      layer.dataset.renderer = 'css';
    };
    const restored = () => {
      renderer.current = undefined;
      paint();
    };
    layer.addEventListener('webglcontextlost', lost);
    layer.addEventListener('webglcontextrestored', restored);
    return () => {
      layer.removeEventListener('webglcontextlost', lost);
      layer.removeEventListener('webglcontextrestored', restored);
      renderer.current?.dispose();
      renderer.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    paint();
  });
  return canvas;
}
