import { t } from '../i18n';
import { AUTOSAVE_SLOT, MANUAL_SLOTS, type SaveManager, type SaveSlotInfo } from '../core/SaveManager';
import type { Settings } from '../core/Settings';
import { button, clear, h } from './dom';

export interface MenuActions {
  newGame(): void;
  continueGame(): void;
  loadSlot(slot: number): Promise<void>;
  saveSlot(slot: number): Promise<string>;
  resume(): void;
  quitToMenu(): void;
  settingsChanged(): void;
  canSave(): boolean;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

/** Owns every menu-type screen: main menu, pause, saves, account, options, ending cards. */
export class Menus {
  readonly el = h('div', 'menus');
  private current: HTMLElement | null = null;

  constructor(
    private actions: MenuActions,
    private saves: SaveManager,
    private settings: Settings,
  ) {}

  private set(node: HTMLElement | null): void {
    this.current?.remove();
    this.current = node;
    if (node) this.el.append(node);
  }

  close(): void {
    this.set(null);
  }

  get open(): boolean {
    return this.current !== null;
  }

  /* ----------------------------- main menu ----------------------------- */
  async main(): Promise<void> {
    const menu = h('div', 'menu');
    const logo = h('h1', 'logo');
    logo.append(document.createTextNode('Last Stop'), h('small', undefined, 'A JOURNEY NOVEL'));
    menu.append(logo, h('p', 'tagline', t('menu.tagline')));
    const list = h('div', 'menu-list');
    const latest = await this.saves.latest();
    const cont = button(t('menu.continue'), '', () => this.actions.continueGame(), latest ? `${latest.meta.label} - ${fmtDate(latest.updatedAt)}` : undefined);
    cont.disabled = !latest;
    list.append(
      cont,
      button(t('menu.new'), 'alt', () => this.actions.newGame()),
      button(t('menu.load'), 'cool', () => void this.slots('load', () => this.main())),
      button(t('menu.account'), 'cool', () => this.account(() => void this.main()), this.saves.username ? t('account.signedin', { name: this.saves.username }) : undefined),
      button(t('menu.options'), 'cool', () => this.options(() => void this.main())),
    );
    menu.append(list, h('div', 'menu-footer', t('menu.footer')));
    this.set(menu);
  }

  /* ------------------------------ pause ------------------------------ */
  pause(): void {
    const modal = h('div', 'modal');
    const p = h('div', 'panel');
    p.append(h('h2', undefined, 'Paused'));
    const row = h('div', 'menu-list');
    row.style.width = '100%';
    row.append(
      button(t('pause.resume'), '', () => this.actions.resume()),
      button(t('pause.save'), 'alt', () => void this.slots('save', () => this.pause())),
      button(t('pause.load'), 'cool', () => void this.slots('load', () => this.pause())),
      button(t('pause.options'), 'cool', () => this.options(() => this.pause())),
      button(t('pause.quit'), 'cool', () => this.actions.quitToMenu()),
    );
    p.append(row);
    modal.append(p);
    this.set(modal);
  }

  /* ------------------------------ slots ------------------------------ */
  async slots(mode: 'save' | 'load', back: () => void): Promise<void> {
    const modal = h('div', 'modal');
    const p = h('div', 'panel');
    p.append(h('h2', undefined, mode === 'save' ? t('pause.save') : t('menu.load')));
    const note = h('div', 'note');
    if (mode === 'save' && !this.actions.canSave()) note.textContent = t('save.busy');
    const info = new Map<number, SaveSlotInfo>((await this.saves.list()).map((s) => [s.slot, s]));
    const slots = mode === 'save' ? MANUAL_SLOTS : [AUTOSAVE_SLOT, ...MANUAL_SLOTS];
    for (const slot of slots) {
      const s = info.get(slot);
      const row = h('div', `slot${s ? '' : ' empty'}`);
      const left = h('div');
      left.append(
        h('div', undefined, slot === AUTOSAVE_SLOT ? t('save.auto') : t('save.slot', { n: slot })),
        h('div', 'meta', s ? `${s.meta.label} - ${fmtTime(s.meta.playtimeSec)} - ${fmtDate(s.updatedAt)} - ${s.source === 'cloud' ? 'online' : 'this device'}` : t('save.empty')),
      );
      row.append(left);
      if (mode === 'save') {
        const b = button('Save', '', async () => {
          if (!this.actions.canSave()) return;
          note.textContent = await this.actions.saveSlot(slot);
          void this.slots('save', back);
        });
        b.disabled = !this.actions.canSave();
        row.append(b);
      } else if (s) {
        row.append(button('Load', '', () => void this.actions.loadSlot(slot).then(() => undefined, (e: Error) => (note.textContent = e.message))));
      }
      p.append(row);
    }
    p.append(note, h('div', 'row'));
    p.lastElementChild!.append(button(t('menu.back'), 'cool', back));
    modal.append(p);
    this.set(modal);
  }

