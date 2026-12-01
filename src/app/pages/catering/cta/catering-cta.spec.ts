import { TestBed } from '@angular/core/testing';
import { CATERING_CONTACT, MAIL_PROMPTS } from '../catering.data';
import { CateringCta } from './catering-cta';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringCta);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringCta', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringCta] }).compileComponents();
  });

  // The ticket is named by its heading and offers both ways to order
  it('offers the phone and email links', async () => {
    const el = await mount();
    const section = el.querySelector('[data-testid="catering-contact"]');
    expect(section?.getAttribute('aria-labelledby')).toBe('catering-contact-title');
    const phone = el.querySelector('a[href="tel:+13123262800"]');
    expect(textOf(phone)).toBe('Call (312) 326-2800');
    const mail = el.querySelector('a[href^="mailto:"]');
    expect(mail?.getAttribute('href')).toBe(CATERING_CONTACT.mailtoHref);
    expect(textOf(mail)).toBe('Email us');
  });

  // The checklist is the same list the email is pre-filled with
  it('lists what to tell us', async () => {
    const el = await mount();
    expect(Array.from(el.querySelectorAll('li'), (li) => textOf(li))).toEqual([...MAIL_PROMPTS]);
  });

  // Ahjoomah peeks over the ticket
  it('shows the peeking mascot', async () => {
    const el = await mount();
    expect(el.querySelector('app-ahjoomah-peek')).toBeTruthy();
  });

  // Links only: nothing on the ticket orders anything
  it('has no buttons or form fields', async () => {
    const el = await mount();
    expect(el.querySelector('button, input, form')).toBeNull();
  });
});
