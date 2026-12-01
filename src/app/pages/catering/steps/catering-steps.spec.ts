import { TestBed } from '@angular/core/testing';
import { formatAmount } from '../../../shared/format/price';
import { NOTICE } from '../catering.data';
import { CateringSteps } from './catering-steps';

// Collapses template whitespace so assertions read like the page
function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(CateringSteps);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('CateringSteps', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CateringSteps] }).compileComponents();
  });

  // Three steps, titled, in the order they happen
  it('lists three titled steps in order', async () => {
    const el = await mount();
    const titles = Array.from(el.querySelectorAll('ol > li h3'), (h3) => textOf(h3));
    expect(titles).toEqual(['Pick your pans', 'Give us notice', 'Pickup or delivery, kept hot']);
    expect(textOf(el.querySelector('h2'))).toBe('How catering works');
  });

  // The lead times come from the shared data, not from retyped numbers
  it('states the notice rules from the data', async () => {
    const el = await mount();
    const notice = textOf(el.querySelectorAll('ol > li p')[1]);
    expect(notice).toBe(
      `At least ${NOTICE.standardHours} hours ahead, or ${NOTICE.largeOrderHours} hours for orders of ${formatAmount(NOTICE.largeOrderMinor, 'USD')} or more.`,
    );
  });

  // Stamps and icons are decoration; the list carries the order
  it('hides the stamps and icons from assistive tech', async () => {
    const el = await mount();
    const icons = Array.from(el.querySelectorAll('svg'));
    expect(icons.length).toBe(3);
    icons.forEach((icon) => expect(icon.getAttribute('aria-hidden')).toBe('true'));
  });
});
