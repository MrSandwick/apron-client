import { TestBed } from '@angular/core/testing';
import { HomeStatement } from './statement';

describe('HomeStatement', () => {
  it('renders the full statement as individual words', () => {
    const fixture = TestBed.createComponent(HomeStatement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-statement"]')).toBeTruthy();
    const words = el.querySelectorAll('[data-word]');
    expect(words.length).toBe(fixture.componentInstance.text.split(' ').length);
    // Static text stays fully readable without JS-driven motion
    expect(el.textContent?.replace(/\s+/g, ' ')).toContain('essential part in the life of Koreans');
  });

  // The quote is credited to UNESCO and its key words take the accent colour
  it('credits UNESCO and accents the key words', () => {
    const fixture = TestBed.createComponent(HomeStatement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('UNESCO');
    const accented = Array.from(el.querySelectorAll('[data-word].text-brand-apron-deep')).map((w) =>
      w.textContent?.trim(),
    );
    expect(accented).toEqual(['Kimchi-making', 'Koreans,']);
  });
});
