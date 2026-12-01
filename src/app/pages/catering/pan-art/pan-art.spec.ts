import { TestBed } from '@angular/core/testing';
import { PAN_KINDS, PanKind } from '../catering.data';
import { PanArt } from './pan-art';

// Cold dishes and lidded pans give off no steam
const COLD: readonly PanKind[] = ['banchan', 'kimchi', 'stack'];

async function mount(kind: PanKind, entrance?: 'fill' | 'drop'): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(PanArt);
  fixture.componentRef.setInput('kind', kind);
  if (entrance) fixture.componentRef.setInput('entrance', entrance);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('PanArt', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanArt] }).compileComponents();
  });

  // Every kind draws something to fill, marked with its kind and hidden from assistive tech
  it('draws every pan kind as hidden decoration', async () => {
    for (const kind of PAN_KINDS) {
      const el = await mount(kind);
      const svg = el.querySelector('svg');
      expect(el.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.getAttribute('data-kind')).toBe(kind);
      expect(el.querySelectorAll('[data-fill]').length).toBeGreaterThan(0);
    }
  });

  // Hot food steams; cold sides, kimchi and closed pans do not
  it('adds steam to the hot pans only', async () => {
    for (const kind of PAN_KINDS) {
      const el = await mount(kind);
      const curls = el.querySelectorAll('[data-steam]').length;
      if (COLD.includes(kind)) {
        expect(curls).toBe(0);
      } else {
        expect(curls).toBeGreaterThanOrEqual(2);
      }
    }
  });

  // The rice pan carries the nine eggs the menu promises, plus the rice itself
  it('tops the rice with nine eggs', async () => {
    const el = await mount('rice');
    expect(el.querySelectorAll('[data-fill]').length).toBe(10);
  });

  // The hero drops the stacked pans on first paint instead of waiting to be scrolled to
  it('switches the stack to a drop entrance', async () => {
    const el = await mount('stack', 'drop');
    const pans = Array.from(el.querySelectorAll('[data-fill]'));
    expect(pans.length).toBe(3);
    pans.forEach((pan) => {
      expect(pan.getAttribute('class')).toContain('animate-scene-drop');
    });
  });
});
