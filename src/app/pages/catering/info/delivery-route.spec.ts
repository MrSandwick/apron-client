import { TestBed } from '@angular/core/testing';
import { DELIVERY_FEES } from '../catering.data';
import { DeliveryRoute } from './delivery-route';

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(DeliveryRoute);
  fixture.componentRef.setInput('fees', DELIVERY_FEES);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('DeliveryRoute', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DeliveryRoute] }).compileComponents();
  });

  // One tag per band, nearest first
  it('tags each distance band with its fee', async () => {
    const el = await mount();
    const tags = Array.from(el.querySelectorAll('[data-tag]'), (tag) => tag.textContent?.trim());
    expect(tags).toEqual(['$20', '$30', '$50', '$80']);
  });

  // The road is to scale: 5, 5, 10 and 10 miles
  it('sizes the bands by their miles', async () => {
    const el = await mount();
    const tags = el.querySelector<HTMLElement>('[data-testid="catering-route-tags"]');
    expect(tags?.style.gridTemplateColumns).toBe('5fr 5fr 10fr 10fr');
  });

  // Boundaries are labelled from the door to the farthest mile
  it('marks the miles at each boundary', async () => {
    const el = await mount();
    const ticks = Array.from(el.querySelectorAll('[data-tick]'), (tick) =>
      tick.textContent?.trim(),
    );
    expect(ticks).toEqual(['0', '5', '10', '20', '30 mi']);
  });

  // The fee table says the same, so the picture is hidden
  it('is hidden from assistive tech', async () => {
    const el = await mount();
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('table')).toBeNull();
  });
});
