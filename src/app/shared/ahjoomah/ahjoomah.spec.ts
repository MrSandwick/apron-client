import { TestBed } from '@angular/core/testing';
import { Ahjoomah } from './ahjoomah';

describe('Ahjoomah', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Ahjoomah] }).compileComponents();
  });

  // Renders as a labelled image and exposes the hooks motion code relies on
  it('renders a labelled mascot with animatable parts', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    await fixture.whenStable();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="ahjoomah"]');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toContain('Ahjoomah');
    for (const part of ['head', 'eyes', 'arms', 'hands', 'plate', 'body', 'skirt', 'hairpin']) {
      expect(svg?.querySelector(`[data-part="${part}"]`)).not.toBeNull();
    }
  });

  // Default mood matches the logo: closed eyes with no extra face or effects
  it('switches between the calm and wow faces', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    const el = fixture.nativeElement as HTMLElement;
    const has = (id: string) => el.querySelector(`[data-testid="${id}"]`) !== null;
    await fixture.whenStable();
    expect(has('eyes-calm')).toBe(true);
    expect(['eyes-wow', 'face-wow', 'fx-wow'].some(has)).toBe(false);

    // Wow swaps in the open eyes and adds the face details and surprise effects
    fixture.componentRef.setInput('mood', 'wow');
    await fixture.whenStable();
    expect(['eyes-wow', 'face-wow', 'fx-wow'].every(has)).toBe(true);
    expect(has('eyes-calm')).toBe(false);
    expect(el.querySelectorAll('[data-part="eye-star"]').length).toBe(2);

    fixture.componentRef.setInput('mood', 'calm');
    await fixture.whenStable();
    expect(has('eyes-calm')).toBe(true);
    expect(['eyes-wow', 'face-wow', 'fx-wow'].some(has)).toBe(false);
  });

  // The entrance only runs when motion is allowed, scaling each shape about its own centre
  it('animates the wow face only when motion is safe', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    fixture.componentRef.setInput('mood', 'wow');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const animated = Array.from(el.querySelectorAll('[class*="animate-wow-"]'));
    expect(animated.length).toBeGreaterThan(0);
    for (const shape of animated) {
      const classes = shape.getAttribute('class') ?? '';
      expect(classes).toMatch(/motion-safe:animate-wow-/);
      expect(classes).toContain('[transform-box:fill-box]');
    }
  });

  // On the way out the wow face stays up with closing animations on its effects and eyes
  it('plays the closing animations while leaving the wow face', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    fixture.componentRef.setInput('mood', 'wow-out');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const classes = (selector: string) => el.querySelector(selector)?.getAttribute('class');
    expect(classes('[data-testid="fx-wow"]')).toContain('motion-safe:animate-wow-fade');
    expect(classes('[data-testid="face-wow"]')).toContain('motion-safe:animate-wow-face-out');
    expect(classes('[data-part="wow-eyeball"]')).toContain('motion-safe:animate-wow-shut');
    expect(classes('[data-part="wow-lid"]')).toContain('motion-safe:animate-wow-lid');
    expect(el.querySelector('[data-testid="eyes-calm"]')).toBeNull();
  });

  // Effects sit outside the head so they never shift its tilt origin, and nothing needs an id
  it('keeps the effects off the head and uses no ids', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    fixture.componentRef.setInput('mood', 'wow');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-part="head"] [data-testid="fx-wow"]')).toBeNull();
    expect(el.querySelector('svg [id]')).toBeNull();
    const shapes = el.querySelectorAll('[data-testid$="-wow"] *');
    expect(Array.from(shapes).every((s) => s.namespaceURI === 'http://www.w3.org/2000/svg')).toBe(
      true,
    );
  });

  // The idle open eyes exist only where asked for, start hidden and give way to wow
  it('renders hidden open eyes only when they can open', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    const el = fixture.nativeElement as HTMLElement;
    const openEyes = () => el.querySelector('[data-testid="eyes-open"]');
    await fixture.whenStable();
    expect(openEyes()).toBeNull();

    fixture.componentRef.setInput('eyesCanOpen', true);
    await fixture.whenStable();
    expect(openEyes()?.getAttribute('class')).toContain('invisible');
    for (const part of ['eyeball', 'iris', 'lid']) {
      expect(openEyes()?.querySelectorAll(`[data-part="${part}"]`).length).toBe(2);
    }
    // Stars stay exclusive to the wow face
    expect(el.querySelector('[data-part="eye-star"]')).toBeNull();
    // The blush pair comes along with the open eyes
    expect(openEyes()?.querySelectorAll('[data-part="open-face"] ellipse').length).toBe(2);

    fixture.componentRef.setInput('mood', 'wow');
    await fixture.whenStable();
    expect(openEyes()).toBeNull();
  });

  // Both hands sit under the bowl, inside the group that lifts them together
  it('cups the bowl from underneath with both hands', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const plate = el.querySelector('[data-part="plate"]') as Element;
    for (const id of ['hand-left', 'hand-right']) {
      const hand = el.querySelector(`[data-testid="${id}"]`) as Element;
      expect(hand.compareDocumentPosition(plate) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(plate.closest('[data-part="hands"]')?.contains(hand)).toBe(true);
    }
  });

  // The figure sits on an svg <g>, so its shapes must be created in the SVG namespace to draw
  it('draws the figure with SVG elements', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const shapes = el.querySelectorAll('[data-part="body"], [data-part="body"] *');
    expect(shapes.length).toBeGreaterThan(1);
    expect(Array.from(shapes).every((s) => s.namespaceURI === 'http://www.w3.org/2000/svg')).toBe(
      true,
    );
  });

  // Decorative copies stay out of the accessibility tree
  it('hides itself from assistive tech when decorative', async () => {
    const fixture = TestBed.createComponent(Ahjoomah);
    fixture.componentRef.setInput('decorative', true);
    await fixture.whenStable();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="ahjoomah"]');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.hasAttribute('role')).toBe(false);
    expect(svg?.hasAttribute('aria-label')).toBe(false);
  });
});
