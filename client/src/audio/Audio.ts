import type { Settings } from '../core/Settings';

/**
 * Fully procedural audio (no copyrighted assets): city ambience, wet-street hiss,
 * distant horns, UI sounds, footsteps, tension drone and a spoken PA voice built
 * on the browser's speech synthesis. Real recorded assets can later replace
 * individual methods without touching callers.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ambienceNodes: AudioNode[] = [];
  private tension: GainNode | null = null;
  private hornTimer = 0;
  private lastStep = 0;

  constructor(private settings: Settings) {}

  /** Must be called from a user gesture. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.settings.master;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  applySettings(): void {
    if (this.master) this.master.gain.value = this.settings.master;
    if (!this.settings.voice) window.speechSynthesis?.cancel();
  }

  private noiseSource(): AudioBufferSourceNode | null {
    if (!this.ctx || !this.noise) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    return src;
  }

  /** Wet city night: low rumble + street hiss + slow modulation. */
  startCityAmbience(): void {
    if (!this.ctx || !this.master || this.ambienceNodes.length) return;
    const ctx = this.ctx;
    const rumble = this.noiseSource();
    const hiss = this.noiseSource();
    if (!rumble || !hiss) return;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 160;
    const rg = ctx.createGain();
    rg.gain.value = 0.35;
    rumble.connect(lp).connect(rg).connect(this.master);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 0.6;
    const hg = ctx.createGain();
    hg.gain.value = 0.05;
    hiss.connect(bp).connect(hg).connect(this.master);
    // slow swell on the hiss, like passing traffic
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(hg.gain);
    lfo.start();
    rumble.start();
    hiss.start();
    // tension drone: two detuned low oscillators, silent until setTension()
    this.tension = ctx.createGain();
    this.tension.gain.value = 0;
    for (const f of [55, 55.7, 82.4]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 220;
      o.connect(flt).connect(this.tension);
      o.start();
      this.ambienceNodes.push(o);
    }
    this.tension.connect(this.master);
    this.ambienceNodes.push(rumble, hiss, lfo, this.tension);
  }

  stopAmbience(): void {
    for (const n of this.ambienceNodes) {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        /* already stopped */
      }
      n.disconnect();
    }
    this.ambienceNodes = [];
    this.tension = null;
  }

  /** 0..1. Slowly raises a low drone as the situation gets worse. */
  setTension(v: number): void {
    if (!this.ctx || !this.tension) return;
    this.tension.gain.setTargetAtTime(Math.min(0.12, Math.max(0, v) * 0.12), this.ctx.currentTime, 1.5);
  }

  /** Called every frame; produces occasional distant horns and sirens. */
  update(dt: number): void {
    if (!this.ready || !this.ambienceNodes.length) return;
    this.hornTimer -= dt;
    if (this.hornTimer <= 0) {
      this.hornTimer = 8 + Math.random() * 18;
      if (Math.random() < 0.6) this.horn();
      else this.siren();
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, when = 0, freqEnd?: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private horn(): void {
    const base = 180 + Math.random() * 80;
    this.tone(base, 0.45, 'square', 0.015);
    this.tone(base * 1.26, 0.45, 'square', 0.012);
  }

  private siren(): void {
    this.tone(500, 1.6, 'sine', 0.012, 0, 900);
    this.tone(900, 1.6, 'sine', 0.012, 1.6, 500);
  }

  /** Two-tone public address chime. */
  chime(): void {
    this.tone(659, 0.5, 'sine', 0.12);
    this.tone(523, 0.7, 'sine', 0.12, 0.35);
  }

  uiTick(): void {
    this.tone(880, 0.05, 'triangle', 0.05);
  }

  uiConfirm(): void {
    this.tone(660, 0.08, 'triangle', 0.06);
    this.tone(990, 0.1, 'triangle', 0.06, 0.07);
  }

  /** Short filtered noise burst. Call with distance walked; throttled internally. */
  footstep(running: boolean): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStep < (running ? 0.28 : 0.42)) return;
    this.lastStep = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500 + Math.random() * 300;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    src.connect(f).connect(g).connect(this.master);
    src.start(now, Math.random());
    src.stop(now + 0.15);
  }

  /** Heavy low hit used at dramatic beats. */
  thud(): void {
    this.tone(90, 0.6, 'sine', 0.3, 0, 35);
  }

  /** Spoken announcement using the browser's speech synthesis, with a chime first. */
  announce(text: string, onEnd?: () => void, chime = true): void {
    if (chime) this.chime();
    const synth = window.speechSynthesis;
    if (!this.settings.voice || !synth || typeof SpeechSynthesisUtterance === 'undefined') {
      window.setTimeout(() => onEnd?.(), Math.min(9000, 1500 + text.length * 55));
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.pitch = 0.6;
    u.rate = 0.88;
    u.volume = Math.min(1, this.settings.master + 0.2);
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      onEnd?.();
    };
    u.onend = finish;
    u.onerror = finish;
    // Safety net: some browsers never fire onend.
    window.setTimeout(finish, Math.min(15000, 3000 + text.length * 90));
    window.setTimeout(() => synth.speak(u), 600);
  }

  stopSpeech(): void {
    window.speechSynthesis?.cancel();
  }
}
