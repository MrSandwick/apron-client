import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AhjoomahSound, AmbienceKind, SoundCue } from './ahjoomah-sound';
import { SoundToggle } from './sound-toggle';

// Minimal Web Audio stand-in, since jsdom has none; it records every node it makes
class FakeParam {
  value = 0;
  setValueAtTime(v: number) {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number) {
    this.value = v;
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}

class FakeNode {
  type = '';
  loop = false;
  buffer: unknown = null;
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  // Everything this node was wired into
  readonly targets: unknown[] = [];
  connect(target?: unknown) {
    this.targets.push(target);
    return this;
  }
  disconnect() {}
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

const created: FakeNode[] = [];
// The speakers, shared so tests can tell which nodes feed them directly
const destination = {};

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  readonly destination = destination;
  private make() {
    const node = new FakeNode();
    created.push(node);
    return node;
  }
  createOscillator() {
    return this.make();
  }
  createGain() {
    return this.make();
  }
  createBiquadFilter() {
    return this.make();
  }
  createBufferSource() {
    return this.make();
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

type AudioGlobal = { AudioContext?: unknown };

describe('AhjoomahSound', () => {
  let sound: AhjoomahSound;

  beforeEach(() => {
    created.length = 0;
    localStorage.clear();
    (globalThis as AudioGlobal).AudioContext = FakeAudioContext;
    sound = TestBed.inject(AhjoomahSound);
  });

  afterEach(() => {
    delete (globalThis as AudioGlobal).AudioContext;
    localStorage.clear();
  });

  // Opt-in only: a fresh visitor hears nothing
  it('is disabled by default and play() makes no nodes', () => {
    sound.play('pop');
    expect(sound.enabled()).toBe(false);
    expect(created.length).toBe(0);
  });

  // Turning it on saves the choice and lets cues build audio graphs
  it('toggle() enables, persists on, and play() creates nodes', () => {
    sound.toggle();
    expect(sound.enabled()).toBe(true);
    expect(localStorage.getItem('ahjoomah-sound')).toBe('on');

    sound.play('bonk');
    expect(created.length).toBeGreaterThan(0);
  });

  // Ambience waits for opt-in, starts once enabled, and stops on request
  it('only sounds the sizzle while enabled', () => {
    sound.ambience(true);
    expect(created.length).toBe(0);

    sound.toggle();
    const loop = created.find((n) => n.loop);
    expect(loop?.started).toBe(true);

    sound.ambience(false);
    expect(loop?.stopped).toBe(true);
  });

  // Browsers without Web Audio just stay silent
  it('does not throw when AudioContext is missing', () => {
    delete (globalThis as AudioGlobal).AudioContext;
    expect(() => {
      sound.toggle();
      sound.play('ding');
      sound.ambience(true);
      sound.ambience(true, 'room');
      sound.play('whoosh');
      sound.ambience(false);
      sound.ambience(false, 'room');
    }).not.toThrow();
    expect(sound.enabled()).toBe(true);
  });

  // Asks for a kind and returns the loops that request created
  function startLoops(kind: AmbienceKind): FakeNode[] {
    const from = created.length;
    sound.ambience(true, kind);
    return created.slice(from).filter((n) => n.loop);
  }

  const allLoops = () => created.filter((n) => n.loop);

  // The reservations room and the hero grill never stop each other
  it.each([
    ['grill', 'room'],
    ['room', 'grill'],
  ] as const)('stopping the %s leaves the %s playing', (leaving, staying) => {
    sound.toggle();
    const kept = startLoops(staying);
    const dropped = startLoops(leaving);
    expect(kept.length).toBeGreaterThan(0);
    expect(dropped.length).toBeGreaterThan(0);

    sound.ambience(false, leaving);
    expect(dropped.every((n) => n.stopped)).toBe(true);
    expect(kept.some((n) => n.stopped)).toBe(false);

    sound.ambience(false, staying);
    expect(kept.every((n) => n.stopped)).toBe(true);
  });

  // A page asking for the room before the hero lets go of the grill still gets the room
  it('remembers each wanted kind on its own', () => {
    sound.ambience(true, 'room');
    sound.ambience(false);
    sound.toggle();
    // Murmur and simmer, with no grill
    expect(allLoops().length).toBe(2);
  });

  // The switch covers both kinds, in both directions
  it('toggle starts every wanted kind and stops them all', () => {
    sound.ambience(true);
    sound.ambience(true, 'room');
    sound.toggle();
    const first = allLoops();
    expect(first.length).toBe(3);
    expect(first.every((n) => n.started)).toBe(true);

    sound.toggle();
    expect(first.every((n) => n.stopped)).toBe(true);

    sound.toggle();
    expect(allLoops().length).toBe(6);
  });

  // Destroying the app ends loops and schedules
  it('tears everything down on destroy', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    sound.toggle();
    sound.ambience(true);
    sound.ambience(true, 'room');

    TestBed.resetTestingModule();
    expect(allLoops().every((n) => n.stopped)).toBe(true);
    const after = created.length;
    vi.advanceTimersByTime(30_000);
    expect(created.length).toBe(after);
    vi.useRealTimers();
  });

  describe('room schedule', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
    afterEach(() => vi.useRealTimers());

    // Glass clinks and plucked notes keep arriving while the room plays
    it('adds clinks and notes over time', () => {
      sound.toggle();
      sound.ambience(true, 'room');
      const from = created.length;
      vi.advanceTimersByTime(8_000);
      const oscillatorTypes = created.slice(from).map((n) => n.type);
      expect(oscillatorTypes).toContain('sine');
      expect(oscillatorTypes).toContain('triangle');
    });

    // One output gain feeds the speakers, so fading it silences scheduled notes too
    it('routes every room sound through one gain node', () => {
      sound.toggle();
      const from = created.length;
      sound.ambience(true, 'room');
      vi.advanceTimersByTime(15_000);
      const direct = created.slice(from).filter((n) => n.targets.includes(destination));
      expect(direct.length).toBe(1);
    });

    // Stopping the room or switching sound off clears its timers
    it.each(['stop', 'toggle'] as const)('schedules nothing after %s', (way) => {
      sound.toggle();
      sound.ambience(true, 'room');
      vi.advanceTimersByTime(8_000);

      if (way === 'stop') sound.ambience(false, 'room');
      else sound.toggle();

      const after = created.length;
      vi.advanceTimersByTime(30_000);
      expect(created.length).toBe(after);
    });

    // Nothing is scheduled until sound is on
    it('schedules nothing while disabled', () => {
      sound.ambience(true, 'room');
      vi.advanceTimersByTime(30_000);
      expect(created.length).toBe(0);
    });
  });

  const cues: SoundCue[] = [
    'pop',
    'bonk',
    'ding',
    'whoosh',
    'clink',
    'clack',
    'bubble',
    'glug',
    'plate',
    'paper',
  ];

  // Every cue sounds when on, and stays silent once switched off again
  it.each(cues)('plays %s only while enabled', (cue) => {
    sound.play(cue);
    expect(created.length).toBe(0);

    sound.toggle();
    sound.play(cue);
    expect(created.some((n) => n.started)).toBe(true);

    sound.toggle();
    const after = created.length;
    sound.play(cue);
    expect(created.length).toBe(after);
  });
});

describe('AhjoomahSound with a saved choice', () => {
  beforeEach(() => {
    created.length = 0;
    localStorage.setItem('ahjoomah-sound', 'on');
    (globalThis as AudioGlobal).AudioContext = FakeAudioContext;
  });

  afterEach(() => {
    delete (globalThis as AudioGlobal).AudioContext;
    localStorage.clear();
  });

  // Saved 'on' stays silent until the first gesture, then starts every wanted kind
  it('starts every wanted kind on the first gesture', () => {
    const sound = TestBed.inject(AhjoomahSound);
    TestBed.tick();
    sound.ambience(true);
    sound.ambience(true, 'room');
    expect(created.length).toBe(0);

    window.dispatchEvent(new Event('pointerdown'));
    expect(created.filter((n) => n.loop && n.started).length).toBe(3);
  });

  // Server rendering never builds audio or schedules sounds
  it('stays silent on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const sound = TestBed.inject(AhjoomahSound);
    sound.toggle();
    sound.ambience(true, 'room');
    sound.play('clink');
    expect(created.length).toBe(0);
  });
});

