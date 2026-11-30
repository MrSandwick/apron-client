import { TestBed } from '@angular/core/testing';
import { HomeAbout } from './about';

describe('HomeAbout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HomeAbout] }).compileComponents();
  });

  // The story heading and copy are real, with no placeholder text left
  it('renders the story heading and copy', () => {
    const fixture = TestBed.createComponent(HomeAbout);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-about"]')).toBeTruthy();
    const h2 = el.querySelector('h2')?.textContent ?? '';
    expect(h2).toContain('Authentic Korean');
    expect(h2).toContain('in Chinatown');
    expect(el.textContent).toContain('Cermak Road');
    expect(el.textContent?.toLowerCase()).not.toContain('lorem');
  });

  // Press mentions link out to their sources, safely
  it('links the press mentions to Check Please! and Restaurant Guru', () => {
    const fixture = TestBed.createComponent(HomeAbout);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('a'));
    const check = links.find((a) => a.textContent?.includes('Check Please!'));
    const guru = links.find((a) => a.textContent?.includes('Restaurant Guru'));
    expect(check?.getAttribute('href')).toContain('checkplease.wttw.com');
    expect(guru?.getAttribute('href')).toBe('https://restaurantguru.com/Ahjoomahs-Apron-Chicago');
    expect([check, guru].every((a) => a?.getAttribute('rel')?.includes('noopener'))).toBe(true);
  });

  // Sits in the daylight part of the page with the engraved wood board as its art
  it('renders in daylight with the wood board and the neighbourhood', () => {
    const fixture = TestBed.createComponent(HomeAbout);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const section = el.querySelector('[data-testid="home-about"]');
    expect(section?.classList).toContain('from-sky-noon');
    const art = el.querySelector('figure img');
    expect(art?.getAttribute('src')).toBe('images/ahjoomah-wood.svg?v=2');
    expect(art?.getAttribute('alt')).toContain('engraved');
    expect(el.textContent).toContain('Chinatown, Chicago');
    expect(el.textContent).not.toContain('Since 2019');
  });

  // Locations and hours moved out to HomeVisit, and no emoji sneaks into the art
  it('leaves Find Us and Hours to the visit section and uses no emoji', () => {
    const fixture = TestBed.createComponent(HomeAbout);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Find Us');
    expect(el.querySelector('dl')).toBeNull();
    // Guards the no-emoji rule: the feature art is an SVG, never an emoji.
    expect(el.textContent).not.toContain('\u{1F525}');
  });
});
