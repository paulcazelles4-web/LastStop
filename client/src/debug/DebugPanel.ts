import {
  DIALOGUES,
  EVENTS,
  describe,
  eligibleEvents,
  validateContent,
  type DialogueRunner,
  type Effect,
  type Primitive,
  type WorldState,
} from '@laststop/shared';
import { clear, h } from '../ui/dom';

export interface DebugHost {
  readonly state: WorldState;
  readonly mode: string;
  readonly sceneFlags: Record<string, boolean | number | string>;
  readonly runner: DialogueRunner | null;
  apply(effects: Effect[]): void;
  teleport(x: number, z: number, yaw: number): void;
  forceAnnouncement(): void;
  forceSisterScene(approach: 'hidden' | 'street'): void;
  spawnPatrol(): void;
  fireEventById(id: string): void;
  openDialogue(id: string): void;
  loadStateJson(json: string): void;
  resetIntro(): void;
}

/**
 * F3 developer panel. Everything here reads the live WorldState and every
 * button really changes the running game (no mock data).
 */
export class DebugPanel {
  readonly el = h('div', 'debug hidden');
  private timer = 0;
  private host: DebugHost;
  private jsonBox = h('textarea');
  private note = h('div');
  private keyIn = h('input', undefined, undefined, { placeholder: 'flag key' });
  private valIn = h('input', undefined, undefined, { placeholder: 'value' });
  private statics = h('div');
  private live = h('div');

