import * as THREE from 'three';
import {
  DIALOGUES,
  DOCUMENTS,
  ENDING_BY_ID,
  ENDINGS,
  EVENTS,
  INFO_BY_ID,
  ITEM_BY_ID,
  DialogueRunner,
  applyEffects,
  fireEvent,
  migrateState,
  newGameState,
  pickEvent,
  type Effect,
  type EngineSignal,
  type WorldState,
} from '@laststop/shared';
import { GameAudio } from '../audio/Audio';
import { Input } from '../core/Input';
import { TouchControls } from '../ui/TouchControls';
import { SaveManager, AUTOSAVE_SLOT, type PlayerSnapshot } from '../core/SaveManager';
import { loadSettings, saveSettings, type Settings } from '../core/Settings';
import { DebugPanel, type DebugHost } from '../debug/DebugPanel';
import { t } from '../i18n';
import { STREET, buildGridlockStreet, type StreetScene } from '../scenes/GridlockStreet';
import { Hands } from '../systems/Hands';
import { InteractionSystem } from '../systems/Interaction';
import { PlayerController } from '../systems/PlayerController';
import { DialogueUI } from '../ui/DialogueUI';
import { Hud } from '../ui/Hud';
import { Menus } from '../ui/Menus';
import { PhoneUI } from '../ui/PhoneUI';
import { Reader } from '../ui/Reader';
import { h } from '../ui/dom';
import { GRIDLOCK_DUSK, applyMood, createPost, createSky, followSun, type Post, type Rig } from '../world/style';
import { hitbox } from '../world/props';
import { Announcement } from './Announcement';
import { Patrol } from './Patrol';
import { SisterScene, type Approach } from './SisterScene';
import type { GameContext, Mode, SceneFlags } from './context';

const POSTER_TEXT: Record<string, string> = {
  obey: 'KNOW YOUR ZONE. "Stability is a shared duty."',
  zones: 'SEVEN ZONES, ONE NATION. "Balanced. Protected. Together."',
  report: 'SEE IT? SAY IT. "Report to your nearest Bureau post."',
  ration: 'RATION DAY: FRIDAY. "Bring your zone card. No card, no ration."',
  lost: '"Have you seen Lena? Missing since March. Block 6. Please." ...Nobody ever says where they go.',
};

const ENDINGS_KEY = 'laststop.endings';

interface Pending {
  at: number;
  fn: () => void;
}

