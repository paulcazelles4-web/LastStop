import type { DialogueView } from '@laststop/shared';
import { t } from '../i18n';
import { clear, h } from './dom';

/**
 * Bottom-of-screen conversation UI. Text types out; choices appear after, with
 * cost, lock reason and the consequence hint when the content declares one.
 */
export class DialogueUI {
  readonly el = h('div', 'dialogue hidden');
  private who = h('div', 'who');
  private line = h('div', 'line');
  private more = h('div', 'more', 'SPACE');
  private choices = h('div', 'choices');
  private full = '';
  private shown = 0;
  private typing = false;
  private timer = 0;
  private view: DialogueView | null = null;
  onChoose: (id: string) => void = () => {};
  onAdvance: () => void = () => {};

  constructor() {
    const speech = h('div', 'speech');
    speech.append(this.who, this.line, this.more);
    this.el.append(speech, this.choices);
    this.el.addEventListener('click', () => this.interact());
    window.addEventListener('keydown', (e) => {
      if (this.el.classList.contains('hidden')) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.interact();
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && this.view && !this.typing) {
        const c = this.view.choices[n - 1];
        if (c && !c.locked) this.onChoose(c.id);
      }
    });
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  hide(): void {
    this.el.classList.add('hidden');
    this.view = null;
  }

  show(view: DialogueView): void {
    this.view = view;
    this.el.classList.remove('hidden');
    const inner = view.speaker === '';
    this.who.textContent = inner ? '' : view.speaker;
    this.who.classList.toggle('hidden', inner);
    this.who.classList.toggle('inner', inner);
    this.line.classList.toggle('inner', inner);
    this.full = view.text;
    this.shown = 0;
    this.timer = 0;
    this.typing = true;
    clear(this.choices);
    this.more.classList.add('hidden');
    this.line.textContent = '';
  }

  private interact(): void {
    if (!this.view) return;
    if (this.typing) {
      this.finishTyping();
      return;
    }
    if (this.view.choices.length === 0) this.onAdvance();
  }

  private finishTyping(): void {
    this.typing = false;
    this.line.textContent = this.full;
    const v = this.view;
    if (!v) return;
    if (v.choices.length === 0) {
      this.more.textContent = v.last ? t('dialogue.end') : t('dialogue.continue');
      this.more.classList.remove('hidden');
      return;
    }
    v.choices.forEach((c, i) => {
      const b = h('button', `choice${c.locked ? ' locked' : ''}`);
      b.type = 'button';
      b.append(h('span', 'n', String(i + 1)));
      const txt = h('span');
      txt.append(document.createTextNode(c.text));
      if (c.hint && !c.locked) txt.append(h('span', 'hint', c.hint));
      if (c.locked && c.lockedHint) txt.append(h('span', 'hint', c.lockedHint));
      b.append(txt);
      if (c.cost !== undefined) b.append(h('span', 'cost', `${c.cost} cr`));
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!c.locked) this.onChoose(c.id);
      });
      this.choices.append(b);
    });
  }

  update(dt: number): void {
    if (!this.typing) return;
    this.timer += dt;
    const target = Math.floor(this.timer * 70);
    if (target > this.shown) {
      this.shown = Math.min(this.full.length, target);
      this.line.textContent = this.full.slice(0, this.shown);
    }
    if (this.shown >= this.full.length) {
      this.timer = 0;
      this.finishTyping();
    }
  }
}
