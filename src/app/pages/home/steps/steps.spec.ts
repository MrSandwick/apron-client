import { TestBed } from '@angular/core/testing';
import { HomeSteps } from './steps';

describe('HomeSteps', () => {
  // One round per weekday, rendered as a static list
  it('renders the heading and a round for each day as a static list', () => {
    const fixture = TestBed.createComponent(HomeSteps);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-steps"]')).toBeTruthy();
    expect(el.querySelector('h2')?.textContent).toContain('specials');
    expect(el.querySelectorAll('ol > li').length).toBe(7);
    const text = el.textContent ?? '';
    expect(text).toContain('Monday');
    expect(text).toContain('All soups 50% off');
    expect(text).toContain('$8.50');
    expect(text).toContain('Sunday');
    expect(text).toContain('$19.99');
    expect(text).toContain('Limit 2 per table per visit');
    expect(text).toContain('Subject to change without notice');
  });

  // Each round carries a swappable dish image slot with its own illustration
  it('gives every round a dish art slot', () => {
    const fixture = TestBed.createComponent(HomeSteps);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const kinds = Array.from(el.querySelectorAll('ol > li [data-testid="dish-art"] svg')).map((s) =>
      s.getAttribute('data-kind'),
    );
    expect(kinds).toEqual(['stew', 'meat', 'noodles', 'rice', 'banchan', 'drink', 'grill']);
  });
});
