import { INFO_BY_ID, ITEM_BY_ID, type WorldState } from '@laststop/shared';
import { t } from '../i18n';
import { clear, h } from './dom';

type Tab = 'info' | 'wallet' | 'log';

/**
 * The protagonist's phone. This is where the player reviews everything the
 * game actually tracks: information (with reliability), money/items, and the
 * decision history. It reads live from the WorldState, nothing is cached.
 */
export class PhoneUI {
  readonly el = h('div', 'phone hidden');
  private body = h('div', 'body');
  private tabs: Record<Tab, HTMLButtonElement>;
  private clockEl = h('span');
  private tab: Tab = 'info';
  private getState: () => WorldState;

  constructor(getState: () => WorldState) {
    this.getState = getState;
    const screen = h('div', 'screen');
    const top = h('div', 'top');
    top.append(this.clockEl, h('span', undefined, 'LAST STOP'));
    const bar = h('div', 'tabs');
    this.tabs = {
      info: this.mkTab(t('phone.info'), 'info'),
      wallet: this.mkTab(t('phone.wallet'), 'wallet'),
      log: this.mkTab(t('phone.log'), 'log'),
    };
    bar.append(this.tabs.info, this.tabs.wallet, this.tabs.log);
    screen.append(top, bar, this.body);
    this.el.append(screen);
  }

  private mkTab(label: string, tab: Tab): HTMLButtonElement {
    const b = h('button', 'tab', label);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.tab = tab;
      this.render();
    });
    return b;
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  show(): void {
    this.el.classList.remove('hidden');
    this.render();
  }

  hide(): void {
    this.el.classList.add('hidden');
  }

  render(): void {
    const s = this.getState();
    for (const [k, b] of Object.entries(this.tabs)) b.classList.toggle('on', k === this.tab);
    const mins = Math.floor(18 * 60 + 30 + s.clock);
    this.clockEl.textContent = `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    clear(this.body);
    if (this.tab === 'info') this.renderInfo(s);
    else if (this.tab === 'wallet') this.renderWallet(s);
    else this.renderLog(s);
  }

  private renderInfo(s: WorldState): void {
    const entries = Object.entries(s.knowledge).sort((a, b) => b[1].learnedAt - a[1].learnedAt);
    if (entries.length === 0) {
      this.body.append(h('div', 'empty-note', t('phone.nothing')));
      return;
    }
    for (const [id, k] of entries) {
      const def = INFO_BY_ID[id];
      if (!def) continue;
      const card = h('div', `card${k.debunked ? ' bad' : ''}`);
      card.append(h('h4', undefined, def.title), h('div', undefined, def.text));
      const badge = h('span', 'badge');
      if (k.debunked) {
        badge.textContent = t('phone.false');
        badge.classList.add('bad');
      } else if (k.reliability >= 0.7) {
        badge.textContent = t('phone.reliable', { src: k.source });
        badge.classList.add('good');
      } else {
        badge.textContent = t('phone.unsure', { src: k.source });
        badge.classList.add('mid');
      }
      card.append(badge);
      this.body.append(card);
    }
  }

  private renderWallet(s: WorldState): void {
    this.body.append(h('div', 'cash', t('phone.credits', { n: s.money })));
    const items = Object.entries(s.inventory);
    if (items.length === 0) this.body.append(h('div', 'empty-note', t('phone.nothing')));
    for (const [id, qty] of items) {
      const def = ITEM_BY_ID[id];
      if (!def) continue;
      const card = h('div', 'card');
      card.append(h('h4', undefined, qty > 1 ? `${def.name} x${qty}` : def.name), h('div', undefined, def.description));
      this.body.append(card);
    }
  }

  private renderLog(s: WorldState): void {
    const rows = s.history.filter((x) => x.kind !== 'start').slice().reverse();
    if (rows.length === 0) this.body.append(h('div', 'empty-note', t('phone.nothing')));
    for (const x of rows) {
      const card = h('div', 'card');
      card.append(h('h4', undefined, x.kind.replace(/_/g, ' ')), h('div', undefined, x.text));
      this.body.append(card);
    }
  }
}
