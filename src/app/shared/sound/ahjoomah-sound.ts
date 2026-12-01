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
// Dining room levels: murmur and plucks should be noticed, the rest stays underneath
const MURMUR_GAIN = 0.28;
const SIMMER_GAIN = 0.03;
const ROOM_CLINK_LEVEL = 0.025;
const PLUCK_LEVEL = 0.06;
// Shortest and longest wait between scheduled room sounds, in milliseconds
const CLINK_GAP = [3000, 7000] as const;
const PHRASE_GAP = [1500, 3000] as const;
// Seconds between the notes of one phrase
const NOTE_SPACING = 0.4;
// C D E G A from middle C upwards, for the plucked melody
const PENTATONIC = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26];
// Floor for exponential ramps, which cannot reach zero
const SILENT = 0.0001;

// Constructor lookup that also covers older Safari's prefixed AudioContext
type AudioContextCtor = new () => AudioContext;
interface AudioWindow {
  AudioContext?: AudioContextCtor;
  webkitAudioContext?: AudioContextCtor;
}

// A sounding ambience: everything feeds the output gain, so fading it silences the whole layer
interface Ambience {
  output: GainNode;
  loops: AudioBufferSourceNode[];
  // Filters and level controls between the loops and the output
  chain: AudioNode[];
  // Each one ends a repeating schedule of one-shot sounds
  cancels: (() => void)[];
}

// One kind of ambience: what the host last asked for, and its nodes while it sounds
interface Layer {
  wanted: boolean;
  playing: Ambience | null;
}

// Optional sound layer, off until the visitor opts in. Every sound is synthesized with
// Web Audio, and the AudioContext is only ever created inside a user gesture.
@Injectable({ providedIn: 'root' })
export class AhjoomahSound {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly enabledState = signal(false);
  readonly enabled: Signal<boolean> = this.enabledState.asReadonly();

  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private sizzle: AudioBuffer | null = null;
  private murmur: AudioBuffer | null = null;
  private simmer: AudioBuffer | null = null;
  private readonly layers: Record<AmbienceKind, Layer> = {
    grill: { wanted: false, playing: null },
    room: { wanted: false, playing: null },
  };
  // Where the melody currently sits on the pentatonic scale
  private melodyStep = 2;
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

