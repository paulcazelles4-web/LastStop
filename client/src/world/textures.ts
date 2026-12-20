import * as THREE from 'three';
import { mulberry32 } from '@laststop/shared';
import { ctx2d, makeCanvas } from './canvas';

function tex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Road-96-style surface: flat colour with a very soft vertical gradient and a few
 * large, faint colour patches. No grain, no grime (see docs/ART_STYLE.md).
 */
export function noiseTexture(base: string, amount: number, seed: number, size = 256, repeat = 1): THREE.CanvasTexture {
  const c = makeCanvas(size, size);
  const g = ctx2d(c);
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.10)');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const r = mulberry32(seed);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? '255,235,210' : '60,40,90'},${0.025 + r() * amount * 0.12})`;
    g.beginPath();
    g.ellipse(r() * size, r() * size, 40 + r() * 90, 30 + r() * 70, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, repeat, repeat);
}

export interface FacadeOpts {
  base: string;
  trim: string;
  cols: number;
  rows: number;
  lit: number; // 0..1 share of lit windows
  seed: number;
  warm?: string;
  cool?: string;
  /** Draw laundry/AC clutter hints on the facade. */
  clutter?: boolean;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Stylised facade: flat wall colour, soft vertical gradient, simple rounded
 * windows (glowing warm or deep teal glass), chunky sills and shutters.
 */
export function facadeTexture(o: FacadeOpts): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const c = makeCanvas(W, H);
  const g = ctx2d(c);
  const r = mulberry32(o.seed);
  g.fillStyle = o.base;
  g.fillRect(0, 0, W, H);
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, 'rgba(255,230,200,0.16)');
  wall.addColorStop(1, 'rgba(70,30,90,0.22)');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  const cw = W / o.cols;
  const rh = H / o.rows;
  // floor bands: slightly lighter plinth lines
  g.fillStyle = 'rgba(255,240,220,0.13)';
  for (let y = 1; y < o.rows; y++) g.fillRect(0, y * rh - 5, W, 8);
  const shutterCols = ['#d94f6a', '#2fa9a0', '#f2b441', '#6b5bd2'];
  for (let y = 0; y < o.rows; y++) {
    for (let x = 0; x < o.cols; x++) {
      const wx = x * cw + cw * 0.2;
      const wy = y * rh + rh * 0.2;
      const ww = cw * 0.6;
      const wh = rh * 0.56;
      const lit = r() < o.lit;
      if (r() < 0.35) {
        // painted shutters, accent colour
        g.fillStyle = shutterCols[Math.floor(r() * shutterCols.length)]!;
        roundRect(g, wx - ww * 0.22, wy - 2, ww * 0.2, wh + 4, 3);
        g.fill();
        roundRect(g, wx + ww * 1.02, wy - 2, ww * 0.2, wh + 4, 3);
        g.fill();
      }
      if (lit) {
        const grad = g.createLinearGradient(0, wy, 0, wy + wh);
        grad.addColorStop(0, o.warm ?? '#ffe08a');
        grad.addColorStop(1, '#ff9a4d');
        g.fillStyle = 'rgba(255,170,90,0.22)'; // soft halo
        roundRect(g, wx - 6, wy - 6, ww + 12, wh + 12, 10);
        g.fill();
        g.fillStyle = grad;
      } else {
        const grad = g.createLinearGradient(0, wy, 0, wy + wh);
        grad.addColorStop(0, '#3f6a86');
        grad.addColorStop(1, '#223a5c');
        g.fillStyle = grad;
      }
      roundRect(g, wx, wy, ww, wh, 5);
      g.fill();
      g.strokeStyle = o.trim;
      g.lineWidth = 5;
      roundRect(g, wx, wy, ww, wh, 5);
      g.stroke();
      g.fillStyle = o.trim;
      g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      g.fillRect(wx - 6, wy + wh, ww + 12, 7);
      if (lit && r() < 0.45) {
        g.fillStyle = 'rgba(120,40,70,0.38)'; // curtain
        g.fillRect(wx + 2, wy + 2, ww * (0.18 + r() * 0.25), wh - 4);
      }
      if (o.clutter && r() < 0.12) {
        const colours = ['#e8546a', '#3fb5c8', '#ffd05a', '#f4efe6'];
        for (let i = 0; i < 3; i++) {
          g.fillStyle = colours[Math.floor(r() * colours.length)]!;
          roundRect(g, wx + 4 + i * (ww / 3.1), wy + wh + 10, ww / 4.2, rh * 0.24, 3);
          g.fill();
        }
      }
      if (o.clutter && r() < 0.1) {
        g.fillStyle = '#cfd6dc';
        roundRect(g, wx + ww * 0.15, wy + wh + 10, ww * 0.7, rh * 0.18, 4);
        g.fill();
      }
    }
  }
  return tex(c, 1, 1);
}

