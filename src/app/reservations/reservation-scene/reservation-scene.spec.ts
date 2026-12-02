import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { AhjoomahSound } from '../../shared/sound/ahjoomah-sound';
import { ReservationScene } from './reservation-scene';

// Clickable items in document order, with the cue each one plays
const ITEMS = [
  ['kimchi', 'plate'],
  ['water', 'clink'],
  ['utensils', 'clack'],
  ['card', 'paper'],
  ['bottle', 'glug'],
  ['stew', 'bubble'],
  ['spinach', 'plate'],
  ['glass-front', 'clink'],
  ['glass-back', 'clink'],
] as const;

async function setup() {
  const play = vi.fn();
  await TestBed.configureTestingModule({
    imports: [ReservationScene],
    providers: [{ provide: AhjoomahSound, useValue: { play } }],
  }).compileComponents();
  const fixture = TestBed.createComponent(ReservationScene);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const item = (name: string) => el.querySelector(`[data-item="${name}"]`)!;
  return { fixture, el, item, play };
}

// Items are mostly SVG groups, which have no click() method
function click(target: Element): void {
  target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('ReservationScene', () => {
  // The host lets the pointer through and stays visible to assistive tech, as it holds buttons
  it('ignores the pointer on the host but does not hide it from assistive tech', async () => {
    const { el } = await setup();
    expect(el.hasAttribute('aria-hidden')).toBe(false);
    expect(el.classList.contains('pointer-events-none')).toBe(true);
  });

  // Scenery is hidden from assistive tech, and no button sits inside anything hidden
  it('hides the scenery but none of the table items from assistive tech', async () => {
    const { el } = await setup();
    for (const layer of ['bokeh', 'room', 'pendants']) {
      expect(el.querySelector(`[data-layer="${layer}"]`)?.getAttribute('aria-hidden')).toBe('true');
    }
    const items = Array.from(el.querySelectorAll('[data-item]'));
    expect(items.every((i) => i.closest('[aria-hidden="true"]') === null)).toBe(true);
  });

  // Each table drawing is announced as a named group
  it('labels the two table drawings as groups', async () => {
    const { el } = await setup();
    const groups = Array.from(el.querySelectorAll('svg[role="group"]'));
    expect(groups.length).toBe(2);
    expect(groups.every((g) => (g.getAttribute('aria-label') ?? '').length > 0)).toBe(true);
  });

  // Every item is a named, focusable button that takes the pointer
  it('makes every table item a labelled button', async () => {
    const { el } = await setup();
    const items = Array.from(el.querySelectorAll('[data-item]'));
    expect(items.map((i) => i.getAttribute('data-item'))).toEqual(ITEMS.map(([name]) => name));
    for (const item of items) {
      expect(item.getAttribute('role')).toBe('button');
      expect(item.getAttribute('tabindex')).toBe('0');
      expect(item.getAttribute('aria-label')).toContain('tap to');
      expect(item.classList.contains('pointer-events-auto')).toBe(true);
      expect(item.classList.contains('cursor-pointer')).toBe(true);
    }
    expect(el.querySelector('[data-item="water"]')?.getAttribute('aria-label')).toBe(
      'Water glass, tap to clink',
    );
  });

  // Click animations move an inner body, never the shadow, and focus shows a drawn ring
  it('gives every item a body apart from its shadow and a keyboard focus ring', async () => {
    const { el } = await setup();
    for (const item of Array.from(el.querySelectorAll('[data-item]'))) {
      expect(item.querySelectorAll('[data-item-body]').length).toBe(1);
      expect(item.querySelector('[data-shadow]')).toBeTruthy();
      expect(item.querySelector('[data-item-body] [data-shadow]')).toBeNull();
      const ring = item.querySelector('[data-focus]')!;
      expect(ring.classList.contains('opacity-0')).toBe(true);
      expect(ring.classList.contains('group-focus-visible/item:opacity-100')).toBe(true);
    }
  });

  // Steam, shadows and the vignette never catch a click
  it('keeps decorative pieces out of the way of the pointer', async () => {
    const { el } = await setup();
    const decor = [
      ...Array.from(el.querySelectorAll('[data-item] [data-shadow]')),
      ...Array.from(el.querySelectorAll('[data-steam]')).map((s) => s.parentElement!),
      el.querySelector('[data-spark]')!,
      el.firstElementChild!.lastElementChild!,
    ];
    expect(decor.every((d) => d.classList.contains('pointer-events-none'))).toBe(true);
  });

  // A click plays the item's own sound, once
  it('plays the right cue when an item is clicked', async () => {
    const { item, play } = await setup();
    for (const [name, cue] of ITEMS) {
      play.mockClear();
      click(item(name));
      expect(play.mock.calls).toEqual([[cue]]);
    }
  });

  // Enter works like a click
  it('plays the right cue on Enter', async () => {
    const { item, play } = await setup();
    for (const [name, cue] of ITEMS) {
      play.mockClear();
      press(item(name), 'Enter');
      expect(play.mock.calls).toEqual([[cue]]);
    }
  });

  // Space works too, without scrolling the page
  it('plays the right cue on Space and stops the page scrolling', async () => {
    const { item, play } = await setup();
    for (const [name, cue] of ITEMS) {
      play.mockClear();
      const event = press(item(name), ' ');
      expect(play.mock.calls).toEqual([[cue]]);
      expect(event.defaultPrevented).toBe(true);
    }
  });

  // Reduced motion keeps the sound but moves nothing
  it('starts no tween on a click when motion is not allowed', async () => {
    const { el, item } = await setup();
    ITEMS.forEach(([name]) => click(item(name)));
    const movable = Array.from(el.querySelectorAll('[data-item-body], [data-fx], [data-spark]'));
    expect(movable.length).toBeGreaterThan(ITEMS.length);
    expect(movable.every((m) => gsap.getTweensOf(m).length === 0)).toBe(true);
  });

  // The hand is decoration that only appears while it places the card
  it('keeps both hand layers hidden, silent and click-through by default', async () => {
    const { el } = await setup();
    const hands = Array.from(el.querySelectorAll<HTMLElement>('[data-hand]'));
    expect(hands.map((h) => h.dataset['hand'])).toEqual(['back', 'front']);
    for (const hand of hands) {
      expect(hand.getAttribute('aria-hidden')).toBe('true');
      expect(hand.classList.contains('invisible')).toBe(true);
      expect(hand.classList.contains('pointer-events-none')).toBe(true);
      expect(hand.style.visibility).toBe('');
    }
  });

  // The fingers pass behind the card and the thumb and sleeve in front of it
  it('sandwiches the card between the two hand layers', async () => {
    const { el, item } = await setup();
    const card = item('card');
    expect(card.previousElementSibling).toBe(el.querySelector('[data-hand="back"]'));
    expect(card.nextElementSibling).toBe(el.querySelector('[data-hand="front"]'));
  });

  // Without motion the card is simply on the table
  it('leaves the card showing when motion is not allowed', async () => {
    const { item } = await setup();
    expect((item('card') as HTMLElement).style.visibility).toBe('');
    expect((item('card') as HTMLElement).style.opacity).toBe('');
  });

  // Its only lettering is the RESERVED card, in English and Korean
  it('holds only the RESERVED card lettering', async () => {
    const { el } = await setup();
    // The two lines are separate paragraphs with no space between them, so compare without whitespace
    expect(el.textContent?.replace(/\s+/g, '')).toBe('RESERVED예약석');
  });

  // Four depth layers, far to near, each with one intro child that pops in on entry
  it('stacks bokeh, room, pendants and table as depth layers', async () => {
    const { el } = await setup();
    const layers = Array.from(el.querySelectorAll<HTMLElement>('[data-layer]'));
    expect(layers.map((l) => l.dataset['layer'])).toEqual(['bokeh', 'room', 'pendants', 'table']);
    expect(layers.map((l) => l.dataset['depth'])).toEqual(['0', '0.15', '0.35', '1']);
    expect(el.querySelectorAll('[data-layer] > [data-intro]').length).toBe(4);
  });

  // The table carries the whole setting, staged at several depths: card, water, utensils, kimchi,
  // soju, stew pot, spinach and two glasses
  it('stages the card, water, utensils, side dishes, stew pot, soju and glasses on the table', async () => {
    const { el } = await setup();
    const table = el.querySelector('[data-layer="table"]')!;
    expect(table.querySelectorAll('[data-prop]').length).toBe(9);
    // The card lettering is HTML on the CSS 3D tent, not an SVG text node
    expect(table.querySelector('p')?.textContent?.trim()).toBe('RESERVED');
    expect(table.querySelectorAll('[data-steam]').length).toBe(3);
  });

  // Props are put down back to front, the utensils slide in, and the card waits for the hand
  it('gives every set-down prop a landing order and leaves the card to the hand', async () => {
    const { el } = await setup();
    const props = Array.from(el.querySelectorAll<SVGGElement>('[data-layer="table"] [data-prop]'));
    const carried = props.filter((p) => p.hasAttribute('data-carried'));
    expect(carried.map((p) => p.getAttribute('data-item'))).toEqual(['card']);
    expect(carried[0].hasAttribute('data-order')).toBe(false);
    const set = props.filter((p) => !p.hasAttribute('data-carried'));
    const orderOf = (name: string) =>
      Number(el.querySelector(`[data-item="${name}"]`)?.getAttribute('data-order'));
    expect(set.length).toBe(8);
    expect(
      ['bottle', 'water', 'kimchi', 'stew', 'spinach', 'utensils', 'glass-front', 'glass-back'].map(
        orderOf,
      ),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 7]);
    expect(set.filter((p) => p.hasAttribute('data-slide')).length).toBe(1);
  });

  // The tabletop planks all run to one vanishing point, so the table reads as receding
  it('draws converging planks and a front edge on the table', async () => {
    const { el } = await setup();
    const planks = el.querySelectorAll('[data-layer="table"] svg path[d^="M800 -700"]');
    expect(planks.length).toBe(17);
  });

  // A night-coloured skirt under the table keeps the room hidden when the layer shifts with the cursor
  it('skirts the bottom of the table so parallax never exposes the room', async () => {
    const { el } = await setup();
    const skirt = el.querySelector('[data-layer="table"] .top-full');
    expect(skirt?.classList.contains('to-sky-night')).toBe(true);
  });

  // Four brass pendants hang from the ceiling, and bokeh fills the back of the room
  it('hangs four pendants and draws the bokeh', async () => {
    const { el } = await setup();
    expect(el.querySelectorAll('[data-pendant]').length).toBe(4);
    expect(el.querySelectorAll('[data-bokeh]').length).toBeGreaterThan(10);
  });

  // The table slides sideways with the cursor but is marked x-only, so the room never shows under it
  it('keeps the table from moving vertically with the cursor', async () => {
    const { el } = await setup();
    expect(el.querySelector('[data-layer="table"]')?.hasAttribute('data-pointer-x-only')).toBe(
      true,
    );
  });

  // The utensils are solid steel: no semi-transparent fills to see the table through
  it('draws the chopsticks and spoon in solid steel', async () => {
    const { el } = await setup();
    const steel = Array.from(el.querySelectorAll('[data-layer="table"] [class*="sky-dawn"]'));
    expect(steel.length).toBeGreaterThan(0);
    expect(steel.every((n) => !/sky-dawn\//.test(n.getAttribute('class') ?? ''))).toBe(true);
  });

  // The test matchMedia never allows motion, like a reduced-motion visitor, so nothing steams or loops
  it('starts no animation when motion is not allowed', async () => {
    const { el } = await setup();
    expect(gsap.getTweensOf(el.querySelector('[data-steam]')).length).toBe(0);
    expect(gsap.getTweensOf(el.querySelector('[data-sway]')).length).toBe(0);
  });
});

// Stand-in for the observer jsdom lacks; the test says when the setting is on screen
class FakeIntersectionObserver {
  static readonly instances: FakeIntersectionObserver[] = [];
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();
  constructor(private readonly callback: (entries: unknown[]) => void) {
    FakeIntersectionObserver.instances.push(this);
  }
  show(): void {
    this.callback([{ isIntersecting: true, intersectionRatio: 1 }]);
  }
}

// Building the whole animated scene takes several seconds in jsdom, more than the default limit
describe('ReservationScene hand intro', { timeout: 15_000 }, () => {
  const observers = FakeIntersectionObserver.instances;

  // Motion allowed with no mouse, and gsap's clock moved only by the test
  beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('no-preference') && !query.includes('pointer'),
          media: query,
          onchange: null,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    );
    gsap.ticker.remove(gsap.updateRoot);
  });

  afterEach(() => {
    // Destroy the scene while the stubs are still in place
    TestBed.resetTestingModule();
    gsap.ticker.add(gsap.updateRoot);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const advance = (seconds: number) =>
    gsap.globalTimeline.time(gsap.globalTimeline.time() + seconds);

  // The card stays off the table until the others have landed and the setting is on screen
  it('hides the card until the hand has placed it', async () => {
    const { item, play } = await setup();
    const card = item('card') as HTMLElement;
    expect(card.style.visibility).toBe('hidden');
    expect(observers.length).toBe(1);

    // The wait is over, but the setting is not on screen yet
    advance(5);
    expect(card.style.visibility).toBe('hidden');
    expect(play).not.toHaveBeenCalled();

    observers[0].show();
    advance(5);
    expect(card.style.visibility).toBe('');
    expect(card.style.opacity).toBe('');
    // The paper sounds once, as the card touches down
    expect(play.mock.calls).toEqual([['paper']]);
  });

  // The card cannot be clicked while the hand still has it
  it('ignores card clicks until it is placed', async () => {
    const { item, play } = await setup();
    click(item('card'));
    expect(play).not.toHaveBeenCalled();

    advance(5);
    observers[0].show();
    advance(5);
    play.mockClear();
    click(item('card'));
    expect(play.mock.calls).toEqual([['paper']]);
  });

  // Leaving before the card arrives drops the observer
  it('disconnects its observer on destroy', async () => {
    const { fixture } = await setup();
    expect(observers[0].observe).toHaveBeenCalled();
    expect(observers[0].disconnect).not.toHaveBeenCalled();

    fixture.destroy();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });
});
