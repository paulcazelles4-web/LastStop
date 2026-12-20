import { createCanvas } from '@napi-rs/canvas';
import { setCanvasFactory } from '../src/world/canvas';

// Headless texture generation in tests (no DOM canvas in jsdom).
setCanvasFactory((w, h) => createCanvas(w, h) as unknown as HTMLCanvasElement);