/** Shop front strip: dark base, lit windows, sign band. */
export function shopTexture(label: string, bg: string, fg: string, seed: number): THREE.CanvasTexture {
  const c = makeCanvas(512, 128);
  const g = ctx2d(c);
  const r = mulberry32(seed);
  g.fillStyle = '#10151b';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 52);
  g.fillStyle = fg;
  g.font = 'bold 34px "Arial Black", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 256, 28);
  g.fillStyle = '#ffd89a';
  g.fillRect(20, 64, 220, 56);
  g.fillStyle = '#9fd8ff';
  g.fillRect(272, 64, 220, 56);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 9; i++) g.fillRect(24 + i * 24 + r() * 4, 70, 8 + r() * 8, 44);
  return tex(c);
}

export function signTexture(lines: string[], bg: string, fg: string, w = 256, h = 128): THREE.CanvasTexture {
  const c = makeCanvas(w, h);
  const g = ctx2d(c);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lh = (h - 24) / lines.length;
  lines.forEach((l, i) => {
    g.font = `bold ${Math.floor(lh * 0.7)}px Arial, sans-serif`;
    g.fillText(l, w / 2, 12 + lh * (i + 0.5), w - 30);
  });
  return tex(c);
}

export type PosterKind = 'obey' | 'zones' | 'report' | 'ration' | 'lost';

const POSTER_COPY: Record<PosterKind, { bg: string; fg: string; lines: string[]; sub: string }> = {
  obey: { bg: '#8c1d1d', fg: '#f3e9d2', lines: ['KNOW', 'YOUR', 'ZONE'], sub: 'Stability is a shared duty' },
  zones: { bg: '#1d3557', fg: '#f1faee', lines: ['SEVEN', 'ZONES', 'ONE', 'NATION'], sub: 'Balanced. Protected. Together.' },
  report: { bg: '#e6b422', fg: '#1b1b1b', lines: ['SEE IT?', 'SAY IT.'], sub: 'Report to your nearest Bureau post' },
  ration: { bg: '#2d6a4f', fg: '#f1f7ed', lines: ['RATION', 'DAY', 'FRIDAY'], sub: 'Bring your zone card. No card, no ration.' },
  lost: { bg: '#d8d2c4', fg: '#222', lines: ['HAVE YOU', 'SEEN LENA?', ''], sub: 'Missing since March. Block 6. Please.' },
};

export function posterTexture(kind: PosterKind): THREE.CanvasTexture {
  const p = POSTER_COPY[kind];
  const c = makeCanvas(256, 360);
  const g = ctx2d(c);
  g.fillStyle = p.bg;
  g.fillRect(0, 0, 256, 360);
  // torn edge + creases
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 6; i++) g.fillRect(0, 50 + i * 55, 256, 2);
  g.fillStyle = p.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = p.lines.filter(Boolean);
  const lh = 62;
  lines.forEach((l, i) => {
    g.font = `900 ${l.length > 6 ? 46 : 58}px "Arial Black", Arial, sans-serif`;
    g.fillText(l, 128, 56 + i * lh, 230);
  });
  g.font = '15px Arial, sans-serif';
  g.fillText(p.sub, 128, 330, 230);
  return tex(c);
}

