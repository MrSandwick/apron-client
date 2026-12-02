import {
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  Signal,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RoomAmbience } from './room-ambience';

// Short synthesized cues the page can trigger
export type SoundCue =
  | 'pop'
  | 'bonk'
  | 'ding'
  | 'whoosh'
  | 'clink'
  | 'clack'
  | 'bubble'
  | 'glug'
  | 'plate'
  | 'paper';

// Looping backgrounds, each switched on and off on its own
export type AmbienceKind = 'grill' | 'room';

const STORAGE_KEY = 'ahjoomah-sound';
const AMBIENCE_KINDS: readonly AmbienceKind[] = ['grill', 'room'];
// Grill sizzle level, and the fade time of every ambience in seconds
const AMBIENCE_GAIN = 0.035;
const AMBIENCE_FADE = 0.4;
// Events that count as a user gesture; pointerdown is left out since it does not for touch
const GESTURES = ['pointerup', 'click', 'keydown'] as const;
// A cue asked for while the context was still waking is dropped once older than this (ms)
const CUE_PATIENCE = 300;
// Floor for exponential ramps, which cannot reach zero
const SILENT = 0.0001;

// Constructor lookup that also covers older Safari's prefixed AudioContext
type AudioContextCtor = new () => AudioContext;
interface AudioWindow {
  AudioContext?: AudioContextCtor;
  webkitAudioContext?: AudioContextCtor;
}

// A sounding ambience, which fades out over the given seconds when stopped
interface Ambience {
  stop: (fade: number) => void;
}

// One kind of ambience: what the host last asked for, and its sound while it plays
interface Layer {
  wanted: boolean;
  playing: Ambience | null;
}

// Optional sound layer, off until the visitor opts in. Everything but the room recording is
// synthesized with Web Audio, and the AudioContext is only ever created inside a user gesture.
@Injectable({ providedIn: 'root' })
export class AhjoomahSound {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly enabledState = signal(false);
  readonly enabled: Signal<boolean> = this.enabledState.asReadonly();

  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private sizzle: AudioBuffer | null = null;
  private room: RoomAmbience | null = null;
  private readonly layers: Record<AmbienceKind, Layer> = {
    grill: { wanted: false, playing: null },
    room: { wanted: false, playing: null },
  };
  // The latest cue asked for while the context was not yet running
  private pendingCue: { cue: SoundCue; at: number } | null = null;
  private disarmGesture: (() => void) | null = null;

  constructor() {
    // Restore after first render so prerendered HTML and hydration agree
    afterNextRender(() => {
      if (readSaved() !== true) return;
      this.enabledState.set(true);
      this.armGesture();
    });

    inject(DestroyRef).onDestroy(() => {
      this.disarmGesture?.();
      this.stopAll(true);
      this.ctx?.close().catch(() => undefined);
      this.ctx = null;
      this.room = null;
    });
  }

  toggle(): void {
    const next = !this.enabledState();
    this.enabledState.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
    } catch {
      // Storage blocked (private mode etc.); the choice just won't persist
    }