export class Game implements GameContext, DebugHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.05, 700);
  private post: Post;
  private rig: Rig;
  readonly input: Input;
  readonly audio: GameAudio;
  readonly player: PlayerController;
  readonly hands: Hands;
  readonly interaction: InteractionSystem;
  readonly hud = new Hud();
  readonly dialogueUI = new DialogueUI();
  readonly phone: PhoneUI;
  readonly reader = new Reader();
  readonly menus: Menus;
  readonly debug: DebugPanel;
  readonly saves = new SaveManager();
  readonly settings: Settings = loadSettings();

  state: WorldState = newGameState(1);
  sceneFlags: SceneFlags = { announcement: 'none', sister: 'none' };
  street!: StreetScene;
  mode: Mode = 'menu';
  sceneLook: THREE.Vector3 | null = null;
  runner: DialogueRunner | null = null;

  private announcement!: Announcement;
  private sister!: SisterScene;
  private patrol!: Patrol;
  private clickEl = h('div', 'click-to-play hidden', t('pause.click'));
  private pausedFrom: Mode = 'play';
  private expectUnlock = false;
  private touch!: TouchControls;
  private afterDialogue: (() => void) | null = null;
  private dialogueLook = false;
  private scheduled: Pending[] = [];
  private time = 0;
  private playtime = 0;
  private eventTimer = 0;
  private autosaveTimer = 0;
  private last = 0;
  private speaking: { skip(): void } | null = null;
  private deathT = -1;
  private menuT = 0;
  private lampTarget = new THREE.Vector3();

  constructor(private canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.add(this.camera);
    this.scene.add(createSky(GRIDLOCK_DUSK));
    this.rig = applyMood(this.scene, GRIDLOCK_DUSK);
    this.post = createPost(this.renderer, this.scene, this.camera);

    this.input = new Input(canvas);
    this.audio = new GameAudio(this.settings);
    this.hands = new Hands(this.camera);
    this.player = new PlayerController(this.camera, this.input, [], STREET.bounds);
    this.player.onFootstep = (run) => this.audio.footstep(run);
    this.interaction = new InteractionSystem(this.camera);
    this.phone = new PhoneUI(() => this.state);

    this.touch = new TouchControls(this.input, {
      interact: () => {
        if (this.mode === 'play' && this.interaction.useCurrent()) this.hands.reach(0.7);
      },
      phone: () => {
        if (this.mode === 'play') this.openPhone();
        else if (this.mode === 'phone') this.closePhone();
      },
      pause: () => {
        if (this.mode === 'play' || this.mode === 'cutscene') this.openPause();
      },
      skip: () => {
        if (this.announcement.active) this.speaking?.skip();
      },
    });
    this.menus = new Menus(
      {
        newGame: () => this.newGame(),
        continueGame: () => void this.continueGame(),
        loadSlot: (slot) => this.loadSlot(slot),
        saveSlot: (slot) => this.saveSlot(slot),
        resume: () => this.resume(),
        quitToMenu: () => this.quitToMenu(),
        settingsChanged: () => this.settingsChanged(),
        canSave: () => this.canSave(),
      },
      this.saves,
      this.settings,
    );
    this.debug = new DebugPanel(this);

    uiRoot.append(this.hud.el, this.dialogueUI.el, this.phone.el, this.reader.el, this.menus.el, this.clickEl, this.debug.el, this.touch.el);
    this.hud.setVisible(false);

    this.dialogueUI.onChoose = (id) => this.dialogueChoose(id);
    this.dialogueUI.onAdvance = () => this.dialogueAdvance();
    this.reader.onClose = () => {
      if (this.mode === 'reader') {
        this.mode = 'play';
        this.relock();
      }
    };

    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    document.getElementById('game')!.addEventListener('click', () => {
      if ((this.mode === 'play' || this.mode === 'cutscene') && !this.input.locked) this.lock();
    });

    this.settingsChanged();
    this.loadStreet();
    this.resize();
    (window as unknown as { __LASTSTOP__: Game }).__LASTSTOP__ = this;
  }

  /* ============================== lifecycle ============================== */

  async boot(): Promise<void> {
    this.mode = 'menu';
    await this.menus.main();
    this.last = performance.now();
    requestAnimationFrame((n) => this.frame(n));
  }

  private loadStreet(): void {
    if (this.street) {
      this.scene.remove(this.street.root);
      this.street.root.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
    }
    this.street = buildGridlockStreet();
    this.scene.add(this.street.root);
    this.player.colliders = this.street.colliders;
    this.interaction.clear();
    this.interaction.occluders = this.street.occluders;
    this.scheduled.length = 0;
    this.speaking = null;
    this.announcement = new Announcement(this);
    this.sister = new SisterScene(this);
    this.patrol = new Patrol(this);
    this.sceneLook = null;
    this.deathT = -1;
    this.registerInteractions();
  }

  private beginPlay(x: number, z: number, yaw: number): void {
    this.menus.close();
    this.hud.setVisible(true);
    this.mode = 'play';
    this.player.movementLocked = false;
    this.player.lookLocked = false;
    this.player.teleport(x, z, yaw);
    this.player.shake = 0;
    this.eventTimer = 0;
    this.autosaveTimer = 0;
    this.audio.unlock();
    this.audio.startCityAmbience();
    this.audio.setTension(this.state.wanted / 100);
    this.lock();
  }

  newGame(): void {
    this.audio.unlock();
    this.state = newGameState();
    this.sceneFlags = { announcement: 'none', sister: 'none' };
    this.playtime = 0;
    this.time = 0;
    this.loadStreet();
    this.beginPlay(STREET.start.x, STREET.start.z, STREET.start.yaw);
  }

  async continueGame(): Promise<void> {
    const latest = await this.saves.latest();
    if (latest) await this.loadSlot(latest.slot);
  }

  async loadSlot(slot: number): Promise<void> {
    const s = await this.saves.load(slot);
    if (!s) throw new Error(t('save.none'));
    this.audio.unlock();
    this.state = s.state;
    this.sceneFlags = { announcement: 'none', sister: 'none', ...s.player.sceneFlags };
    this.playtime = s.meta.playtimeSec;
    this.loadStreet();
    this.restoreWorld();
    this.beginPlay(s.player.x, s.player.z, s.player.yaw);
    this.hud.toast(t('save.loaded'), s.meta.label);
  }

  /** Re-create the visible consequences of a loaded state. */
  private restoreWorld(): void {
    if (this.state.flags['announcement_seen']) {
      this.sceneFlags['announcement'] = 'done';
      this.announcement.applyAftermath();
    }
    if (this.state.flags['intro_complete']) {
      this.sceneFlags['sister'] = 'done';
      this.sister.restoreDone();
    }
    // Tomas visibly keeps his distance when he was threatened.
    if (this.state.flags['tomas_resolved'] && (this.state.relations['tomas'] ?? 0) < -10) {
      this.street.tomas.pose = 'arms_crossed';
    }
  }

  quitToMenu(): void {
    this.speaking?.skip();
    this.audio.stopSpeech();
    this.audio.stopAmbience();
    this.expectUnlock = true;
    document.exitPointerLock();
    this.dialogueUI.hide();
    this.phone.hide();
    this.reader.el.classList.add('hidden');
    this.hud.setVisible(false);
    this.hands.setPhone(false);
    this.state = newGameState(1);
    this.sceneFlags = { announcement: 'none', sister: 'none' };
    this.loadStreet();
    this.mode = 'menu';
    void this.menus.main();
  }

  private settingsChanged(): void {
    saveSettings(this.settings);
    this.audio.applySettings();
    this.hud.subtitlesEnabled = this.settings.subtitles;
    this.player.sensitivity = this.settings.sensitivity;
  }

  /* ============================== pointer / pause ============================== */

  private lock(): void {
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => {});
    } catch {
      /* needs a user gesture: the click-to-play overlay handles it */
    }
  }

  private unlock(): void {
    if (document.pointerLockElement) {
      this.expectUnlock = true;
      document.exitPointerLock();
    }
  }

  private relock(): void {
    this.lock();
  }

  private onLockChange(): void {
    const locked = document.pointerLockElement === this.canvas;
    if (!locked && !this.expectUnlock && (this.mode === 'play' || this.mode === 'cutscene')) this.openPause();
    this.expectUnlock = false;
  }

  private openPause(): void {
    this.pausedFrom = this.mode;
    this.mode = 'paused';
    this.hud.setPrompt(null);
    window.speechSynthesis?.pause();
    this.menus.pause();
  }

  private resume(): void {
    this.menus.close();
    this.mode = this.pausedFrom;
    window.speechSynthesis?.resume();
    this.lock();
  }

  /* ============================== input ============================== */

  private onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'F3') {
      e.preventDefault();
      this.debug.toggle();
      return;
    }
    if (e.code === 'Space' && this.announcement.active) {
      e.preventDefault();
      this.speaking?.skip();
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      if (this.mode === 'play') this.openPhone();
      else if (this.mode === 'phone') this.closePhone();
      return;
    }
    if (e.code === 'Escape') {
      if (this.mode === 'phone') this.closePhone();
      return;
    }
    if (e.code === 'KeyE' && this.mode === 'play') {
      if (this.interaction.useCurrent()) this.hands.reach(0.7);
    }
  }

  private openPhone(): void {
    this.mode = 'phone';
    this.unlock();
    this.hands.setPhone(true);
    this.phone.show();
    this.hud.setPrompt(null);
    this.audio.uiTick();
  }

  private closePhone(): void {
    this.phone.hide();
    this.hands.setPhone(false);
    this.mode = 'play';
    this.relock();
  }

  /* ============================== interactions ============================== */

  private registerInteractions(): void {
    const s = this.street;
    const I = this.interaction;
    for (const n of [s.tomas, s.kip]) hitbox(n.rig.group, 0, 1, 0, 1.0, 2.0, 1.0, 'hit');

    I.register({
      id: 'tomas',
      label: 'Old Tomas',
      verb: t('interact.talk'),
      targets: [s.tomas.rig.group],
      maxDist: 3.4,
      onUse: () => this.talkTo('tomas', s.tomas),
    });
    I.register({
      id: 'kip',
      label: 'Kip',
      verb: t('interact.talk'),
      targets: [s.kip.rig.group],
      maxDist: 3.4,
      onUse: () => this.talkTo('kip', s.kip),
    });
    I.register({
      id: 'newsstand',
      label: 'Newspaper stand',
      verb: t('interact.read'),
      targets: [s.newsstand],
      maxDist: 3,
      onUse: () => this.readDocument('courier_gridlock'),
    });
    I.register({
      id: 'door14',
      label: 'Block 14',
      verb: t('interact.look'),
      targets: [s.blockDoor],
      maxDist: 5,
      enabled: () => this.sceneFlags['sister'] === 'none',
      onUse: () => this.hud.say('Home. The lights are on upstairs... it is too quiet.', 4),
    });
    let i = 0;
    s.root.traverse((o) => {
      const kind = o.userData['poster'] as string | undefined;
      if (!kind) return;
      I.register({
        id: `poster_${i++}`,
        label: 'Poster',
        verb: t('interact.read'),
        targets: [o],
        maxDist: 3.2,
        onUse: () => this.hud.say(POSTER_TEXT[kind] ?? '', 5),
      });
    });
  }

  private talkTo(graph: string, npc: { watch(v: THREE.Vector3 | null): void; position: THREE.Vector3; unfreeze(): void }): void {
    npc.unfreeze();
    npc.watch(this.player.position);
    if (!this.sceneLook) {
      this.sceneLook = new THREE.Vector3(npc.position.x, 1.5, npc.position.z);
      this.dialogueLook = true;
    }
    this.startDialogue(graph, () => npc.watch(null));
  }

  private readDocument(id: string): void {
    const def = DOCUMENTS[id];
    if (!def) return;
    this.unlock();
    this.mode = 'reader';
    this.hud.setPrompt(null);
    this.reader.open({ title: def.title, date: def.date, sections: def.sections });
    if (def.learns) {
      this.apply(def.learns.map((l) => ({ t: 'learn' as const, id: l.id, source: l.source, reliability: l.reliability })));
    }
    this.apply([{ t: 'record', kind: 'read', tags: [`read:${id}`], text: `Read ${def.title}.` }]);
  }

  /* ============================== dialogue ============================== */

  startDialogue(graphId: string, onEnd: () => void): void {
    const graph = DIALOGUES[graphId];
    if (!graph) throw new Error(`Unknown dialogue graph "${graphId}"`);
    this.runner = new DialogueRunner(graph, this.state);
    this.afterDialogue = onEnd;
    this.mode = 'dialogue';
    this.hud.setPrompt(null);
    this.unlock();
    const snap = this.snapshot();
    const view = this.runner.start();
    this.feedback(snap);
    this.handleSignals(this.runner.drainSignals());
    if (view) this.dialogueUI.show(view);
    else this.endDialogue();
  }

  private dialogueChoose(choiceId: string): void {
    const r = this.runner;
    if (!r) return;
    const snap = this.snapshot();
    if (!r.choose(choiceId)) return;
    this.audio.uiConfirm();
    this.feedback(snap);
    this.handleSignals(r.drainSignals());
    this.renderDialogue();
  }

  private dialogueAdvance(): void {
    const r = this.runner;
    if (!r) return;
    const snap = this.snapshot();
    r.advance();
    this.feedback(snap);
    this.handleSignals(r.drainSignals());
    this.renderDialogue();
  }

  private renderDialogue(): void {
    const view = this.runner?.view();
    if (!view) this.endDialogue();
    else this.dialogueUI.show(view);
  }

  private endDialogue(): void {
    this.dialogueUI.hide();
    this.runner = null;
    if (this.dialogueLook) {
      this.sceneLook = null;
      this.dialogueLook = false;
    }
    const cb = this.afterDialogue;
    this.afterDialogue = null;
    if (this.state.dead || this.state.endingId) {
      this.showEnding(this.state.dead ? 1.6 : 0.8);
      return;
    }
    this.mode = 'play';
    this.relock();
    cb?.();
    this.autosave();
  }

  /* ============================== state feedback ============================== */

  private snapshot() {
    return { know: new Set(Object.keys(this.state.knowledge)), inv: { ...this.state.inventory }, money: this.state.money, debunked: Object.entries(this.state.knowledge).filter(([, k]) => k.debunked).length };
  }

  private feedback(before: ReturnType<Game['snapshot']>): void {
    for (const id of Object.keys(this.state.knowledge)) {
      if (!before.know.has(id)) this.hud.toast(t('learn.new'), INFO_BY_ID[id]?.title ?? id);
    }
    for (const [id, qty] of Object.entries(this.state.inventory)) {
      if ((before.inv[id] ?? 0) < qty) this.hud.toast(t('item.new'), ITEM_BY_ID[id]?.name ?? id);
    }
    const dm = this.state.money - before.money;
    if (dm !== 0) this.hud.toast('Credits', `${dm > 0 ? '+' : ''}${dm}`);
    if (this.phone.visible) this.phone.render();
  }

  apply(effects: Effect[]): void {
    const snap = this.snapshot();
    const signals = applyEffects(this.state, effects);
    this.feedback(snap);
    this.handleSignals(signals);
  }

  handleSignals(signals: EngineSignal[]): void {
    for (const s of signals) {
      switch (s.name) {
        case 'pa':
          if (!this.speaking) this.speak([String(s.args?.['text'] ?? '')], { bulletin: true });
          break;
        case 'spawn_patrol':
          this.patrol.spawn();
          break;
        case 'alarm':
          this.hud.say('A whistle cuts through the street.', 3);
          this.audio.thud();
          break;
        case 'intro_complete':
          break; // the scene director reacts to the dialogue ending
        default:
          console.warn(`[game] unhandled signal "${s.name}"`);
      }
    }
  }

  /* ============================== timing helpers ============================== */

  after(seconds: number, fn: () => void): void {
    this.scheduled.push({ at: this.time + seconds, fn });
  }

  speak(lines: string[], opts: { bulletin?: boolean; onDone?: () => void }): { skip(): void } {
    let i = 0;
    let done = false;
    let gen = 0;
    const handle = {
      skip: () => {
        if (done) return;
        done = true;
        gen++;
        this.audio.stopSpeech();
        this.hud.clearSubtitle();
        this.speaking = null;
        opts.onDone?.();
      },
    };
    const next = () => {
      if (done) return;
      if (i >= lines.length) {
        done = true;
        this.speaking = null;
        this.hud.clearSubtitle();
        opts.onDone?.();
        return;
      }
      const line = lines[i]!;
      const my = ++gen;
      this.hud.say(line, 60, opts.bulletin);
      this.audio.announce(
        line,
        () => {
          if (my !== gen || done) return;
          window.setTimeout(() => {
            if (my === gen && !done) {
              i++;
              next();
            }
          }, 500);
        },
        i === 0,
      );
    };
    this.speaking = handle;
    next();
    return handle;
  }

  chapterCard(): void {
    if (this.sceneFlags['chapterCard'] || this.mode === 'ended') return;
    this.sceneFlags['chapterCard'] = true;
    this.unlock();
    this.mode = 'paused';
    this.pausedFrom = 'play';
    this.menus.card({
      kicker: t('chapter.title'),
      title: 'Wanted',
      text: t('chapter.sub'),
      actions: [
        {
          label: t('chapter.continue'),
          run: () => {
            this.menus.close();
            this.mode = 'play';
            this.lock();
          },
        },
        { label: t('ending.again'), cls: 'cool', run: () => this.quitToMenu() },
      ],
    });
    this.autosave();
  }

  /* ============================== endings ============================== */

  showEnding(delay = 0.6): void {
    if (this.mode === 'ended') return;
    const id = this.state.endingId;
    if (!id) return;
    this.mode = 'cutscene';
    this.player.movementLocked = true;
    this.hud.setPrompt(null);
    if (this.state.dead) {
      this.audio.thud();
      this.player.shake = 0.05;
      this.deathT = 0;
    }
    this.after(delay, () => {
      this.mode = 'ended';
      this.unlock();
      this.hud.setVisible(false);
      this.audio.stopSpeech();
      const def = ENDING_BY_ID[id];
      const found = this.rememberEnding(id);
      this.menus.card({
        kicker: this.state.dead ? t('death.title') : t('ending.title'),
        title: def?.title ?? id,
        text: `${def?.summary ?? ''}\n\nEndings found: ${found} / ${ENDINGS.length} (prototype list; more will be added).`,
        actions: [
          { label: t('ending.load'), cls: 'cool', run: () => void this.menus.slots('load', () => this.showEndingAgain(id)) },
          { label: t('ending.again'), run: () => this.quitToMenu() },
        ],
      });
    });
  }

  private showEndingAgain(id: string): void {
    const def = ENDING_BY_ID[id];
    this.menus.card({
      kicker: t('ending.title'),
      title: def?.title ?? id,
      text: def?.summary ?? '',
      actions: [
        { label: t('ending.load'), cls: 'cool', run: () => void this.menus.slots('load', () => this.showEndingAgain(id)) },
        { label: t('ending.again'), run: () => this.quitToMenu() },
      ],
    });
  }

  private rememberEnding(id: string): number {
    try {
      const list = new Set<string>(JSON.parse(localStorage.getItem(ENDINGS_KEY) ?? '[]') as string[]);
      list.add(id);
      localStorage.setItem(ENDINGS_KEY, JSON.stringify([...list]));
      return list.size;
    } catch {
      return 1;
    }
  }

  /* ============================== saving ============================== */

  canSave(): boolean {
    const okMode = this.mode === 'play' || (this.mode === 'paused' && this.pausedFrom === 'play');
    return okMode && this.sceneFlags['sister'] !== 'running' && !this.announcement.active && !this.patrol.present && !this.state.dead && !this.state.endingId;
  }

  private label(): string {
    const f = this.state.flags;
    const where = f['intro_complete'] ? 'After the arrest' : f['announcement_seen'] ? 'Wanted' : 'Evening walk';
    return `Gridlock - ${where}`;
  }

  async saveSlot(slot: number): Promise<string> {
    if (!this.canSave()) return t('save.busy');
    const snap: PlayerSnapshot = { x: this.player.position.x, z: this.player.position.z, yaw: this.player.yaw, sceneFlags: { ...this.sceneFlags } };
    try {
      const where = await this.saves.save(slot, this.state, snap, {
        label: this.label(),
        playtimeSec: Math.round(this.playtime),
        zone: this.state.location.zoneId,
      });
      return where === 'cloud' ? t('save.saved') : this.saves.signedIn ? t('save.saved') : t('save.local');
    } catch (e) {
      return t('save.failed', { why: (e as Error).message });
    }
  }

  autosave(): void {
    if (!this.canSave() && !(this.mode === 'play' && this.sceneFlags['sister'] !== 'running')) return;
    if (!this.canSave()) return;
    void this.saveSlot(AUTOSAVE_SLOT).then((msg) => {
      if (msg.startsWith('Could not')) this.hud.toast('Autosave', msg);
    });
  }

  /* ============================== main loop ============================== */

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.post.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    try {
      this.tick(dt);
    } catch (e) {
      console.error('[game] frame error', e);
    }
    this.post.render(dt);
    this.input.endFrame();
    requestAnimationFrame((n) => this.frame(n));
  }

  private tick(dt: number): void {
    this.time += dt;
    const street = this.street;

    if (this.mode === 'menu') {
      this.menuT += dt;
      const a = this.menuT * 0.07;
      this.camera.position.set(Math.sin(a) * 1.2 + 6.5, 2.6 + Math.sin(a * 0.7) * 0.5, 26 - ((this.menuT * 0.5) % 40) * 0.6);
      this.camera.lookAt(-1, 6.5, -12);
      this.camera.rotation.z = 0;
      street.update(dt, this.time, this.camera.position);
      this.hands.update(dt);
      followSun(this.rig, this.camera.position);
      this.menus.el.classList.remove('hidden');
      return;
    }
    if (this.mode === 'paused' || this.mode === 'ended') {
      this.hands.update(dt);
      return;
    }

    // scheduled callbacks
    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      const p = this.scheduled[i]!;
      if (p.at <= this.time) {
        this.scheduled.splice(i, 1);
        p.fn();
      }
    }

    this.playtime += dt;
    this.state.clock += dt / 10;

    this.player.movementLocked = this.mode !== 'play';
    this.player.lookLocked = this.mode !== 'play' || this.sceneLook !== null;
    this.player.update(dt);
    if (this.sceneLook) this.player.lookAt(this.sceneLook, dt, 1.8);

    // death fall
    if (this.deathT >= 0) {
      this.deathT += dt;
      this.player.pitch += (-1.25 - this.player.pitch) * Math.min(1, dt * 2.2);
      this.player.shake = Math.max(0, this.player.shake - dt * 0.02);
    }

    // interaction prompt
    this.interaction.update(this.mode === 'play');
    const cur = this.interaction.current;
    this.hud.setPrompt(cur ? cur.verb : null, cur?.label);

    // world
    const barks = street.update(dt, this.time, this.player.position);
    if (barks[0] && this.mode === 'play') this.hud.say(barks[0], 3.2);
    this.sister.update(dt, this.time);
    this.patrol.update(dt);
    this.hands.update(dt);
    this.audio.update(dt);
    this.hud.update(dt);
    this.dialogueUI.update(dt);
    this.debug.update(dt);
    this.hud.setHeat(this.state.wanted);

    // lights + shadows follow the player
    followSun(this.rig, this.lampTarget.copy(this.player.position));
    // vignette of danger: heat darkens the grade slightly
    this.post.grade.uniforms['vignette']!.value = 0.38 + Math.min(0.2, this.state.wanted / 400);

    // click-to-play overlay when pointer lock was lost in a playable mode
    const needClick = (this.mode === 'play' || this.mode === 'cutscene') && !this.input.locked && !this.menus.open;
    this.clickEl.classList.toggle('hidden', !needClick);
    document.getElementById('game')!.classList.toggle('is-touch', this.input.touchMode);
    this.touch.setState(
      this.menus.open ? 'off' : this.mode === 'play' || this.mode === 'cutscene' ? 'play' : this.mode === 'phone' ? 'phone' : 'off',
      this.announcement.active,
    );

    // triggers
    if (this.mode === 'play') {
      if (this.announcement.shouldStart()) this.announcement.start();
      const approach = this.sister.shouldStart();
      if (approach) this.sister.start(approach);
      this.eventTimer += dt;
      if (this.eventTimer > 20 && this.sceneFlags['sister'] !== 'running' && !this.announcement.active) {
        this.eventTimer = 0;
        const ev = pickEvent(EVENTS, this.state, `ev${Math.floor(this.playtime)}`);
        if (ev) this.handleSignals(fireEvent(ev, this.state));
      }
      this.autosaveTimer += dt;
      if (this.autosaveTimer > 60) {
        this.autosaveTimer = 0;
        this.autosave();
      }
    }
  }

  /* ============================== debug host ============================== */

  teleport(x: number, z: number, yaw: number): void {
    this.player.teleport(x, z, yaw);
  }

  forceAnnouncement(): void {
    if (this.mode !== 'play') return;
    this.state.flags['announcement_seen'] = false;
    this.sceneFlags['announcement'] = 'none';
    for (const s of this.street.screens) s.screen.setMode('ambient');
    this.announcement.start();
  }

  forceSisterScene(approach: Approach): void {
    if (this.mode !== 'play') return;
    if (!this.state.flags['announcement_seen']) {
      this.state.flags['announcement_seen'] = true;
      this.sceneFlags['announcement'] = 'done';
      this.announcement.applyAftermath();
    }
    delete this.state.flags['intro_complete'];
    this.sceneFlags['sister'] = 'none';
    if (approach === 'hidden') this.player.teleport(17, -29, Math.PI * 0.55);
    else this.player.teleport(0, -25.5, 0);
  }

  spawnPatrol(): void {
    this.patrol.spawn();
  }

  fireEventById(id: string): void {
    const ev = EVENTS.find((e) => e.id === id);
    if (ev) this.handleSignals(fireEvent(ev, this.state));
  }

  openDialogue(id: string): void {
    if (this.mode !== 'play') return;
    this.startDialogue(id, () => {});
  }

  loadStateJson(json: string): void {
    const raw = JSON.parse(json) as { state: unknown; sceneFlags?: SceneFlags };
    this.state = migrateState(raw.state);
    this.sceneFlags = { announcement: 'none', sister: 'none', ...(raw.sceneFlags ?? {}) };
    this.loadStreet();
    this.restoreWorld();
    this.beginPlay(0, 6, 0);
  }

  resetIntro(): void {
    const seed = this.state.seed;
    this.state = newGameState(seed);
    this.sceneFlags = { announcement: 'none', sister: 'none' };
    this.loadStreet();
    this.beginPlay(STREET.start.x, STREET.start.z, STREET.start.yaw);
  }
}