/** Generic stylised portrait used on the wanted screens (no real likeness). */
export function drawPortrait(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.save();
  g.fillStyle = '#6b7885';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#4a5560';
  g.beginPath();
  g.ellipse(x + w / 2, y + h * 1.02, w * 0.46, h * 0.38, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#d2a88a';
  g.beginPath();
  g.ellipse(x + w / 2, y + h * 0.44, w * 0.21, h * 0.27, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1f1a';
  g.beginPath();
  g.ellipse(x + w / 2, y + h * 0.31, w * 0.23, h * 0.2, 0, Math.PI, 0);
  g.fill();
  g.fillRect(x + w * 0.27, y + h * 0.3, w * 0.46, h * 0.07);
  g.fillStyle = '#1c1c1c';
  g.fillRect(x + w * 0.38, y + h * 0.44, w * 0.06, h * 0.025);
  g.fillRect(x + w * 0.56, y + h * 0.44, w * 0.06, h * 0.025);
  g.restore();
}

export type ScreenMode = 'ambient' | 'alert' | 'off';

/**
 * A public screen: a plane textured from a canvas, redrawn at ~8 fps.
 * 'ambient' shows a state-media channel, 'alert' shows the wanted bulletin.
 */
export class PublicScreen {
  readonly mesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  mode: ScreenMode = 'ambient';
  private acc = 0;
  private t = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    private channel: string,
    private seed = 1,
  ) {
    this.canvas = makeCanvas(512, Math.round(512 * (height / width)));
    this.g = ctx2d(this.canvas);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    this.draw();
  }

  setMode(m: ScreenMode): void {
    this.mode = m;
    this.draw();
  }

  update(dt: number): void {
    this.t += dt;
    this.acc += dt;
    if (this.acc < 0.125) return;
    this.acc = 0;
    this.draw();
  }

  private draw(): void {
    const g = this.g;
    const W = this.canvas.width;
    const H = this.canvas.height;
    if (this.mode === 'off') {
      g.fillStyle = '#05070a';
      g.fillRect(0, 0, W, H);
    } else if (this.mode === 'alert') {
      const flash = Math.floor(this.t * 2) % 2 === 0;
      g.fillStyle = flash ? '#7a0c14' : '#4d070d';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.font = `900 ${Math.floor(H * 0.1)}px "Arial Black", Arial, sans-serif`;
      g.fillText('NATIONAL BULLETIN 41', W * 0.05, H * 0.05);
      drawPortrait(g, W * 0.05, H * 0.2, W * 0.3, H * 0.55);
      g.fillStyle = '#ffe9a8';
      g.font = `900 ${Math.floor(H * 0.12)}px "Arial Black", Arial, sans-serif`;
      g.fillText('WANTED', W * 0.4, H * 0.2);
      g.fillStyle = '#fff';
      g.font = `bold ${Math.floor(H * 0.075)}px Arial, sans-serif`;
      g.fillText('ELI MARROW, 19', W * 0.4, H * 0.36);
      g.font = `${Math.floor(H * 0.055)}px Arial, sans-serif`;
      g.fillText('Armed with classified information', W * 0.4, H * 0.48, W * 0.55);
      g.fillText('Threat to state security', W * 0.4, H * 0.56, W * 0.55);
      g.fillText('Report to any Bureau post', W * 0.4, H * 0.64, W * 0.55);
      g.fillStyle = '#000';
      g.fillRect(0, H * 0.86, W, H * 0.14);
      g.fillStyle = '#ffe9a8';
      g.font = `bold ${Math.floor(H * 0.07)}px Arial, sans-serif`;
      g.textBaseline = 'middle';
      const msg = '   DO NOT APPROACH   ///   DO NOT SHELTER   ///   REPORT IMMEDIATELY   ///';
      const off = (this.t * 90) % (msg.length * H * 0.035);
      g.fillText(msg + msg, -off, H * 0.93);
    } else {
      const r = mulberry32(this.seed + Math.floor(this.t * 2));
      g.fillStyle = '#0d2233';
      g.fillRect(0, 0, W, H);
      const grad = g.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#14405f');
      grad.addColorStop(1, '#0a1824');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      // scanline shimmer
      g.fillStyle = 'rgba(255,255,255,0.03)';
      for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
      g.fillStyle = '#e8f1f7';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.font = `900 ${Math.floor(H * 0.1)}px "Arial Black", Arial, sans-serif`;
      g.fillText(this.channel.toUpperCase(), W * 0.05, H * 0.06);
      const headlines = [
        'ZONE BALANCE REMAINS EXCELLENT',
        'TRAM FARES UNCHANGED THIS QUARTER',
        'DUST ADVISORY LIFTED FOR GRIDLOCK',
        'CITIZENS THANKED FOR PATIENCE',
        'RATION DAY MOVED TO FRIDAY',
      ];
      const idx = Math.floor(this.t / 6 + this.seed) % headlines.length;
      g.font = `bold ${Math.floor(H * 0.075)}px Arial, sans-serif`;
      g.fillText(headlines[idx]!, W * 0.05, H * 0.3, W * 0.9);
      // fake chart
      g.strokeStyle = '#3ec28f';
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i < 24; i++) {
        const x = W * 0.05 + (i / 23) * W * 0.5;
        const y = H * 0.75 - (0.15 + 0.1 * Math.sin(i * 0.5 + this.seed) + r() * 0.03) * H;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = '#ffe9a8';
      g.font = `bold ${Math.floor(H * 0.055)}px Arial, sans-serif`;
      g.fillText('STABILITY INDEX  99.4', W * 0.62, H * 0.62);
      g.fillStyle = '#000';
      g.fillRect(0, H * 0.88, W, H * 0.12);
    }
    this.texture.needsUpdate = true;
  }
}

/** Newspaper / document texture for the reading overlay is DOM based; this is for in-world paper. */
export function paperTexture(title: string): THREE.CanvasTexture {
  const c = makeCanvas(256, 340);
  const g = ctx2d(c);
  g.fillStyle = '#d9d0b8';
  g.fillRect(0, 0, 256, 340);
  g.fillStyle = '#222';
  g.font = 'bold 22px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(title, 128, 34, 230);
  g.fillRect(14, 44, 228, 2);
  for (let i = 0; i < 18; i++) g.fillRect(16, 62 + i * 14, 70 + ((i * 53) % 150), 3);
  return tex(c);
}

/** Soft round particle sprite (steam, dust). */
let dotCache: THREE.CanvasTexture | null = null;
export function softDot(): THREE.CanvasTexture {
  if (dotCache) return dotCache;
  const c = makeCanvas(64, 64);
  const g = ctx2d(c);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  dotCache = new THREE.CanvasTexture(c);
  return dotCache;
}
