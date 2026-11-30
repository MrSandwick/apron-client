import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeVisit, chicagoClock } from './visit';

// Renders the section and lets afterNextRender (the browser-only clock) run
async function render() {
  const fixture = TestBed.createComponent(HomeVisit);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

// Pins the system clock without touching timers, so rendering still settles
function setNow(iso: string): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

describe('HomeVisit', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HomeVisit] }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  // The one Chicago location renders, and Hours is a description list with one row per span
  it('renders the Chicago location and an Hours list', () => {
    const fixture = TestBed.createComponent(HomeVisit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-visit"]')).toBeTruthy();
    const text = el.textContent ?? '';
    expect(text).toContain('Chicago');
    expect(text).toContain('218 W Cermak Rd, Chicago IL 60616');
    expect(text).not.toContain('New York');
    expect(text).not.toContain('Los Angeles');
    expect(el.querySelectorAll('[data-testid="hours-list"] > div').length).toBe(3);
    expect(text).toContain('Mon – Thu');
    expect(text).toContain('11:00 AM – 9:30 PM');
    expect(text).toContain('Fri – Sat');
    expect(text).toContain('Sunday');
    expect(text).toContain('Last call 30 minutes before closing');
  });

  // Heading is two masked lines with the second in amber
  it('renders the two-line heading', () => {
    const fixture = TestBed.createComponent(HomeVisit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const h2 = el.querySelector('h2');
    expect(h2?.textContent).toContain('Come find');
    expect(h2?.textContent).toContain('us tonight');
    expect(h2?.querySelector('.text-brand-amber')?.textContent).toContain('us tonight');
    expect(el.textContent).not.toContain('The lanterns are lit');
  });

  // Directions open the address in a map and Call dials the restaurant, both with a full tap target
  it('links Get Directions to a map and Call to the phone number', () => {
    const fixture = TestBed.createComponent(HomeVisit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('a'));
    const directions = links.find((a) => a.textContent?.includes('Get Directions'));
    const call = links.find((a) => a.textContent?.includes('Call'));
    expect(directions?.getAttribute('href')).toContain('218+W+Cermak+Rd');
    expect(directions?.getAttribute('rel')).toContain('noopener');
    expect(call?.getAttribute('href')).toBe('tel:+13123262800');
    expect(call?.textContent).toContain('(312) 326-2800');
    expect(directions?.classList.contains('min-h-11')).toBe(true);
    expect(call?.classList.contains('min-h-11')).toBe(true);
    expect(directions?.classList.contains('btn-primary')).toBe(true);
    expect(call?.classList.contains('btn-ghost')).toBe(true);
  });

  // No embedded map, and the giant word behind the section is decorative
  it('has no embedded map and keeps a hidden drifting word', () => {
    const fixture = TestBed.createComponent(HomeVisit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="img"]')).toBeNull();
    expect(el.querySelector('iframe')).toBeNull();
    const drift = el.querySelector('[data-testid="visit-drift"]');
    expect(drift?.getAttribute('aria-hidden')).toBe('true');
    expect(drift?.textContent).toContain('찾아오세요');
  });

  // Today's row gets the badge once the browser knows the weekday (Sunday in Chicago)
  it('marks today in the hours once rendered in the browser', async () => {
    setNow('2026-11-22T21:00:00Z');
    const { el } = await render();
    const rows = el.querySelectorAll('[data-testid="hours-list"] > div');
    expect(rows[2].textContent).toContain('Today');
    expect(rows[0].textContent).not.toContain('Today');
  });

  // The open-now pill and the walk-ins line are gone
  it('shows no open-now pill or walk-ins line', async () => {
    setNow('2026-11-22T21:00:00Z');
    const { el } = await render();
    expect(el.querySelector('[data-testid="open-status"]')).toBeNull();
    expect(el.textContent).not.toContain('Open now');
    expect(el.textContent).not.toContain('Walk-ins');
  });

  // Prerendered markup has no clock yet, so no Today tag. The browser clock is cleared by hand,
  // which avoids depending on when afterNextRender fires
  it('shows no Today tag while the browser clock is unknown', async () => {
    setNow('2026-11-22T21:00:00Z');
    const { fixture, el } = await render();
    expect(el.textContent).toContain('Today');

    // Back to the prerendered state
    fixture.componentInstance['now'].set(null);
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Today');
  });

  // Every hours row has the same box, so marking today never shifts the layout
  it('gives today the same row box as the other rows', async () => {
    setNow('2026-11-22T21:00:00Z');
    const { el } = await render();
    const rows = Array.from(el.querySelectorAll('[data-testid="hours-list"] > div'));
    for (const row of rows) {
      for (const cls of ['border-t-2', 'pt-5']) {
        expect(row.classList.contains(cls)).toBe(true);
      }
    }
  });

  // Sits in the evening part of the page, with Ahjoomah peeking over the hours
  it('renders in the evening with a peeking Ahjoomah', () => {
    const fixture = TestBed.createComponent(HomeVisit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="home-visit"]')?.classList).toContain(
      'from-sky-twilight',
    );
    expect(el.querySelector('[data-testid="ahjoomah-peek"]')).toBeTruthy();
  });
});

describe('chicagoClock', () => {
  // Summer: 02:30 UTC Sunday is still Saturday evening in Chicago (UTC-5)
  it('converts to Chicago daylight time', () => {
    expect(chicagoClock(new Date('2026-07-12T02:30:00Z'))).toEqual({
      day: 6,
      minutes: 21 * 60 + 30,
    });
  });

  // Winter: 04:00 UTC Monday is Sunday 10 PM in Chicago (UTC-6)
  it('converts to Chicago standard time', () => {
    expect(chicagoClock(new Date('2026-01-05T04:00:00Z'))).toEqual({ day: 0, minutes: 22 * 60 });
  });

  // Midnight in Chicago reads as 0 minutes, never 24 hours
  it('reads midnight as minute zero', () => {
    expect(chicagoClock(new Date('2026-01-05T06:00:00Z'))).toEqual({ day: 1, minutes: 0 });
  });
});