    if (next) {
      // This click should unlock the audio; the listeners stay as a retry until it has
      this.armGesture();
      this.unlock();
    } else {
      this.disarmGesture?.();
      this.pendingCue = null;
      this.stopAll();
    }
  }

  play(cue: SoundCue): void {
    // Silent until enabled and a gesture has produced a context
    const ctx = this.enabledState() ? this.ctx : null;
    if (!ctx) return;
    // A stopped clock would hold every cue and release them together, so keep only the latest
    if (ctx.state !== 'running') {
      this.pendingCue = { cue, at: Date.now() };
      this.resume(ctx);
      return;
    }
    this.sounding(ctx, cue);
  }

  private sounding(ctx: AudioContext, cue: SoundCue): void {
    try {
      const t = ctx.currentTime;
      switch (cue) {
        case 'pop':
          this.pop(ctx, t);
          break;
        case 'bonk':
          this.bonk(ctx, t);
          break;
        case 'ding':
          this.ding(ctx, t);
          break;
        case 'whoosh':
          this.whoosh(ctx, t);
          break;
        case 'clink':
          this.clink(ctx, t);
          break;
        case 'clack':
          this.clack(ctx, t);
          break;
        case 'bubble':
          this.bubble(ctx, t);
          break;
        case 'glug':
          this.glug(ctx, t);
          break;
        case 'plate':
          this.plate(ctx, t);
          break;
        case 'paper':
          this.paper(ctx, t);
          break;
      }
    } catch {
      // A failed cue should never break the page
    }
  }

  // Asks for one background or lets it go; the other kind is never touched
  ambience(on: boolean, kind: AmbienceKind = 'grill'): void {
    this.layers[kind].wanted = on;
    if (!on) this.stopAmbience(kind);
    else if (this.enabledState() && this.ctx) {
      if (this.ctx.state === 'running') this.startAmbience(kind);
      // Starts with the other wanted kinds once the context is running again
      else this.resume(this.ctx);
    }
  }

  // Waits for a gesture to unlock the audio. Capture phase, so the context exists before the
  // page's own handlers for the same event call play()
  private armGesture(): void {
    if (!this.isBrowser || this.disarmGesture) return;
    const onGesture = () => {
      if (this.enabledState()) this.unlock();
    };
    for (const type of GESTURES) window.addEventListener(type, onGesture, true);
    this.disarmGesture = () => {
      for (const type of GESTURES) window.removeEventListener(type, onGesture, true);
      this.disarmGesture = null;
    };
  }

  // Creates the context if needed and gets it running; must be called from within a user gesture
  private unlock(): void {
    if (!this.isBrowser) return;
    if (!this.ctx) {
      const w = window as unknown as AudioWindow;
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'running') this.onRunning();
    else this.resume(this.ctx);
  }

  // Asks a stopped context to run; without a gesture the browser may leave it stopped
  private resume(ctx: AudioContext): void {
    ctx
      .resume()
      .then(() => this.onRunning())
      .catch(() => undefined);
  }

  // The context can make sound: stop listening for gestures and play what is waiting
  private onRunning(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.disarmGesture?.();
    const pending = this.pendingCue;
    this.pendingCue = null;
    if (!this.enabledState()) return;
    this.startWanted();
    if (pending && Date.now() - pending.at <= CUE_PATIENCE) this.sounding(ctx, pending.cue);
  }

  // Quick upward sine blip
  private pop(ctx: AudioContext, t: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.08);
    const gain = envelope(ctx, t, 0.14, 0.008, 0.12);
    osc.connect(gain);
    playFor(osc, t, 0.14, gain);
  }

  // Wooden tok: falling triangle plus a tiny filtered noise click
  private bonk(ctx: AudioContext, t: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(500, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.15);
    const gain = envelope(ctx, t, 0.16, 0.004, 0.18);
    osc.connect(gain);
    playFor(osc, t, 0.2, gain);

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2000, t);
    const clickGain = envelope(ctx, t, 0.05, 0.002, 0.03);
    click.connect(hp);
    hp.connect(clickGain);
    playFor(click, t, 0.04, hp, clickGain);
  }

  // Soft bell from two sine partials with a long exponential tail
  private ding(ctx: AudioContext, t: number): void {
    for (const [freq, level] of [
      [880, 0.12],
      [1320, 0.05],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = envelope(ctx, t, level, 0.006, 0.6);
      osc.connect(gain);
      playFor(osc, t, 0.65, gain);
    }
  }

  // Airy swish: bandpassed noise whose centre sweeps up and back down
  private whoosh(ctx: AudioContext, t: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.2, t);
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.2);
    bp.frequency.exponentialRampToValueAtTime(900, t + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.15);
    gain.gain.linearRampToValueAtTime(0, t + 0.35);
    gain.connect(ctx.destination);
    src.connect(bp);
    bp.connect(gain);
    playFor(src, t, 0.36, bp, gain);
  }

  // Two glasses touching: inharmonic high sines with a short ringing tail
  private clink(ctx: AudioContext, t: number): void {
    for (const [freq, level, decay] of [
      [2100, 0.07, 0.4],
      [3420, 0.042, 0.26],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = envelope(ctx, t, level, 0.002, decay);
      osc.connect(gain);
      playFor(osc, t, decay + 0.02, gain);
    }
  }

  // Metal chopsticks: two bright noise clicks in quick succession
  private clack(ctx: AudioContext, t: number): void {
    for (const at of [t, t + 0.06]) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(5, at);
      bp.frequency.setValueAtTime(3200, at);
      const gain = envelope(ctx, at, 0.22, 0.002, 0.035);
      src.connect(bp);
      bp.connect(gain);
      playFor(src, at, 0.045, bp, gain);
    }
  }

  // Simmering pot: three rising blips, pitched a little differently every time
  private bubble(ctx: AudioContext, t: number): void {
    const base = 360 + Math.random() * 180;
    for (let i = 0; i < 3; i++) {
      const at = t + i * 0.07;
      const freq = base * (1 + i * 0.3 + Math.random() * 0.1);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, at);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.6, at + 0.05);
      const gain = envelope(ctx, at, 0.09, 0.006, 0.07);
      osc.connect(gain);
      playFor(osc, at, 0.08, gain);
    }
  }

  // Pouring bottle: a falling, muffled sine with a wobbling pitch
  private glug(ctx: AudioContext, t: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.36);
    // A slow second oscillator bends the pitch up and down
    const wobble = ctx.createOscillator();
    wobble.type = 'sine';
    wobble.frequency.setValueAtTime(13, t);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(45, t);
    wobble.connect(depth);
    depth.connect(osc.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(600, t);
    const gain = envelope(ctx, t, 0.16, 0.02, 0.38);
    osc.connect(lp);
    lp.connect(gain);
    playFor(wobble, t, 0.4, depth);
    playFor(osc, t, 0.4, lp, gain);
  }

  // Ceramic tok: two partials that die almost at once
  private plate(ctx: AudioContext, t: number): void {
    for (const [freq, level, decay] of [
      [1150, 0.12, 0.09],
      [2750, 0.05, 0.05],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = envelope(ctx, t, level, 0.002, decay);
      osc.connect(gain);
      playFor(osc, t, decay + 0.01, gain);
    }
  }

  // Turned page: a brief flick of high noise
  private paper(ctx: AudioContext, t: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, t);
    hp.frequency.exponentialRampToValueAtTime(5500, t + 0.08);
    const gain = envelope(ctx, t, 0.08, 0.015, 0.09);
    src.connect(hp);
    hp.connect(gain);
    playFor(src, t, 0.1, hp, gain);
  }

  private startWanted(): void {
    for (const kind of AMBIENCE_KINDS) {
      if (this.layers[kind].wanted) this.startAmbience(kind);
    }
  }

  private stopAll(immediate = false): void {
    for (const kind of AMBIENCE_KINDS) this.stopAmbience(kind, immediate);
  }

  private startAmbience(kind: AmbienceKind): void {
    const ctx = this.ctx;
    const layer = this.layers[kind];
    if (!ctx || layer.playing) return;
    try {
      layer.playing =
        kind === 'grill' ? this.grillAmbience(ctx) : (this.room ??= new RoomAmbience(ctx)).start();
    } catch {
      layer.playing = null;
    }
  }

  // Looping hiss of a hot grill
  private grillAmbience(ctx: AudioContext): Ambience {
    const t = ctx.currentTime;
    const output = ctx.createGain();
    output.gain.setValueAtTime(0, t);
    output.gain.linearRampToValueAtTime(AMBIENCE_GAIN, t + AMBIENCE_FADE);
    output.connect(ctx.destination);
    const source = ctx.createBufferSource();
    source.buffer = this.sizzleBuffer(ctx);
    source.loop = true;
    // Keep only the hiss band of a grill
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(4500, t);
    filter.Q.setValueAtTime(0.7, t);
    source.connect(filter);
    filter.connect(output);
    source.start(t);

    const disconnect = () => {
      for (const node of [source, filter, output]) node.disconnect();
    };
    return {
      // Fade first, then stop the loop and take the graph apart
      stop: (fade) => {
        try {
          const now = ctx.currentTime;
          output.gain.cancelScheduledValues(now);
          output.gain.setValueAtTime(output.gain.value, now);
          output.gain.linearRampToValueAtTime(0, now + fade);
          source.onended = disconnect;
          source.stop(now + fade + 0.02);
        } catch {
          disconnect();
        }
      },
    };
  }

  // Ends one kind with a short fade; immediate on teardown
  private stopAmbience(kind: AmbienceKind, immediate = false): void {
    const layer = this.layers[kind];
    const playing = layer.playing;
    layer.playing = null;
    playing?.stop(immediate ? 0 : AMBIENCE_FADE);
  }

  // One second of white noise, shared by the noise-based cues
  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  // Three seconds of soft hiss with random fat-crackle spikes baked in
  private sizzleBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.sizzle) {
      const length = Math.floor(ctx.sampleRate * 3);
      this.sizzle = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.sizzle.getChannelData(0);
      let crackle = 0;
      for (let i = 0; i < data.length; i++) {
        // Roughly forty pops a second, each a fast-decaying burst
        if (Math.random() < 40 / ctx.sampleRate) crackle = 0.6 + Math.random() * 0.4;
        crackle *= 0.995;
        const n = Math.random() * 2 - 1;
        data[i] = n * (0.35 + crackle);
      }
    }
    return this.sizzle;
  }
}

// Gain node with a fast linear attack and an exponential decay, wired to the speakers
function envelope(
  ctx: AudioContext,
  t: number,
  peak: number,
  attack: number,
  decay: number,
): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(SILENT, t + decay);
  gain.connect(ctx.destination);
  return gain;
}

// Starts a one-shot source and disconnects it and its chain once it has finished
function playFor(
  node: AudioScheduledSourceNode,
  t: number,
  duration: number,
  ...chain: AudioNode[]
): void {
  node.onended = () => {
    node.disconnect();
    for (const n of chain) n.disconnect();
  };
  node.start(t);
  node.stop(t + duration);
}

function readSaved(): boolean | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === null ? null : value === 'on';
  } catch {
    return null;
  }
}
