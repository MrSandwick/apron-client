import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { formatAmount } from '../../shared/format/price';
import { CateringPage } from './catering';
import {
  CATERING_CONTACT,
  CATERING_SECTIONS,
  CATERING_STEPS,
  DELIVERY_FEES,
  FREE_OF_CHARGE,
  MAIL_PROMPTS,
  PAN_KINDS,
} from './catering.data';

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

  // The pictures are decoration: assistive tech gets the text and the table instead
  it('hides every illustration from assistive tech', async () => {
    const el = await mount();
    for (const selector of [
      '[data-testid="catering-scene"]',
      'app-pan-art',
      '[data-testid="catering-route"]',
      '[data-testid="catering-pan-sizes"]',
      'app-lantern-string',
    ]) {
      const art = Array.from(el.querySelectorAll(selector));
      expect(art.length).toBeGreaterThan(0);
      art.forEach((root) => expect(root.getAttribute('aria-hidden')).toBe('true'));
    }
  });

  // Each price list is announced by its own pan
  it('draws the matching pan for each section', async () => {
    const el = await mount();
    const kinds = Array.from(el.querySelectorAll('[data-testid="catering-section"]'), (section) =>
      section.querySelector('app-pan-art svg')?.getAttribute('data-kind'),
    );
    expect(kinds).toEqual(CATERING_SECTIONS.map((s) => s.art));
  });

  // Screen readers switch to Korean for the seal, the nav pills and the section headings
  it('marks every Korean label', async () => {
    const el = await mount();
    const seal = el.querySelector('[data-testid="catering-header"] span[lang="ko"]');
    expect(textOf(seal)).toBe('케이터링');
    for (const selector of [
      '[data-testid="catering-nav"] a span[lang="ko"]',
      '[data-testid="catering-section"] h2 span[lang="ko"]',
    ]) {
      const labels = Array.from(el.querySelectorAll(selector), (span) => textOf(span));
      expect(labels).toEqual(CATERING_SECTIONS.map((s) => s.kr));
    }
  });

  // Prerendered and reduced-motion visitors see everything: nothing is armed or paused
  it('shows the finished page by default', async () => {
    const el = await mount();
    expect(el.querySelector('[data-state]')).toBeNull();
    const prices = Array.from(el.querySelectorAll('data'));
    expect(prices.length).toBe(
      CATERING_SECTIONS.flatMap((s) => s.items).flatMap((i) => i.prices).length,
    );
    prices.forEach((price) => {
      expect(price.classList.contains('opacity-0')).toBe(false);
      expect(price.closest('.opacity-0, .invisible, .hidden, [hidden]')).toBeNull();
    });
  });

  // The three steps sit between the header and the lists, with both lead times
  it('explains how catering works in three steps', async () => {
    const el = await mount();
    const steps = Array.from(el.querySelectorAll('[data-testid="catering-steps"] ol > li'));
    expect(steps.map((step) => textOf(step.querySelector('h3')))).toEqual(
      CATERING_STEPS.map((step) => step.title),
    );
    expect(steps.length).toBe(3);
    expect(textOf(steps[1])).toContain('48 hours');
    expect(textOf(steps[1])).toContain('72 hours');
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

  // The road diagram is drawn from the miles, so they must agree with the printed ranges
  it('has contiguous delivery bands from 0 to 30 miles', () => {
    expect(DELIVERY_FEES[0].fromMiles).toBe(0);
    expect(DELIVERY_FEES[DELIVERY_FEES.length - 1].toMiles).toBe(30);
    DELIVERY_FEES.forEach((fee, i) => {
      expect(fee.toMiles).toBeGreaterThan(fee.fromMiles);
      expect(fee.range).toBe(`${fee.fromMiles} to ${fee.toMiles} miles`);
      if (i > 0) expect(fee.fromMiles).toBe(DELIVERY_FEES[i - 1].toMiles);
    });
  });

  // The inquiry email asks for exactly what the page lists
  it('builds the email body from the prompts', () => {
    const body = new URL(CATERING_CONTACT.mailtoHref).searchParams.get('body');
    expect(body).toBe(MAIL_PROMPTS.map((prompt) => `${prompt}:`).join('\r\n'));
    expect(body).toContain('Number of guests:');
  });

  // Every section names a pan that can be drawn
  it('gives every section a known pan kind', () => {
    for (const section of CATERING_SECTIONS) {
      expect(PAN_KINDS).toContain(section.art);
    }
  });
});
