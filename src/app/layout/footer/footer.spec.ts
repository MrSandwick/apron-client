import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

describe('Footer', () => {
  beforeEach(async () => {
    // Router is provided so the Quick Links routerLinks resolve to hrefs.
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the brand and quick links to every page', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain("Ahjoomah's");
    // Quick Links cover the whole page set.
    const hrefs = Array.from(el.querySelectorAll('nav a, ul a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/home', '/menu', '/catering', '/reservations']));
    // One Order link leads to the menu, delivery and pickup are not split, and nothing links to /order
    const order = Array.from(el.querySelectorAll('a')).filter((a) => a.textContent?.trim() === 'Order');
    expect(order.length).toBe(1);
    expect(order[0].getAttribute('href')).toBe('/menu');
    expect(el.textContent).not.toContain('Order Delivery');
    expect(el.textContent).not.toContain('Order Pick');
    expect(hrefs).not.toContain('/order');
  });

  // Real contact details from the live site, with no opening hours in the footer
  it('shows the real phone, email and address, and no hours', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="tel:+13123262800"]')?.textContent).toContain('(312) 326-2800');
    expect(el.querySelector('a[href="mailto:ahjoomahchicago@gmail.com"]')).toBeTruthy();
    const text = el.textContent ?? '';
    expect(text).toContain('218 W Cermak Rd, Chicago IL 60616');
    expect(el.querySelector('a[href*="google.com/maps"]')).toBeTruthy();
    expect(text).not.toContain('11:00 AM');
    expect(text).not.toContain('Sun – Thu');
  });

  // Labelled newsletter field stays
  it('has a labelled newsletter field', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const email = el.querySelector('input#newsletter-email');
    expect(email?.getAttribute('type')).toBe('email');
    expect(el.querySelector('label[for="newsletter-email"]')).toBeTruthy();
  });

  // The three social profiles from the live site open safely in a new tab
  it('links the three social profiles from the live site', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const expected: Record<string, string> = {
      Facebook: 'https://www.facebook.com/ahjoomah/',
      Instagram: 'https://www.instagram.com/ahjoomahsapron/',
      'X (Twitter)': 'https://twitter.com/AhjoomahsApron',
    };
    for (const [name, href] of Object.entries(expected)) {
      const link = el.querySelector(`a[aria-label="${name}"]`);
      expect(link?.getAttribute('href')).toBe(href);
      expect(link?.getAttribute('rel')).toContain('noopener');
    }
    // No invented profiles
    expect(el.querySelector('[aria-label="TikTok"]')).toBeNull();
    expect(el.querySelector('[aria-label="YouTube"]')).toBeNull();
  });

  // Press links and the speech-bubble toggle are gone; the credit names the maker, with no emoji
  it('has no press links or voice toggle and credits the maker', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a[href*="checkplease.wttw.com"]')).toBeNull();
    expect(el.querySelector('a[href*="restaurantguru.com"]')).toBeNull();
    expect(el.querySelector('app-voice-toggle')).toBeNull();
    expect(el.textContent).toContain('Made by Baatyrbek Turatov');
    // Guards the no-emoji rule.
    expect(el.textContent).not.toContain('\u{1F525}');
  });

  it('prevents the placeholder newsletter submit from reloading', () => {
    const fixture = TestBed.createComponent(Footer);
    // Cancelable event so preventDefault is observable via defaultPrevented.
    const event = new Event('submit', { cancelable: true });
    fixture.componentInstance.onSubmit(event);
    expect(event.defaultPrevented).toBe(true);
  });

  // The CC BY 4.0 bottle model is credited with links to its source and the licence
  it('credits the 3D bottle model as its licence requires', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('ashapanp');
    expect(el.querySelector('a[href*="sketchfab.com/3d-models/low-poly-soju-bottle"]')).toBeTruthy();
    expect(el.querySelector('a[href*="creativecommons.org/licenses/by/4.0"]')).toBeTruthy();
  });

  // The full emblem is art beside the brand name, so assistive tech skips it
  it('shows the brand emblem as decoration', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const emblem = el.querySelector('app-brand-emblem svg');
    expect(emblem?.getAttribute('aria-hidden')).toBe('true');
    expect(emblem?.hasAttribute('role')).toBe(false);
  });

  // The cart intro covers the footer, so its links must not be reachable by keyboard meanwhile
  it('hides its content while the cart intro plays', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).querySelector('footer > div')!;
    expect(content.classList).toContain('in-data-[intro=playing]:invisible');
  });

  // The restaurant is in Chicago only, so the footer names no other city
  it('names Chicago and no other city', () => {
    const fixture = TestBed.createComponent(Footer);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Chicago');
    expect(text).not.toContain('New York');
    expect(text).not.toContain('Los Angeles');
  });
});
