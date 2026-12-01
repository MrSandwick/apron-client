import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { Ahjoomah, AhjoomahMood } from './ahjoomah';
import { GAZE_X, GAZE_Y, gazeOffset } from './mascot-eyes';
import { animateMascot, bonk, holdEyes, squish } from './mascot-motion';

// Host with a mascot whose eyes can open, as in the hero
@Component({
  imports: [Ahjoomah],
  template: `<div data-testid="root"><app-ahjoomah eyesCanOpen [mood]="mood()" /></div>`,
})
class EyesHost {
  readonly mood = signal<AhjoomahMood>('calm');
}

describe('mascot eyes', () => {
  let fixture: ComponentFixture<EyesHost>;
  let root: HTMLElement;
  let now: number;
  let cleanup: () => void;
  // Animation frames queued by the code under test, run by hand
  let frames: Map<number, FrameRequestCallback>;

  // Drive GSAP by hand so the schedule can be stepped through deterministically
  const advance = (secs: number) => {
    for (let i = Math.round(secs / 0.05); i > 0; i--) gsap.updateRoot((now += 0.05));
  };
  const flush = () => {
    const queued = [...frames.values()];
    frames.clear();
    queued.forEach((run) => run(0));
  };
  const find = (part: string) => root.querySelector(`[data-part="${part}"]`) as SVGGElement;
  const isOpen = () => find('open-eyes').style.visibility === 'inherit';
  // The x and y of a part's translate
  const offset = (part: string) => {
    const [x, y] = (
      find(part)
        .getAttribute('transform')
        ?.match(/-?[\d.]+/g) ?? []
    ).map(Number);
    return { x, y };
  };
  const pointerCalls = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.filter(([type]) => type === 'pointermove').length;

  const start = () => (cleanup = animateMascot(root, { idle: false, eyes: true }));
  // The test DOM reports no mouse unless a test asks for one
  const useMouse = () =>
    vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((query) => ({ matches: query === '(pointer: fine)' }) as MediaQueryList);
  // Centres her eyes at (150, 120) on screen and counts measurements
  const placeEyes = () =>
    vi
      .spyOn(find('open-eyes'), 'getBoundingClientRect')
      .mockReturnValue({ left: 100, top: 100, width: 100, height: 40 } as DOMRect);
  const point = (clientX: number, clientY = 120) =>
    window.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY }));
  const move = (clientX: number) => {
    point(clientX);
    flush();
  };

  beforeEach(async () => {
    gsap.ticker.remove(gsap.updateRoot);
    await TestBed.configureTestingModule({ imports: [EyesHost] }).compileComponents();
    fixture = TestBed.createComponent(EyesHost);
    await fixture.whenStable();
    root = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="root"]')!;

    frames = new Map();
    let id = 0;
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      frames.set(++id, run);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => frames.delete(handle));
    // Always the shortest gap between openings and blinks
    vi.spyOn(Math, 'random').mockReturnValue(0);
    // Sync GSAP's clock before any timer is created
    now = gsap.ticker.time;
    gsap.updateRoot(now);
    cleanup = () => {};
  });

  afterEach(() => {
    cleanup();
    gsap.ticker.add(gsap.updateRoot);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // Travel grows with distance, then stops at the limit
  it('scales the gaze with distance and clamps it', () => {
    expect(gazeOffset(0, 0)).toEqual({ x: 0, y: 0 });
    expect(gazeOffset(110, 0).x).toBeCloseTo(GAZE_X / 2);
    expect(gazeOffset(5000, 0).x).toBeCloseTo(GAZE_X);
    expect(gazeOffset(0, -5000).y).toBeCloseTo(-GAZE_Y);
  });

  // Wherever the pointer is, the whole iris stays inside the eye white
  it('keeps the irises inside the eye whites at every extreme', () => {
    const white = find('eyeball').firstElementChild as Element;
    const iris = find('iris').querySelector('ellipse') as Element;
    const num = (el: Element, name: string) => Number(el.getAttribute(name));
    expect(num(iris, 'cx')).toBe(num(white, 'cx'));
    expect(num(iris, 'cy')).toBe(num(white, 'cy'));

    const rad = (degrees: number) => (degrees * Math.PI) / 180;
    let farthest = 0;
    for (let angle = 0; angle < 360; angle += 5) {
      for (const dist of [1, 220, 5000]) {
        const { x, y } = gazeOffset(Math.cos(rad(angle)) * dist, Math.sin(rad(angle)) * dist);
        for (let rim = 0; rim < 360; rim += 5) {
          const edgeX = x + num(iris, 'rx') * Math.cos(rad(rim));
          const edgeY = y + num(iris, 'ry') * Math.sin(rad(rim));
          farthest = Math.max(farthest, Math.hypot(edgeX, edgeY));
        }
      }
    }
    expect(farthest).toBeLessThan(num(white, 'r'));
  });

  // Peeks run the same motion without the eyes option, so they never open
  it('stays closed without the eyes option', () => {
    cleanup = animateMascot(root, { idle: false });
    advance(10);
    expect(isOpen()).toBe(false);
  });

  // Closed at first, open after 3 s, shut 3 s later, then open again after the gap
  it('opens and closes on schedule', () => {
    start();
    advance(2.8);
    expect(isOpen()).toBe(false);
    advance(0.4);
    expect(isOpen()).toBe(true);
    expect(find('closed-eyes').style.visibility).toBe('hidden');
    advance(2.4);
    expect(isOpen()).toBe(true);
    advance(1);
    expect(isOpen()).toBe(false);
    expect(find('closed-eyes').style.visibility).toBe('');
    advance(4.4);
    expect(isOpen()).toBe(false);
    advance(0.8);
    expect(isOpen()).toBe(true);
  });

  // The upper lids drop and come back up while she is open
  it('blinks while open', () => {
    start();
    advance(3.6);
    expect(offset('lid').y).toBe(0);
    let lowest = 0;
    for (let i = 0; i < 40; i++) {
      advance(0.05);
      lowest = Math.max(lowest, offset('lid').y);
    }
    expect(lowest).toBeGreaterThan(3);
    expect(offset('lid').y).toBe(0);
    expect(isOpen()).toBe(true);
  });

  // The blush arrives with the eyes, stays through blinks and leaves with them
  it('shows the blush while open', () => {
    const opacity = () => find('open-face').getAttribute('opacity');
    start();
    advance(3.6);
    for (let i = 0; i < 40; i++) {
      advance(0.05);
      expect(opacity()).toBe('1.000');
    }
    advance(1);
    expect(isOpen()).toBe(false);
    expect(opacity()).toBeNull();
  });

  // Touch screens get a look to each side instead of following a pointer
  it('glances left and right without a mouse', () => {
    const add = vi.spyOn(window, 'addEventListener');
    start();
    advance(4);
    expect(offset('iris').x).toBeCloseTo(-GAZE_X);
    advance(1);
    expect(offset('iris').x).toBeCloseTo(GAZE_X);
    expect(pointerCalls(add)).toBe(0);
  });

  // The pointer listener only exists during an opening
  it('listens to the pointer only while open', () => {
    useMouse();
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    start();
    advance(2.8);
    expect(pointerCalls(add)).toBe(0);
    advance(0.4);
    expect(pointerCalls(add)).toBe(1);
    expect(pointerCalls(remove)).toBe(0);
    advance(5.4);
    expect(pointerCalls(remove)).toBe(1);
  });

  // Several events share one measurement, and the irises ease to the clamped target
  it('follows the mouse with one measurement per frame', () => {
    useMouse();
    start();
    advance(3.4);
    const measure = placeEyes();
    [200, 600, 2000].forEach((x) => point(x));
    flush();
    expect(measure).toHaveBeenCalledTimes(1);
    advance(0.6);
    expect(offset('iris').x).toBeCloseTo(GAZE_X, 1);
    expect(offset('iris').y).toBeCloseTo(0, 1);
    move(-2000);
    advance(0.6);
    expect(offset('iris').x).toBeCloseTo(-GAZE_X, 1);
  });

  // Movement extends the opening past the minimum, then stillness ends it before the cap
  it('closes once the mouse rests', () => {
    useMouse();
    start();
    advance(3.4);
    placeEyes();
    for (let i = 0; i < 3; i++) {
      move(i % 2 ? 0 : 300);
      advance(1);
    }
    advance(0.3);
    expect(isOpen()).toBe(true);
    advance(0.8);
    expect(isOpen()).toBe(false);
  });

  // Endless movement still ends at the cap
  it('closes at the cap while the mouse keeps moving', () => {
    useMouse();
    start();
    advance(3.4);
    placeEyes();
    const keepMoving = (secs: number) => {
      for (let i = 0; i < secs; i++) {
        move(i % 2 ? 0 : 300);
        advance(1);
      }
    };
    keepMoving(3);
    expect(isOpen()).toBe(true);
    keepMoving(2);
    expect(isOpen()).toBe(false);
  });

  // Each opening comes with a head tilt
  it('tilts her head as her eyes open', () => {
    const tilt = () => Number(gsap.getProperty(find('head'), 'rotation'));
    start();
    advance(2.8);
    expect(tilt()).toBe(0);
    advance(0.8);
    expect(tilt()).toBeLessThan(-4);
  });

  // A hop already playing finishes first, then the tilt follows
  it('waits for another action before tilting her head', () => {
    const tilt = () => Number(gsap.getProperty(find('head'), 'rotation'));
    start();
    advance(2.9);
    bonk(root);
    advance(0.5);
    expect(isOpen()).toBe(true);
    expect(tilt()).toBe(0);
    advance(1.2);
    expect(tilt()).toBeLessThan(-4);
  });

  // Wow shuts the eyes at once and holds the routine until she is calm again
  it('gives way to the wow face and carries on afterwards', () => {
    useMouse();
    const remove = vi.spyOn(window, 'removeEventListener');
    start();
    advance(3.4);
    holdEyes(root, true);
    expect(isOpen()).toBe(false);
    expect(find('closed-eyes').style.visibility).toBe('');
    expect(find('lid').hasAttribute('transform')).toBe(false);
    expect(pointerCalls(remove)).toBe(1);
    advance(20);
    expect(isOpen()).toBe(false);

    holdEyes(root, false);
    advance(4.8);
    expect(isOpen()).toBe(false);
    advance(0.4);
    expect(isOpen()).toBe(true);
  });

  // While another face replaces her eyes the routine waits, then uses the fresh elements
  it('waits while the template shows another face', () => {
    start();
    fixture.componentInstance.mood.set('wow');
    fixture.detectChanges();
    expect(root.querySelector('[data-part="open-eyes"]')).toBeNull();
    advance(5);
    fixture.componentInstance.mood.set('calm');
    fixture.detectChanges();
    expect(isOpen()).toBe(false);
    advance(1.4);
    expect(isOpen()).toBe(true);
  });

  // Hops and squishes move her body and leave the eyes alone
  it('stays open through a bonk and a squish', () => {
    start();
    advance(3.4);
    bonk(root);
    advance(0.3);
    squish(root);
    advance(1);
    expect(isOpen()).toBe(true);
  });

  // Off-screen delays the next opening; a hidden tab freezes one and ignores the pointer
  it('pauses off-screen and in a hidden tab', () => {
    let notify: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {};
    class FakeObserver {
      constructor(cb: typeof notify) {
        notify = cb;
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    useMouse();
    start();
    notify([{ isIntersecting: false }]);
    advance(10);
    expect(isOpen()).toBe(false);
    notify([{ isIntersecting: true }]);
    advance(3.4);
    expect(isOpen()).toBe(true);

    const measure = placeEyes();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    move(2000);
    advance(10);
    expect(measure).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    advance(5.4);
    expect(isOpen()).toBe(false);
  });

  // Cleanup mid-opening drops the listener, the pending frame and every timer
  it('cleans up its listener, frame and timers', () => {
    useMouse();
    const remove = vi.spyOn(window, 'removeEventListener');
    start();
    advance(3.4);
    const measure = placeEyes();
    point(2000);
    cleanup();
    flush();
    expect(measure).not.toHaveBeenCalled();
    expect(pointerCalls(remove)).toBe(1);
    expect(isOpen()).toBe(false);
    expect(find('closed-eyes').style.visibility).toBe('');
    advance(30);
    expect(isOpen()).toBe(false);
  });
});
