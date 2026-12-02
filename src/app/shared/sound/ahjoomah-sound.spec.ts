import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AhjoomahSound, AmbienceKind, SoundCue } from './ahjoomah-sound';
import { ROOM_LEVEL, ROOM_URL } from './room-ambience';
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

type NodeKind = 'oscillator' | 'gain' | 'filter' | 'source';

class FakeNode {
  type = '';
  loop = false;
  buffer: unknown = null;
  started = false;
  stopped = false;
  // Audio clock times given to start() and to the latest stop()
  startTime?: number;
  stopTime?: number;
  onended: (() => void) | null = null;
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  // Everything this node was wired into
  readonly targets: unknown[] = [];
  constructor(readonly kind: NodeKind) {}
  connect(target?: unknown) {
    this.targets.push(target);
    return this;
  }
  disconnect() {}
  start(when = 0) {
    this.started = true;
    this.startTime = when;
  }
  stop(when = 0) {
    this.stopped = true;
    this.stopTime = when;
  }
}

// What decoding the room recording yields
const recording = {};
const created: FakeNode[] = [];
const contexts: FakeAudioContext[] = [];
// The speakers, shared so tests can tell which nodes feed them directly
const destination = {};

class FakeAudioContext {
  // How a new context begins, and whether resume() is able to start it
  static startState = 'running';
  static allowResume = true;
  currentTime = 0;
  sampleRate = 8000;
  state = FakeAudioContext.startState;
  readonly destination = destination;
  constructor() {
    contexts.push(this);
  }
  private make(kind: NodeKind) {
    const node = new FakeNode(kind);
    created.push(node);
    return node;
  }
  createOscillator() {
    return this.make('oscillator');
  }
  createGain() {
    return this.make('gain');
  }
  createBiquadFilter() {
    return this.make('filter');
  }
  createBufferSource() {
    return this.make('source');
  }
  decodeAudioData() {
    return Promise.resolve(recording);
  }
  createBuffer(channels: number, length: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { getChannelData: (channel: number) => data[channel] };
  }
  resume() {
    if (FakeAudioContext.allowResume) this.state = 'running';
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
}

type AudioGlobal = { AudioContext?: unknown };

const allLoops = () => created.filter((n) => n.loop);
const started = (from = 0) => created.slice(from).filter((n) => n.started);
const roomLoops = () => allLoops().filter((n) => n.buffer === recording);
// Stopped within the fade of a stop made at the start of the clock
const silenced = (n: FakeNode) => n.stopTime !== undefined && n.stopTime < 0.5;
// Lets resume() and the recording's load run their callbacks
async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

// Stands in for the network; answers with an empty file unless a test says otherwise
const response = (ok: boolean) =>
  ({
    ok,
    status: ok ? 200 : 404,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  }) as Response;
let fetched: ReturnType<typeof vi.fn>;

beforeEach(() => {
  created.length = 0;
  contexts.length = 0;
  FakeAudioContext.startState = 'running';
  FakeAudioContext.allowResume = true;
  fetched = vi.fn(() => Promise.resolve(response(true)));
  vi.stubGlobal('fetch', fetched);
});

afterEach(() => vi.unstubAllGlobals());

describe('AhjoomahSound', () => {
  let sound: AhjoomahSound;

  beforeEach(() => {
    localStorage.clear();
    (globalThis as AudioGlobal).AudioContext = FakeAudioContext;
    sound = TestBed.inject(AhjoomahSound);
  });

  afterEach(() => {
    vi.useRealTimers();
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

  // Asks for a kind and returns the sources that request started
  async function startSources(kind: AmbienceKind): Promise<FakeNode[]> {
    const from = created.length;
    sound.ambience(true, kind);
    await settle();
    return started(from);
  }

  // The reservations room and the hero grill never stop each other
  it.each([
    ['grill', 'room'],
    ['room', 'grill'],
  ] as const)('stopping the %s leaves the %s playing', async (leaving, staying) => {
    sound.toggle();
    const kept = await startSources(staying);
    const dropped = await startSources(leaving);
    expect(kept.length).toBeGreaterThan(0);
    expect(dropped.length).toBeGreaterThan(0);

    sound.ambience(false, leaving);
    expect(dropped.every(silenced)).toBe(true);
    expect(kept.some(silenced)).toBe(false);

    sound.ambience(false, staying);
    expect(kept.every(silenced)).toBe(true);
  });

  // A page asking for the room before the hero lets go of the grill still gets the room
  it('remembers each wanted kind on its own', async () => {
    sound.ambience(true, 'room');
    sound.ambience(false);
    sound.toggle();
    await settle();
    // Only the recording, with no grill beside it
    expect(roomLoops().length).toBe(1);
    expect(allLoops().length).toBe(1);
  });

  // The switch covers both kinds, in both directions
  it('toggle starts every wanted kind and stops them all', async () => {
    sound.ambience(true);
    sound.ambience(true, 'room');
    sound.toggle();
    await settle();
    const first = started();
    expect(allLoops().length).toBe(2);

    sound.toggle();
    expect(first.every(silenced)).toBe(true);

    sound.toggle();
    await settle();
    expect(allLoops().length).toBe(4);
  });

  // Destroying the app ends the sounds
  it('tears everything down on destroy', async () => {
    sound.toggle();
    sound.ambience(true);
    sound.ambience(true, 'room');
    await settle();

    TestBed.resetTestingModule();
    expect(started().every(silenced)).toBe(true);
  });

  describe('room ambience', () => {
    async function startRoom() {
      sound.toggle();
      sound.ambience(true, 'room');
      await settle();
    }

    // The file is only downloaded by a visitor who turns sound on, and only once
    it('fetches the recording once, and only while sound is on', async () => {
      sound.ambience(true, 'room');
      await settle();
      expect(fetched).not.toHaveBeenCalled();

      sound.toggle();
      await settle();
      sound.toggle();
      sound.toggle();
      await settle();
      expect(fetched).toHaveBeenCalledTimes(1);
      expect(fetched).toHaveBeenCalledWith(ROOM_URL);
    });

    // It loops quietly through one gain node
    it('loops the recording at a low level', async () => {
      await startRoom();
      const [loop] = roomLoops();
      expect(loop.started).toBe(true);
      const direct = created.filter((n) => n.targets.includes(destination));
      expect(direct.length).toBe(1);
      expect(direct[0].gain.value).toBe(ROOM_LEVEL);

      sound.ambience(false, 'room');
      expect(direct[0].gain.value).toBe(0);
      expect(silenced(loop)).toBe(true);
    });

    // Leaving before the file arrives must not start it afterwards
    it('stays silent if stopped while loading', async () => {
      sound.toggle();
      sound.ambience(true, 'room');
      sound.ambience(false, 'room');
      await settle();
      expect(allLoops().length).toBe(0);
    });

    // A failed download is quiet, and the next switch-on tries again
    it('retries after a failed load', async () => {
      fetched.mockImplementationOnce(() => Promise.resolve(response(false)));
      await startRoom();
      expect(allLoops().length).toBe(0);

      sound.toggle();
      sound.toggle();
      await settle();
      expect(fetched).toHaveBeenCalledTimes(2);
      expect(roomLoops().length).toBe(1);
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
    localStorage.setItem('ahjoomah-sound', 'on');
    (globalThis as AudioGlobal).AudioContext = FakeAudioContext;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (globalThis as AudioGlobal).AudioContext;
    localStorage.clear();
  });

  // Builds the service and runs the render that restores the saved choice
  function restored(): AhjoomahSound {
    const sound = TestBed.inject(AhjoomahSound);
    TestBed.tick();
    return sound;
  }

  const gesture = (type: string) => window.dispatchEvent(new Event(type));

  // Saved 'on' stays silent until the first gesture, then starts every wanted kind
  it.each(['pointerup', 'click', 'keydown'])('starts every wanted kind on %s', async (type) => {
    const sound = restored();
    sound.ambience(true);
    sound.ambience(true, 'room');
    expect(created.length).toBe(0);

    gesture(type);
    await settle();
    expect(allLoops().filter((n) => n.started).length).toBe(2);
    expect(roomLoops().length).toBe(1);
  });

  // A touch's pointerdown is not a user activation, so nothing is created on it
  it('ignores pointerdown', () => {
    restored();
    gesture('pointerdown');
    expect(contexts.length).toBe(0);
  });

  // A context the browser keeps suspended is retried on the next gesture, then left alone
  it('keeps listening until the context is running', async () => {
    FakeAudioContext.startState = 'suspended';
    FakeAudioContext.allowResume = false;
    const sound = restored();
    sound.ambience(true);
    gesture('pointerup');
    await settle();
    expect(contexts.length).toBe(1);
    expect(created.length).toBe(0);

    FakeAudioContext.allowResume = true;
    gesture('click');
    await settle();
    expect(contexts.length).toBe(1);
    expect(allLoops().length).toBe(1);

    // Disarmed: a later gesture no longer asks the context to resume
    const resume = vi.spyOn(FakeAudioContext.prototype, 'resume');
    contexts[0].state = 'suspended';
    gesture('keydown');
    expect(resume).not.toHaveBeenCalled();
  });

  // The window listener runs before the page's own handler, so that first key press is heard
  it('has a context ready for a handler of the very first key press', () => {
    const sound = restored();
    const item = document.createElement('div');
    item.addEventListener('keydown', () => sound.play('plate'));
    document.body.appendChild(item);

    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(started().length).toBeGreaterThan(0);
    item.remove();
  });

  // Cues asked for on a stopped clock do not all fire together later
  it('plays only the latest cue once a suspended context wakes', async () => {
    FakeAudioContext.startState = 'suspended';
    FakeAudioContext.allowResume = false;
    const sound = restored();
    gesture('click');
    sound.play('pop');
    sound.play('pop');
    await settle();
    expect(created.length).toBe(0);

    FakeAudioContext.allowResume = true;
    gesture('click');
    await settle();
    expect(created.filter((n) => n.kind === 'oscillator').length).toBe(1);
  });

  // A cue that has waited too long is forgotten
  it('drops a stale cue', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    FakeAudioContext.startState = 'suspended';
    FakeAudioContext.allowResume = false;
    const sound = restored();
    gesture('click');
    sound.play('pop');
    await settle();

    vi.setSystemTime(Date.now() + 5000);
    FakeAudioContext.allowResume = true;
    gesture('click');
    await settle();
    expect(created.length).toBe(0);
  });

  // play() itself wakes a context that was suspended after it had been running
  it('resumes a suspended context from play()', async () => {
    const sound = restored();
    gesture('click');
    contexts[0].state = 'suspended';
    sound.play('pop');
    expect(created.length).toBe(0);

    await settle();
    expect(contexts[0].state).toBe('running');
    expect(started().length).toBe(1);
  });

  // Switching off while still locked removes the gesture listeners
  it('stops listening when switched off before unlocking', async () => {
    FakeAudioContext.startState = 'suspended';
    FakeAudioContext.allowResume = false;
    const sound = restored();
    gesture('pointerup');
    sound.toggle();
    await settle();

    const resume = vi.spyOn(FakeAudioContext.prototype, 'resume');
    gesture('click');
    expect(resume).not.toHaveBeenCalled();
  });

  // Server rendering never builds audio or schedules sounds
  it('stays silent on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const sound = TestBed.inject(AhjoomahSound);
    sound.toggle();
    sound.ambience(true, 'room');
    sound.play('clink');
    expect(created.length).toBe(0);
    expect(contexts.length).toBe(0);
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
