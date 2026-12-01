import { TestBed } from '@angular/core/testing';
import { CateringHero } from './catering-hero';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringHero);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringHero', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringHero] }).compileComponents();
  });

  // The page title is the single h1
  it('renders one "Catering" h1', async () => {
    const el = await mount();
    const headings = el.querySelectorAll('h1');
    expect(headings.length).toBe(1);
    expect(textOf(headings[0])).toBe('Catering');
  });

  // The Korean word sits in a seal, marked as Korean for screen readers
  it('marks the seal as Korean', async () => {
    const el = await mount();
    const seal = el.querySelector('[data-testid="catering-seal"]');
    expect(seal?.getAttribute('lang')).toBe('ko');
    expect(textOf(seal)).toBe('케이터링');
  });

  // Call and email, with their exact labels
  it('offers the phone and email links', async () => {
    const el = await mount();
    expect(textOf(el.querySelector('a[href="tel:+13123262800"]'))).toBe('Call (312) 326-2800');
    expect(textOf(el.querySelector('a[href^="mailto:ahjoomahchicago@gmail.com"]'))).toBe(
      'Email us',
    );
  });

  // Light header, so its focus rings are ink
  it('switches the header to ink focus rings', async () => {
    const el = await mount();
    const header = el.querySelector('[data-testid="catering-header"]');
    expect(header?.tagName).toBe('HEADER');
    expect(header?.classList.contains('world-day')).toBe(true);
  });

  // The copy is never part of the entrance: nothing around it is animated or hidden
  it('keeps the copy free of entrance animation', async () => {
    const el = await mount();
    const title = el.querySelector('h1');
    const copy = title?.parentElement;
    const animated = [copy, ...Array.from(copy?.querySelectorAll('*') ?? [])];
    animated.forEach((node) => {
      expect(node?.getAttribute('class') ?? '').not.toMatch(/animate-|opacity-0|armed:/);
    });
  });
});
