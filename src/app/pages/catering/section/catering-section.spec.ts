import { TestBed } from '@angular/core/testing';
import { formatAmount } from '../../../shared/format/price';
import { CATERING_SECTIONS, CateringSection } from '../catering.data';
import { CateringSectionPanel } from './catering-section';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function sectionById(id: string): CateringSection {
  const found = CATERING_SECTIONS.find((s) => s.id === id);
  if (!found) throw new Error(`No catering section ${id}`);
  return found;
}

async function mount(section: CateringSection): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringSectionPanel);
  fixture.componentRef.setInput('section', section);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringSectionPanel', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringSectionPanel] }).compileComponents();
  });

  // A labelled, script-focusable landing spot for the jump link
  it('renders a section named by its heading', async () => {
    const section = sectionById('appetizers');
    const el = await mount(section);
    const root = el.querySelector('[data-testid="catering-section"]');
    expect(root?.tagName).toBe('SECTION');
    expect(root?.id).toBe('appetizers');
    expect(root?.getAttribute('aria-labelledby')).toBe('appetizers-title');
    expect(root?.getAttribute('tabindex')).toBe('-1');
    expect(textOf(root?.querySelector('h2#appetizers-title'))).toContain(section.title);
    expect(root?.querySelector('h2 span[lang="ko"]')?.textContent?.trim()).toBe(section.kr);
  });

  // Every item is a row, and prices carry plain dollar values
  it('lists the items with dollar values', async () => {
    const section = sectionById('meat');
    const el = await mount(section);
    expect(el.querySelectorAll('[data-testid="catering-item"]').length).toBe(section.items.length);
    const values = Array.from(el.querySelectorAll('data'), (data) => data.getAttribute('value'));
    expect(values).toEqual(
      section.items.flatMap((item) => item.prices.map((p) => String(p.minor / 100))),
    );
  });

  // Options read as label and price pairs
  it('shows several prices as a labelled list', async () => {
    const section = sectionById('kimchi');
    const el = await mount(section);
    const rows = Array.from(el.querySelectorAll('[data-testid="catering-prices"] li'), (li) => [
      textOf(li.querySelector('span')),
      textOf(li.querySelector('data')),
    ]);
    expect(rows).toEqual(
      section.items[0].prices.map((p) => [p.label, formatAmount(p.minor, 'USD')]),
    );
  });

  // Pick-one options read as one sentence
  it('joins the choices into one line', async () => {
    const el = await mount(sectionById('bibimbap'));
    expect(textOf(el)).toContain('Choice of beef, chicken, tofu or vegetarian');
  });

  // Each list wears its own pan
  it('draws the pan of the section', async () => {
    for (const section of CATERING_SECTIONS) {
      const el = await mount(section);
      expect(el.querySelector('app-pan-art svg')?.getAttribute('data-kind')).toBe(section.art);
    }
  });
});
