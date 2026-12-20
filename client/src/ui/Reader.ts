import { clear, h } from './dom';

export interface Doc {
  title: string;
  date?: string;
  /** Sections of [heading, paragraphs]. */
  sections: [string, string[]][];
}

/** Full-screen document reader (newspapers, notices, administrative papers). */
export class Reader {
  readonly el = h('div', 'modal hidden');
  private paper = h('div', 'paper');
  onClose: () => void = () => {};

  constructor() {
    this.el.append(this.paper);
    this.el.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (this.visible && (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'Space')) {
        e.preventDefault();
        this.close();
      }
    });
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  open(doc: Doc): void {
    clear(this.paper);
    this.paper.append(h('h3', undefined, doc.title));
    if (doc.date) this.paper.append(h('div', 'date', doc.date));
    for (const [head, paras] of doc.sections) {
      this.paper.append(h('h4', undefined, head));
      for (const p of paras) this.paper.append(h('p', undefined, p));
    }
    this.el.classList.remove('hidden');
  }

  close(): void {
    if (!this.visible) return;
    this.el.classList.add('hidden');
    this.onClose();
  }
}