  /* ------------------------------ account ------------------------------ */
  account(back: () => void): void {
    const modal = h('div', 'modal');
    const p = h('div', 'panel');
    p.append(h('h2', undefined, t('account.title')), h('p', 'sub', t('account.desc')));
    const note = h('div', 'note');
    if (this.saves.signedIn) {
      p.append(h('p', 'sub', t('account.signedin', { name: this.saves.username ?? '' })));
      const row = h('div', 'row');
      row.append(
        button(t('account.logout'), 'alt', () => {
          this.saves.logout();
          this.account(back);
        }),
        button(t('menu.back'), 'cool', back),
      );
      p.append(row);
    } else {
      const user = h('input', undefined, undefined, { type: 'text', autocomplete: 'username', maxlength: '24' });
      const pass = h('input', undefined, undefined, { type: 'password', autocomplete: 'current-password' });
      const f1 = h('label', 'field', t('account.username'));
      f1.append(user);
      const f2 = h('label', 'field', t('account.password'));
      f2.append(pass);
      const go = async (mode: 'login' | 'register') => {
        note.textContent = '...';
        try {
          await this.saves.auth(mode, user.value.trim(), pass.value);
          this.account(back);
        } catch (e) {
          note.textContent = e instanceof TypeError ? t('account.offline') : (e as Error).message;
        }
      };
      const row = h('div', 'row');
      row.append(button(t('account.login'), '', () => void go('login')), button(t('account.register'), 'alt', () => void go('register')), button(t('menu.back'), 'cool', back));
      p.append(f1, f2, row);
    }
    p.append(note);
    modal.append(p);
    this.set(modal);
  }

  /* ------------------------------ options ------------------------------ */
  options(back: () => void): void {
    const modal = h('div', 'modal');
    const p = h('div', 'panel');
    p.append(h('h2', undefined, t('options.title')));
    const slider = (label: string, min: number, max: number, step: number, value: number, on: (v: number) => void) => {
      const f = h('label', 'field', label);
      const i = h('input', undefined, undefined, { type: 'range', min: String(min), max: String(max), step: String(step) });
      i.value = String(value);
      i.addEventListener('input', () => {
        on(Number(i.value));
        this.actions.settingsChanged();
      });
      f.append(i);
      return f;
    };
    const check = (label: string, value: boolean, on: (v: boolean) => void) => {
      const c = h('label', 'check');
      const i = h('input', undefined, undefined, { type: 'checkbox' });
      i.checked = value;
      i.addEventListener('change', () => {
        on(i.checked);
        this.actions.settingsChanged();
      });
      c.append(i, document.createTextNode(label));
      return c;
    };
    p.append(
      slider(t('options.master'), 0, 1, 0.05, this.settings.master, (v) => (this.settings.master = v)),
      slider(t('options.sens'), 0.4, 2.5, 0.05, this.settings.sensitivity, (v) => (this.settings.sensitivity = v)),
      check(t('options.subtitles'), this.settings.subtitles, (v) => (this.settings.subtitles = v)),
      check(t('options.voice'), this.settings.voice, (v) => (this.settings.voice = v)),
    );
    const row = h('div', 'row');
    row.append(button(t('menu.back'), 'cool', back));
    p.append(row);
    modal.append(p);
    this.set(modal);
  }

  /* -------------------------- full-screen cards -------------------------- */
  card(opts: { kicker: string; title: string; text: string; actions: { label: string; cls?: string; run: () => void }[] }): void {
    const c = h('div', 'fullcard');
    c.append(h('div', 'kicker', opts.kicker), h('h1', undefined, opts.title), h('p', undefined, opts.text));
    const row = h('div', 'row');
    for (const a of opts.actions) row.append(button(a.label, a.cls ?? '', a.run));
    c.append(row);
    this.set(c);
  }

  loading(text: string): void {
    const c = h('div', 'click-to-play', text);
    this.set(c);
  }

  clearAll(): void {
    clear(this.el);
    this.current = null;
  }
}
