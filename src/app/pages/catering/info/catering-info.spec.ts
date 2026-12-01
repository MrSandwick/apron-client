import { TestBed } from '@angular/core/testing';
import { FREE_OF_CHARGE } from '../catering.data';
import { CateringInfo } from './catering-info';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringInfo);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringInfo', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringInfo] }).compileComponents();
  });

  // Named by its heading, with one heading per card
  it('titles the section and each card', async () => {
    const el = await mount();
    const section = el.querySelector('[data-testid="catering-info"]');
    expect(section?.getAttribute('aria-labelledby')).toBe('catering-info-title');
    expect(textOf(el.querySelector('h2#catering-info-title'))).toBe('Good to know');
    expect(Array.from(el.querySelectorAll('h3'), (h3) => textOf(h3))).toEqual([
      'Pan sizes',
      'Notice',
      'Free of charge',
      'Kept hot',
      'Delivery',
    ]);
  });

  // The facts are all in real text, not only in the pictures
  it('states the notice rules and the free tableware', async () => {
    const el = await mount();
    const text = textOf(el);
    expect(text).toContain('Order at least 48 hours ahead.');
    expect(text).toContain('Orders of $800 or more need 72 hours.');
    expect(text).toContain(FREE_OF_CHARGE);
  });

  // One accessible fee table, a row per distance band
  it('keeps a single delivery table', async () => {
    const el = await mount();
    expect(el.querySelectorAll('table').length).toBe(1);
    expect(el.querySelectorAll('tbody tr').length).toBe(4);
  });

  // The diagrams repeat the text, so they are hidden from assistive tech
  it('hides the diagrams', async () => {
    const el = await mount();
    for (const id of ['catering-pan-sizes', 'catering-route', 'catering-lead-times']) {
      expect(el.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
