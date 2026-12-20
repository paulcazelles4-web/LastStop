import { t } from '../i18n';
import { clear, h } from './dom';

/** Minimal in-world HUD: crosshair, contextual prompt, subtitles, toasts, heat meter. */
export class Hud {
  readonly el = h('div', 'hud');
  private cross = h('div', 'crosshair');
  private prompt = h('div', 'prompt hidden');
  private subtitle = h('div', 'subtitle hidden');
  private toasts = h('div', 'toast-stack');
  private controls = h('div', 'controls', t('hud.controls'));
  private heat = h('div', 'heat');
  private heatBar = h('s');
  private subTimer = 0;
  subtitlesEnabled = true;

  constructor() {
    const bar = h('i');
    bar.append(this.heatBar);
    this.heat.append(document.createTextNode(t('phone.wanted')), bar);
    this.el.append(this.cross, this.prompt, this.subtitle, this.toasts, this.controls, this.heat);
  }

  setVisible(v: boolean): void {
    this.el.classList.toggle('hidden', !v);
  }

  setPrompt(verb: string | null, label?: string): void {
    this.cross.classList.toggle('on', verb !== null);
    if (verb === null) {
      this.prompt.classList.add('hidden');
      return;
    }
    clear(this.prompt);
    this.prompt.append(h('kbd', undefined, t('hud.interact')), h('span', undefined, label ?? ''), h('span', 'verb', verb));
    this.prompt.classList.remove('hidden');
  }

  say(text: string, seconds = 4, bulletin = false): void {
    if (!this.subtitlesEnabled) return;
    this.subtitle.textContent = text;
    this.subtitle.classList.toggle('bulletin', bulletin);
    this.subtitle.classList.remove('hidden');
    this.subTimer = seconds;
  }

  clearSubtitle(): void {
    this.subtitle.classList.add('hidden');
    this.subTimer = 0;
  }

  toast(title: string, detail: string): void {
    const el = h('div', 'toast');
    el.append(h('b', undefined, `${title}: `), document.createTextNode(detail));
    this.toasts.append(el);
    window.setTimeout(() => el.remove(), 4200);
    while (this.toasts.children.length > 4) this.toasts.firstChild?.remove();
  }

  setHeat(v: number): void {
    this.heat.classList.toggle('on', v > 0);
    this.heatBar.style.width = `${Math.min(100, Math.max(0, v))}%`;
  }

  update(dt: number): void {
    if (this.subTimer > 0) {
      this.subTimer -= dt;
      if (this.subTimer <= 0) this.subtitle.classList.add('hidden');
    }
  }
}