describe('SoundToggle', () => {
  beforeEach(() => {
    localStorage.clear();
    (globalThis as AudioGlobal).AudioContext = FakeAudioContext;
  });

  afterEach(() => {
    delete (globalThis as AudioGlobal).AudioContext;
    localStorage.clear();
  });

  // Clicking flips the pressed state and the accessible label together
  it('flips aria-pressed and its label', async () => {
    await TestBed.configureTestingModule({ imports: [SoundToggle] }).compileComponents();
    const fixture = TestBed.createComponent(SoundToggle);
    await fixture.whenStable();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[data-testid="sound-toggle"]',
    );
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Sound off');

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Sound on');
  });

  // Day suits the dawn sky by default; night swaps in colours for a dark page
  it('styles itself for a day or a night page', async () => {
    await TestBed.configureTestingModule({ imports: [SoundToggle] }).compileComponents();
    const fixture = TestBed.createComponent(SoundToggle);
    await fixture.whenStable();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[data-testid="sound-toggle"]',
    );
    expect(button.getAttribute('data-tone')).toBe('day');
    expect(button.classList).toContain('bg-white/55');
    expect(button.classList).toContain('aria-pressed:bg-day-ink');

    fixture.componentRef.setInput('tone', 'night');
    await fixture.whenStable();
    expect(button.getAttribute('data-tone')).toBe('night');
    expect(button.classList).toContain('bg-black/35');
    expect(button.classList).toContain('aria-pressed:bg-brand-amber');
    expect(button.classList).not.toContain('bg-white/55');
  });
});
