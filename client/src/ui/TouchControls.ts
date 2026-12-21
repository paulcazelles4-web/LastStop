import { h } from './dom';
import type { Input } from '../core/Input';

export interface TouchActions {
  interact(): void;
  phone(): void;
  pause(): void;
  skip(): void;
}

type Stick = { x: number; y: number };

/**
 * On-screen controls for phones and tablets: a move stick (left), a look stick (right)
 * and a few buttons. Shown only on touch devices, and only while the game is playable.
 */
export class TouchControls {
  readonly el = h('div', 'touch hidden');
  private move: Stick = { x: 0, y: 0 };
  private look: Stick = { x: 0, y: 0 };
  private runBtn: HTMLButtonElement;
  private skipBtn: HTMLButtonElement;
  private phoneBtn: HTMLButtonElement;
  private pieces: HTMLElement[] = [];
  private running = false;
  private wanted: 'off' | 'play' | 'phone' = 'off';

  constructor(
    private input: Input,
    private actions: TouchActions,
  ) {
    const left = this.makeStick('left', this.move);
    const right = this.makeStick('right', this.look);
    this.pieces.push(left, right);

    this.runBtn = this.makeButton('RUN', 'run', () => {
      this.running = !this.running;
      this.runBtn.classList.toggle('on', this.running);
      this.input.touchRun = this.running;
    });
    const useBtn = this.makeButton('USE', 'use', () => this.actions.interact());
    this.phoneBtn = this.makeButton('PHONE', 'phonebtn', () => this.actions.phone());
    const pauseBtn = this.makeButton('II', 'pause', () => this.actions.pause());
    this.skipBtn = this.makeButton('SKIP', 'skip', () => this.actions.skip());
    this.skipBtn.classList.add('hidden');
    this.pieces.push(this.runBtn, useBtn, pauseBtn, this.skipBtn);

    this.el.append(left, right, this.runBtn, useBtn, this.phoneBtn, pauseBtn, this.skipBtn);

    // Enable on the first real touch, or straight away on coarse-pointer devices.
    let coarse = false;
    try {
      coarse = window.matchMedia('(pointer: coarse)').matches;
    } catch {
      /* ignore */
    }
    if (coarse) this.input.touchMode = true;
    window.addEventListener(
      'touchstart',
      () => {
        this.input.touchMode = true;
      },
      { passive: true },
    );
  }

  /** Called by the game every frame. */
  setState(mode: 'off' | 'play' | 'phone', skippable: boolean): void {
    const on = this.input.touchMode && mode !== 'off';
    this.el.classList.toggle('hidden', !on);
    if (!on) {
      this.reset();
      return;
    }
    if (mode !== this.wanted) {
      this.wanted = mode;
      for (const p of this.pieces) p.classList.toggle('hidden', mode === 'phone');
      this.phoneBtn.textContent = mode === 'phone' ? 'CLOSE' : 'PHONE';
      if (mode === 'phone') this.reset();
    }
    this.skipBtn.classList.toggle('hidden', mode === 'phone' || !skippable);
  }

  private reset(): void {
    this.move.x = this.move.y = this.look.x = this.look.y = 0;
    this.input.touchMove.x = this.input.touchMove.y = 0;
    this.input.touchLook.x = this.input.touchLook.y = 0;
    this.input.touchRun = false;
    this.running = false;
    this.runBtn.classList.remove('on');
    this.el.querySelectorAll<HTMLElement>('.knob').forEach((k) => (k.style.transform = ''));
  }

  private makeButton(label: string, cls: string, fn: () => void): HTMLButtonElement {
    const b = h('button', `tbtn ${cls}`, label);
    b.type = 'button';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
    b.addEventListener('click', (e) => e.stopPropagation());
    return b;
  }

  private makeStick(side: 'left' | 'right', out: Stick): HTMLElement {
    const base = h('div', `stick ${side}`);
    const knob = h('div', 'knob');
    base.append(knob);
    let id = -1;
    const R = 52;

    const update = (e: PointerEvent): void => {
      const r = base.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > R) {
        dx = (dx / len) * R;
        dy = (dy / len) * R;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 0.12;
      const nx = dx / R;
      const ny = dy / R;
      const m = Math.hypot(nx, ny);
      if (m < dead) {
        out.x = out.y = 0;
      } else {
        out.x = nx;
        out.y = ny;
      }
      this.push();
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = -1;
      out.x = out.y = 0;
      knob.style.transform = '';
      this.push();
    };

    base.addEventListener('pointerdown', (e) => {
      if (id !== -1) return;
      e.preventDefault();
      e.stopPropagation();
      id = e.pointerId;
      try {
        base.setPointerCapture(id);
      } catch {
        /* ignore */
      }
      update(e);
    });
    base.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) update(e);
    });
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
    base.addEventListener('click', (e) => e.stopPropagation());
    return base;
  }

  private push(): void {
    this.input.touchMove.x = this.move.x;
    this.input.touchMove.y = this.move.y;
    this.input.touchLook.x = this.look.x;
    this.input.touchLook.y = this.look.y;
  }
}
