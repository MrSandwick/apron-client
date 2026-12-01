import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { formatAmount } from '../../shared/format/price';
import { CateringPage } from './catering';
import { CATERING_SECTIONS, DELIVERY_FEES, FREE_OF_CHARGE } from './catering.data';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

// The row whose heading is exactly this name, inside one section
function row(el: HTMLElement, sectionId: string, name: string): Element | undefined {
  return Array.from(el.querySelectorAll(`section#${sectionId} [data-testid="catering-item"]`)).find(
    (item) => textOf(item.querySelector('h3')) === name,
  );
}

// The amounts a row shows, in order
function amounts(item: Element | undefined): string[] {
  return Array.from(item?.querySelectorAll('data') ?? [], (data) => textOf(data));
}

describe('CateringPage', () => {
  beforeEach(async () => {
    // Router is provided so the section links resolve to hrefs
    await TestBed.configureTestingModule({
      imports: [CateringPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  // One page title, with the emblem beside it hidden from assistive tech
  it('renders a single "Catering" h1 and a decorative emblem', async () => {
    const el = await mount();
    const headings = el.querySelectorAll('h1');
    expect(headings.length).toBe(1);
    expect(textOf(headings[0])).toBe('Catering');
    const emblem = el.querySelector('app-brand-emblem svg');
    expect(emblem?.getAttribute('aria-hidden')).toBe('true');
    expect(emblem?.hasAttribute('role')).toBe(false);
  });

  // Every price list is a section named by its own heading
  it('renders one labelled section per price list', async () => {
    const el = await mount();
    const sections = Array.from(el.querySelectorAll('[data-testid="catering-section"]'));
    expect(sections.map((s) => s.id)).toEqual(CATERING_SECTIONS.map((s) => s.id));
    sections.forEach((section, i) => {
      const heading = section.querySelector('h2');
      expect(section.getAttribute('aria-labelledby')).toBe(heading?.id);
      // Focusable by script, so jump links can land focus on it
      expect(section.getAttribute('tabindex')).toBe('-1');
      expect(textOf(heading)).toContain(CATERING_SECTIONS[i].title);
    });
  });

  // Nothing in the data is dropped or lands in the wrong section
  it('shows every item with its prices in its own section', async () => {
    const el = await mount();
    for (const section of CATERING_SECTIONS) {
      const rows = el.querySelectorAll(`section#${section.id} [data-testid="catering-item"]`);
      expect(rows.length).toBe(section.items.length);
      for (const item of section.items) {
        const found = row(el, section.id, item.name);
        expect(found).toBeTruthy();
        expect(amounts(found)).toEqual(item.prices.map((p) => formatAmount(p.minor, 'USD')));
        for (const option of item.prices) {
          expect(textOf(found)).toContain(option.label ?? '');
        }
      }
    }
  });

  // Known prices, written out so a data slip is caught
  it('prints the expected prices for sample dishes', async () => {
    const el = await mount();
    expect(amounts(row(el, 'appetizers', 'Ddukbokki'))).toEqual(['$80']);
    expect(amounts(row(el, 'appetizers', 'Kimbop'))).toEqual(['$100']);
    expect(amounts(row(el, 'meat', 'Galbi'))).toEqual(['$190']);
    const mandu = row(el, 'appetizers', 'Mandu');
    const options = Array.from(
      mandu?.querySelectorAll('[data-testid="catering-prices"] li') ?? [],
      (li) => [textOf(li.querySelector('span')), textOf(li.querySelector('data'))],
    );
    expect(options).toEqual([
      ['Veggie', '$60'],
      ['Beef', '$80'],
      ['Kimchi', '$70'],
    ]);
    // The machine-readable value is in dollars
    expect(row(el, 'meat', 'Galbi')?.querySelector('data')?.getAttribute('value')).toBe('190');
  });

  // Pick-one options read as one sentence
  it('lists the bibimbap choices', async () => {
    const el = await mount();
    expect(textOf(row(el, 'bibimbap', 'Bibimbap'))).toContain(
      'Choice of beef, chicken, tofu or vegetarian',
    );
  });

  // The jump links point at the section fragments on this page
  it('links each section from the section nav', async () => {
    const el = await mount();
    const links = Array.from(el.querySelectorAll('[data-testid="catering-nav"] a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      CATERING_SECTIONS.map((s) => `/catering#${s.id}`),
    );
  });

  // Both ends of the page offer a call and a pre-titled email
  it('offers phone and email links in the header and the closing band', async () => {
    const el = await mount();
    for (const id of ['catering-header', 'catering-contact']) {
      const area = el.querySelector(`[data-testid="${id}"]`);
      const phone = area?.querySelector('a[href="tel:+13123262800"]');
      expect(textOf(phone)).toBe('Call (312) 326-2800');
      const mail = area?.querySelector('a[href^="mailto:ahjoomahchicago@gmail.com"]');
      expect(textOf(mail)).toBe('Email us');
      const query = new URL(mail?.getAttribute('href') ?? '').searchParams;
      expect(query.get('subject')).toContain('Catering');
      expect(query.get('body')).toContain('Number of guests:');
    }
  });

  // Fees, lead times and the free extras are all stated
  it('shows delivery fees, notice rules and the free tableware', async () => {
    const el = await mount();
    const info = el.querySelector('[data-testid="catering-info"]');
    const rows = Array.from(info?.querySelectorAll('tbody tr') ?? []);
    expect(rows.length).toBe(4);
    expect(rows.map((r) => textOf(r.querySelector('td')))).toEqual(
      ['$20', '$30', '$50', '$80'].map((fee) => `${fee} + 5% of order`),
    );
    const text = textOf(info);
    expect(text).toContain('48 hours');
    expect(text).toContain('72 hours');
    expect(text).toContain('$800');
    expect(text).toContain(FREE_OF_CHARGE);
  });

  // A price list only: no ordering controls, raster art or emoji
  it('has no ordering controls, images or emoji', async () => {
    const el = await mount();
    for (const selector of ['form', 'button', 'input', 'img']) {
      expect(el.querySelector(selector)).toBeNull();
    }
    const text = el.textContent ?? '';
    expect(text).not.toMatch(/\b(add|cart)\b/i);
    expect(text).not.toContain('\u{1F525}');
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe('catering data', () => {
  const items = CATERING_SECTIONS.flatMap((s) => s.items);

  // Ids drive tracking and fragment links, so they must not repeat
  it('has unique section and item ids', () => {
    for (const list of [CATERING_SECTIONS, items]) {
      const ids = list.map((entry) => entry.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  // Every item is priced in whole cents above zero
  it('prices every item with positive integer cents', () => {
    for (const item of items) {
      expect(item.prices.length).toBeGreaterThan(0);
    }
    for (const { minor } of [...items.flatMap((i) => i.prices), ...DELIVERY_FEES]) {
      expect(Number.isInteger(minor)).toBe(true);
      expect(minor).toBeGreaterThan(0);
    }
  });

  // Japchae is sold without meat here
  it('marks the japchae as meat free', () => {
    expect(items.find((i) => i.id === 'japchae')?.note).toBe('No meat');
  });
});