    // This click is the gesture, so the pending first-gesture listener is no longer needed
    this.disarmGesture?.();
    if (next) {
      if (this.ensureContext()) this.startWanted();
    } else {
      this.stopAll();
    }
  }

  play(cue: SoundCue): void {
    // Silent until enabled and a gesture has produced a context
    const ctx = this.enabledState() ? this.ctx : null;
    if (!ctx) return;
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
          this.clink(ctx, t, ctx.destination, 0.07);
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
    else if (this.enabledState() && this.ctx) this.startAmbience(kind);
  }

  // Saved 'on': wait for the visitor's first pointer or key press before making sound
  private armGesture(): void {
    if (!this.isBrowser || this.disarmGesture) return;
    const onGesture = () => {
      this.disarmGesture?.();
      if (this.enabledState() && this.ensureContext()) this.startWanted();
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    this.disarmGesture = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      this.disarmGesture = null;
    };
  }

  // Creates or resumes the context; must be called from within a user gesture
  private ensureContext(): AudioContext | null {
    if (!this.isBrowser) return null;
    if (!this.ctx) {
      const w = window as unknown as AudioWindow;
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
    return this.ctx;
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
  private clink(ctx: AudioContext, t: number, out: AudioNode, level: number, pitch = 1): void {
    for (const [freq, share, decay] of [
      [2100, 1, 0.4],
      [3420, 0.6, 0.26],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * pitch, t);
      const gain = envelope(ctx, t, level * share, 0.002, decay, out);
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

  // A few notes that wander to nearby steps of the scale, like a distant gayageum
  private phrase(ctx: AudioContext, out: AudioNode): void {
    const notes = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const move = (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.7 ? 1 : 2);
      const next = this.melodyStep + move;
      // Bounce off the ends of the scale
      this.melodyStep = next < 0 || next >= PENTATONIC.length ? this.melodyStep - move : next;
      this.pluck(ctx, ctx.currentTime + i * NOTE_SPACING, PENTATONIC[this.melodyStep], out);
    }
  }

  // Soft plucked string: a triangle note that settles onto its pitch and rings away
  private pluck(ctx: AudioContext, t: number, freq: number, out: AudioNode): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.015, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.12);
    const gain = envelope(ctx, t, PLUCK_LEVEL, 0.01, 1.2, out);
    osc.connect(gain);
    playFor(osc, t, 1.25, gain);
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
      layer.playing = kind === 'grill' ? this.grillAmbience(ctx) : this.roomAmbience(ctx);
    } catch {
      layer.playing = null;
    }
  }

  // Looping hiss of a hot grill
  private grillAmbience(ctx: AudioContext): Ambience {
    const t = ctx.currentTime;
    const output = fadeIn(ctx, t, AMBIENCE_GAIN);
    const source = looped(ctx, this.sizzleBuffer(ctx));
    // Keep only the hiss band of a grill
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(4500, t);
    filter.Q.setValueAtTime(0.7, t);
    source.connect(filter);
    filter.connect(output);
    source.start(t);
    return { output, loops: [source], chain: [filter], cancels: [] };
  }

  // Warm dining room: murmur and a simmering pot, with now and then a glass and a melody
  private roomAmbience(ctx: AudioContext): Ambience {
    const t = ctx.currentTime;
    const output = fadeIn(ctx, t, 1);

    // Murmur held to the band of distant voices
    const murmur = looped(ctx, this.murmurBuffer(ctx));
    const floor = ctx.createBiquadFilter();
    floor.type = 'highpass';
    floor.frequency.setValueAtTime(250, t);
    const ceiling = ctx.createBiquadFilter();
    ceiling.type = 'lowpass';
    ceiling.frequency.setValueAtTime(900, t);
    const murmurLevel = ctx.createGain();
    murmurLevel.gain.setValueAtTime(MURMUR_GAIN, t);
    murmur.connect(floor);
    floor.connect(ceiling);
    ceiling.connect(murmurLevel);
    murmurLevel.connect(output);

    // Quiet bubbling from a pot on the table
    const simmer = looped(ctx, this.simmerBuffer(ctx));
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(550, t);
    band.Q.setValueAtTime(0.8, t);
    const simmerLevel = ctx.createGain();
    simmerLevel.gain.setValueAtTime(SIMMER_GAIN, t);
    simmer.connect(band);
    band.connect(simmerLevel);
    simmerLevel.connect(output);

    murmur.start(t);
    simmer.start(t);

    // A suspended context would stack notes up and release them all at once, so skip those
    const whenAudible = (sound: () => void) => () => {
      if (ctx.state !== 'suspended') sound();
    };
    return {
      output,
      loops: [murmur, simmer],
      chain: [floor, ceiling, murmurLevel, band, simmerLevel],
      cancels: [
        repeatAtRandom(
          CLINK_GAP,
          whenAudible(() => {
            const pitch = 0.92 + Math.random() * 0.16;
            this.clink(ctx, ctx.currentTime, output, ROOM_CLINK_LEVEL, pitch);
          }),
        ),
        repeatAtRandom(
          PHRASE_GAP,
          whenAudible(() => this.phrase(ctx, output)),
        ),
      ],
    };
  }

  // Ends one kind: no new notes, then a fade before its loops stop; immediate on teardown
  private stopAmbience(kind: AmbienceKind, immediate = false): void {
    const layer = this.layers[kind];
    const playing = layer.playing;
    const ctx = this.ctx;
    layer.playing = null;
    if (!playing) return;
    for (const cancel of playing.cancels) cancel();
    if (!ctx) return;
    const disconnect = () => {
      for (const node of [...playing.loops, ...playing.chain, playing.output]) node.disconnect();
    };
    try {
      const t = ctx.currentTime;
      const fade = immediate ? 0 : AMBIENCE_FADE;
      const level = playing.output.gain;
      level.cancelScheduledValues(t);
      level.setValueAtTime(level.value, t);
      level.linearRampToValueAtTime(0, t + fade);
      // The loops end together, so one of them can take the whole graph apart
      playing.loops[0].onended = disconnect;
      for (const loop of playing.loops) loop.stop(t + fade + 0.02);
    } catch {
      disconnect();
    }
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

  // Six seconds of brown noise with slow swells, shaped so the loop has no seam
  private murmurBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.murmur) {
      const length = Math.floor(ctx.sampleRate * 6);
      this.murmur = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.murmur.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < length; i++) {
        brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = brown * 3.5;
      }
      // Tilt the samples so the end meets the start
      const drift = data[length - 1] - data[0];
      for (let i = 0; i < length; i++) {
        const turn = (2 * Math.PI * i) / length;
        // Whole numbers of cycles keep the swells continuous across the loop
        const swell = 0.75 + 0.17 * Math.sin(2 * turn) + 0.08 * Math.sin(5 * turn + 1.3);
        data[i] = (data[i] - (drift * i) / length) * swell;
      }
    }
    return this.murmur;
  }

  // Four seconds of sparse bubbles, each a short rising sine
  private simmerBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.simmer) {
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * 4);
      this.simmer = ctx.createBuffer(1, length, rate);
      const data = this.simmer.getChannelData(0);
      const size = Math.floor(rate * 0.04);
      // About twelve bubbles a second
      for (let bubble = 0; bubble < 48; bubble++) {
        const start = Math.floor(Math.random() * (length - size));
        const freq = 320 + Math.random() * 300;
        const loudness = 0.3 + Math.random() * 0.5;
        let phase = 0;
        for (let i = 0; i < size; i++) {
          const x = i / size;
          phase += (2 * Math.PI * freq * (1 + 0.6 * x)) / rate;
          data[start + i] += loudness * Math.sin(Math.PI * x) * Math.sin(phase);
        }
      }
    }
    return this.simmer;
  }
}

// Gain node with a fast linear attack and an exponential decay, wired to the given output
function envelope(
  ctx: AudioContext,
  t: number,
  peak: number,
  attack: number,
  decay: number,
  out: AudioNode = ctx.destination,
): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(SILENT, t + decay);
  gain.connect(out);
  return gain;
}

// Output gain of an ambience, rising from silence to its level
function fadeIn(ctx: AudioContext, t: number, level: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + AMBIENCE_FADE);
  gain.connect(ctx.destination);
  return gain;
}

// A source that repeats its buffer until stopped
function looped(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

// Runs an action again and again after random waits; the returned function ends it
function repeatAtRandom(
  [shortest, longest]: readonly [number, number],
  action: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const next = () => {
    timer = setTimeout(
      () => {
        next();
        try {
          action();
        } catch {
          // A failed note should never break the page
        }
      },
      shortest + Math.random() * (longest - shortest),
    );
  };
  next();
  return () => clearTimeout(timer);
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
