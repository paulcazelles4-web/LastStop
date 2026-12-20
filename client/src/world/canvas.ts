/**
 * Canvas factory used by all procedural textures. Tests can replace it to run
 * without a browser (see test/setup.ts).
 */
type Factory = (w: number, h: number) => HTMLCanvasElement;

let factory: Factory = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

export function setCanvasFactory(f: Factory): void {
  factory = f;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  return factory(w, h);
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas not available');
  return g;
}
