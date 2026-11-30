import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomePromo } from './promo';

describe('HomePromo', () => {
  beforeEach(async () => {
    // Router is provided so the "See Full Menu" routerLink resolves.
    await TestBed.configureTestingModule({
      imports: [HomePromo],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  // The gift card offer: heading, stub value and the key terms
  it('renders the gift card heading, stub and terms', () => {
    const fixture = TestBed.createComponent(HomePromo);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-promo"]')).toBeTruthy();
    expect(el.querySelector('h2')?.textContent).toContain('Free $25 Gift Card');
    expect(el.textContent).toContain('$25 free bonus card');
    expect(el.textContent).toContain('Nov 13 and Dec 25, 2026');
    expect(el.textContent).toContain('218 W Cermak Rd');
    expect(el.textContent).toContain('Max 4 bonus cards');
  });

  // Both CTAs navigate: reservations and the menu
  it('links the CTAs to /reservations and /menu', () => {
    const fixture = TestBed.createComponent(HomePromo);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const hrefOf = (label: string) =>
      Array.from(el.querySelectorAll('a'))
        .find((a) => a.textContent?.includes(label))
        ?.getAttribute('href');
    expect(hrefOf('Reserve a Table')).toBe('/reservations');
    expect(hrefOf('See Full Menu')).toBe('/menu');
  });

  it('uses no emoji in the bonus badge', () => {
    const fixture = TestBed.createComponent(HomePromo);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    // Guards the no-emoji rule: the flame is an SVG, not the literal emoji.
    expect(el.textContent).toContain('BONUS GIFT');
    expect(el.textContent).not.toContain('\u{1F525}');
  });
});