  constructor(host: DebugHost) {
    this.host = host;
    this.el.append(h('h4', undefined, 'LAST STOP debug (F3)'), this.statics, this.live);
    this.buildStatics();
  }

  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }

  toggle(): void {
    this.el.classList.toggle('hidden');
    if (this.visible) this.render();
  }

  private btn(label: string, fn: () => void): HTMLButtonElement {
    const b = h('button', undefined, label);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
      this.render();
    });
    return b;
  }

  private parseValue(raw: string): Primitive {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    if (raw.trim() !== '' && !Number.isNaN(Number(raw))) return Number(raw);
    return raw;
  }

  private buildStatics(): void {
    const s = this.statics;
    const H = this.host;
    s.append(h('h4', undefined, 'Teleport'));
    s.append(
      this.btn('Start', () => H.teleport(0, 30, 0)),
      this.btn('Plaza', () => H.teleport(0, 6, 0)),
      this.btn('Forecourt', () => H.teleport(0, -20, 0)),
      this.btn('Courtyard', () => H.teleport(17, -29, Math.PI * 0.55)),
    );
    s.append(h('h4', undefined, 'Sequences'));
    s.append(
      this.btn('Run bulletin', () => H.forceAnnouncement()),
      this.btn('Sister: hidden', () => H.forceSisterScene('hidden')),
      this.btn('Sister: street', () => H.forceSisterScene('street')),
      this.btn('Spawn patrol', () => H.spawnPatrol()),
      this.btn('Reset intro', () => H.resetIntro()),
    );
    s.append(h('h4', undefined, 'Cheats (real state changes)'));
    s.append(
      this.btn('+50 credits', () => H.apply([{ t: 'money', by: 50 }])),
      this.btn('+cap', () => H.apply([{ t: 'give', id: 'cap' }])),
      this.btn('wanted +20', () => H.apply([{ t: 'wanted', by: 20 }])),
      this.btn('wanted 0', () => H.apply([{ t: 'wanted', by: -100 }])),
      this.btn('learn all info', () =>
        H.apply(Object.keys(INFO_IDS()).map((id) => ({ t: 'learn' as const, id, source: 'debug', reliability: 0.9 }))),
      ),
    );
    const row = h('div');
    row.append(
      this.keyIn,
      this.valIn,
      this.btn('set flag', () => H.apply([{ t: 'setFlag', key: this.keyIn.value.trim(), value: this.parseValue(this.valIn.value.trim()) }])),
    );
    s.append(row);
    const dlg = h('div');
    for (const id of Object.keys(DIALOGUES)) dlg.append(this.btn(`dialogue: ${id}`, () => H.openDialogue(id)));
    s.append(h('h4', undefined, 'Open dialogue graph'), dlg);
    s.append(h('h4', undefined, 'State JSON (copy / paste to reproduce a situation)'), this.jsonBox);
    s.append(
      this.btn('Export', () => {
        this.jsonBox.value = JSON.stringify({ state: H.state, sceneFlags: H.sceneFlags }, null, 1);
      }),
      this.btn('Import & apply', () => {
        try {
          H.loadStateJson(this.jsonBox.value);
          this.note.textContent = 'State loaded.';
        } catch (e) {
          this.note.textContent = `Import failed: ${(e as Error).message}`;
        }
      }),
      this.btn('Validate content', () => {
        const errs = validateContent();
        this.note.textContent = errs.length ? errs.join(' | ') : 'Content OK: no errors.';
        this.note.className = errs.length ? 'bad' : 'ok';
      }),
    );
    s.append(this.note);
  }

  private kv(rows: [string, string][]): HTMLElement {
    const d = h('div', 'kv');
    for (const [k, v] of rows) d.append(h('span', undefined, k), h('span', undefined, v));
    return d;
  }

  render(): void {
    const s = this.host.state;
    clear(this.live);
    const L = this.live;
    L.append(h('h4', undefined, 'Overview'));
    L.append(
      this.kv([
        ['mode', this.host.mode],
        ['scene flags', JSON.stringify(this.host.sceneFlags)],
        ['seed', String(s.seed)],
        ['clock (min)', s.clock.toFixed(1)],
        ['location', `${s.location.zoneId}/${s.location.sceneId}`],
        ['money', String(s.money)],
        ['wanted', String(s.wanted)],
        ['dead', s.dead ? `${s.dead.reason}` : 'no'],
        ['ending', s.endingId ?? 'none'],
      ]),
    );
    L.append(h('h4', undefined, `Flags (${Object.keys(s.flags).length})`), this.kv(Object.entries(s.flags).map(([k, v]) => [k, String(v)])));
    L.append(h('h4', undefined, 'Relations'), this.kv(Object.entries(s.relations).map(([k, v]) => [k, String(v)])));
    L.append(
      h('h4', undefined, 'Characters'),
      this.kv(Object.entries(s.characters).map(([k, c]) => [k, `${c.status}${c.met ? '' : ' (unmet)'} ${JSON.stringify(c.memory)}`])),
    );
    L.append(h('h4', undefined, 'Inventory'), this.kv(Object.entries(s.inventory).map(([k, v]) => [k, String(v)])));
    L.append(
      h('h4', undefined, 'Knowledge'),
      this.kv(Object.entries(s.knowledge).map(([k, v]) => [k, `rel ${v.reliability}${v.debunked ? ' DEBUNKED' : ''} - ${v.source}`])),
    );
    L.append(
      h('h4', undefined, 'Events (eligible now / fired)'),
      this.kv(
        EVENTS.map((e) => [
          e.id,
          `${eligibleEvents([e], s).length ? 'ELIGIBLE' : 'no'} fired ${s.firedEvents[e.id] ?? 0}/${e.max ?? 1} | ${describe(e.when)}`,
        ]),
      ),
    );
    for (const e of EVENTS) {
      if (eligibleEvents([e], s).length) L.append(this.btn(`fire ${e.id}`, () => this.host.fireEventById(e.id)));
    }
    const runner = this.host.runner;
    if (runner) {
      const v = runner.view();
      L.append(h('h4', undefined, `Dialogue ${runner.graph.id}#${v?.nodeId ?? 'end'}`));
      L.append(this.kv(runner.explain().map((c) => [c.id, `${c.shown ? 'shown' : 'hidden'} | ${c.why}`])));
    }
    L.append(h('h4', undefined, `History (${s.history.length})`));
    const hist = h('div', 'hist');
    for (const x of s.history.slice().reverse()) hist.append(h('div', undefined, `#${x.n} t${x.at.toFixed(0)} [${x.kind}] ${x.text} {${x.tags.join(',')}}`));
    L.append(hist);
  }

  update(dt: number): void {
    if (!this.visible) return;
    this.timer += dt;
    if (this.timer > 0.5) {
      this.timer = 0;
      this.render();
    }
  }
}

import { INFO } from '@laststop/shared';
function INFO_IDS(): Record<string, true> {
  return Object.fromEntries(INFO.map((i) => [i.id, true as const]));
}
