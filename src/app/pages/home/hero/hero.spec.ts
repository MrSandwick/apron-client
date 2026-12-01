import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { gsap } from 'gsap';
import { animateMascot } from '../../../shared/ahjoomah/mascot-motion';
import { HomeHero } from './hero';

describe('HomeHero', () => {
  beforeEach(async () => {
    // Router is provided so the CTA routerLinks resolve to hrefs.
    await TestBed.configureTestingModule({
      imports: [HomeHero],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  // The hero keeps only the headline and CTAs: no Korean subtitle, blurb or quick-facts strip
  it('renders a minimal hero: heading only, no subtitle, blurb or facts', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-hero"]')).toBeTruthy();
    expect(el.querySelector('h1')?.textContent).toContain("Ahjoomah's");
    expect(el.textContent).not.toContain('아주마스');
    expect(el.textContent).not.toContain('Authentic Korean flavors');
    expect(el.querySelector('dl')).toBeNull();
  });

  // The decorative parallax scene renders its layers, lanterns and smoke, hidden from assistive tech
  it('renders the parallax scene behind the copy', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const layers = el.querySelectorAll('[data-layer]');
    expect(layers.length).toBeGreaterThanOrEqual(5);
    expect(Array.from(layers).every((l) => l.hasAttribute('data-depth'))).toBe(true);
    expect(el.querySelectorAll('[data-lantern]').length).toBe(4);
    expect(el.querySelector('[data-smoke]')).toBeTruthy();
    // Every decorative layer is hidden; only the stage (holding the mascot button) is exposed
    const decorative = Array.from(layers).filter((l) => !l.querySelector('[data-testid="hero-mascot"]'));
    expect(decorative.every((l) => l.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  // The landscape layers reach past both sides, so cursor parallax never bares a border
  it('overhangs the landscape layers past the side edges', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    for (const depth of ['0.2', '0.35', '0.55']) {
      expect(el.querySelector(`[data-depth="${depth}"]`)?.classList).toContain('-inset-x-8');
    }
  });

  // Sound is opt-in, so the hero offers a toggle that starts off
  it('offers an opt-in sound toggle that starts off', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const toggle = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="sound-toggle"]');
    expect(toggle?.getAttribute('aria-pressed')).toBe('false');
  });

  it('links the CTAs to /reservations and /menu', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    // Both CTAs are anchors; assert their resolved routes.
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/reservations');
    expect(hrefs).toContain('/menu');
  });

  // Ahjoomah replaces the old 3D cube beside the copy
  it('shows Ahjoomah instead of the 3D cube', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-ahjoomah')).toBeTruthy();
    expect(el.querySelector('app-section-canvas')).toBeNull();
  });

  // Hovering Reserve switches her to the wow face, and leaving switches back to calm
  it('shows the wow face while Reserve is hovered', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const reserve = el.querySelector<HTMLAnchorElement>('a[href="/reservations"]');
    expect(el.querySelector('[data-testid="eyes-calm"]')).toBeTruthy();

    reserve?.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="eyes-wow"]')).toBeTruthy();

    reserve?.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="eyes-calm"]')).toBeTruthy();
  });

  // On phones the tap is her main interaction: she's a labelled button and reacts when tapped
  it('reacts with the wow face when Ahjoomah is tapped', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector<HTMLButtonElement>('[data-testid="hero-mascot"]');
    expect(button?.tagName).toBe('BUTTON');
    expect(button?.getAttribute('aria-label')).toContain('Ahjoomah');

    button?.click();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="eyes-wow"]')).toBeTruthy();
  });

  // Reaching Reserve right after a tap keeps the wow face past the tap's timeout
  it('keeps the wow face when Reserve is focused right after a tap', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('[data-testid="hero-mascot"]') as HTMLButtonElement;
    const reserve = el.querySelector('a[href="/reservations"]') as HTMLAnchorElement;

    button.click();
    vi.advanceTimersByTime(500);
    reserve.dispatchEvent(new Event('focus'));
    vi.advanceTimersByTime(1000);
    expect(fixture.componentInstance.mood()).toBe('wow');

    // Leaving Reserve still calms her
    reserve.dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.mood()).toBe('calm');
    vi.useRealTimers();
  });

  // Only the hero mascot carries open eyes, hidden until motion code reveals them
  it('gives its mascot hidden open eyes', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const eyes = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="eyes-open"]');
    expect(eyes?.getAttribute('class')).toContain('invisible');
  });

  // The real hero events hold the idle eye routine for the wow face, then hand it back
  it('holds the idle eyes while the wow face is up', () => {
    gsap.ticker.remove(gsap.updateRoot);
    let now = gsap.ticker.time;
    gsap.updateRoot(now);
    const advance = (secs: number) => {
      for (let i = Math.round(secs / 0.05); i > 0; i--) gsap.updateRoot((now += 0.05));
    };
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const mascot = el.querySelector('app-ahjoomah') as HTMLElement;
    const reserve = el.querySelector('a[href="/reservations"]') as HTMLAnchorElement;
    const isOpen = () =>
      mascot.querySelector<SVGGElement>('[data-part="open-eyes"]')?.style.visibility === 'inherit';
    // Stands in for the motion-allowed build, which the test DOM never runs
    fixture.componentInstance['motionOn'] = true;
    const cleanup = animateMascot(mascot, { idle: false, eyes: true });

    reserve.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    advance(5);
    reserve.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    // The wow face closes first, still on screen, then she is calm
    expect(fixture.componentInstance.mood()).toBe('wow-out');
    expect(el.querySelector('[data-testid="eyes-wow"]')).toBeTruthy();
    advance(0.4);
    fixture.detectChanges();
    expect(fixture.componentInstance.mood()).toBe('calm');
    // A fresh gap starts once calm, so she doesn't open straight away
    advance(4.5);
    expect(isOpen()).toBe(false);
    advance(0.7);
    expect(isOpen()).toBe(true);

    cleanup();
    gsap.ticker.add(gsap.updateRoot);
    vi.restoreAllMocks();
  });

  // The title reads as one phrase, and the mascot stands in the scene's stage, not the heading
  it('keeps the heading text intact and puts the mascot on the scene stage', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const h1 = (fixture.nativeElement as HTMLElement).querySelector('h1');
    expect(h1?.textContent?.replace(/\s+/g, ' ').trim()).toBe("Ahjoomah's Apron");
    expect(h1?.querySelector('button')).toBeNull();
    const stage = (fixture.nativeElement as HTMLElement).querySelector('[data-depth="0.45"]');
    expect(stage?.querySelector('[data-testid="hero-mascot"]')).toBeTruthy();
  });

  // Her frame clips only the bottom edge, so a tap hop or squash never chops the top of her head
  it('keeps the top of Ahjoomah unclipped while she hops', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const frame = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="hero-mascot"] > span');
    expect(frame?.className).toContain('[clip-path:inset(-60%_-20%_0_-20%)]');
    expect(frame?.className).not.toContain('overflow-hidden');
  });

  // The rooftop SVG overflows its box, so chimney smoke rising past the top edge isn't sliced off
  it('lets the chimney smoke rise past the rooftop box', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const roof = (fixture.nativeElement as HTMLElement).querySelector('[data-smoke]')?.closest('svg');
    expect(roof?.getAttribute('class')).toContain('overflow-visible');
  });

  // Several clouds of different sizes, so the sky has depth when they drift at different speeds
  it('renders a varied set of clouds', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const clouds = (fixture.nativeElement as HTMLElement).querySelectorAll('[data-cloud]');
    expect(clouds.length).toBe(5);
    expect(Array.from(clouds).every((c) => c.querySelectorAll('ellipse').length >= 2)).toBe(true);
  });

  // The eyebrow line names the one city the restaurant is in
  it('names Chicago in the eyebrow and no other city', () => {
    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const eyebrow = (fixture.nativeElement as HTMLElement).querySelector('.eyebrow')?.textContent ?? '';
    expect(eyebrow).toContain('Chicago');
    expect(eyebrow).not.toContain('New York');
    expect(eyebrow).not.toContain('Los Angeles');
  });
});
