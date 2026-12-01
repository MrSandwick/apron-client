import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { CateringScene } from './catering-scene';

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringScene);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringScene', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringScene] }).compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  // The whole picture is decoration
  it('is hidden from assistive tech', async () => {
    const el = await mount();
    const root = el.querySelector('[data-testid="catering-scene"]');
    expect(root?.getAttribute('aria-hidden')).toBe('true');
    el.querySelectorAll('svg').forEach((svg) => {
      expect(svg.closest('[aria-hidden="true"]')).toBeTruthy();
    });
  });

  // The mascot and the shop sign reuse the shared art, both marked decorative
  it('shows the mascot and the emblem as decoration', async () => {
    const el = await mount();
    for (const selector of ['app-ahjoomah svg', 'app-brand-emblem svg']) {
      const art = el.querySelector(selector);
      expect(art?.getAttribute('aria-hidden')).toBe('true');
      expect(art?.hasAttribute('role')).toBe(false);
    }
  });

  // The table carries the pan stack and the open tray, under a string of lanterns
  it('sets the table and hangs the lanterns', async () => {
    const el = await mount();
    const kinds = Array.from(el.querySelectorAll('app-pan-art svg'), (svg) =>
      svg.getAttribute('data-kind'),
    );
    expect(kinds).toEqual(['banchan', 'stack', 'bibimbap']);
    expect(el.querySelectorAll('app-lantern-string [data-lantern]').length).toBe(5);
  });

  // She is drawn before the table, which covers where her figure is cut off
  it('stands the mascot behind the table', async () => {
    const el = await mount();
    const layers = Array.from(el.querySelectorAll('[data-layer]'));
    const mascot = layers.findIndex((layer) => layer.querySelector('app-ahjoomah'));
    const table = layers.findIndex((layer) => layer.querySelector('app-pan-art'));
    expect(mascot).toBeGreaterThanOrEqual(0);
    expect(table).toBeGreaterThan(mascot);
  });

  // Her toes share her layer and entrance, outside the clip that would hide them
  it('moves her toes with her', async () => {
    const el = await mount();
    const toes = el.querySelector('[data-testid="catering-toes"]');
    const figure = el.querySelector('app-ahjoomah');
    expect(toes?.closest('[data-layer]')).toBe(figure?.closest('[data-layer]'));
    expect(toes?.closest('.overflow-hidden')).toBeNull();
    const pops = [toes, figure].map((node) => node?.closest('[data-intro]'));
    pops.forEach((pop) => {
      expect(pop?.getAttribute('class')).toContain('motion-safe:animate-scene-pop');
      expect(pop?.getAttribute('style')).toContain('1100ms');
    });
  });

  // Only the mascot's layer clips, so a cursor shift never slices the art at the sides
  it('clips nothing but the mascot below the table', async () => {
    const el = await mount();
    const clipping = el.querySelectorAll('.overflow-hidden');
    expect(clipping.length).toBe(1);
    expect(clipping[0].querySelector('app-ahjoomah')).toBeTruthy();
  });

  // Nothing in the picture can be clicked or tabbed to
  it('has no focusable elements', async () => {
    const el = await mount();
    expect(el.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull();
  });

  // Without matchMedia no script moves anything, so the picture stays as drawn
  it('stays static without matchMedia', async () => {
    vi.stubGlobal('matchMedia', undefined);
    const el = await mount();
    const layers = Array.from(el.querySelectorAll('[data-layer]'));
    expect(layers.length).toBeGreaterThan(0);
    layers.forEach((layer) => expect(layer.hasAttribute('style')).toBe(false));
  });
});
