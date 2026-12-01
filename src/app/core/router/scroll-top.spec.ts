import { ViewportScroller } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Event as RouterEvent, NavigationEnd, Router, Scroll, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { provideInstantScrollTop } from './scroll-top';

describe('instant scroll to top', () => {
  const scrollToPosition = vi.fn();
  let events: Subject<RouterEvent>;

  beforeEach(() => {
    scrollToPosition.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ViewportScroller, useValue: { scrollToPosition } },
        provideInstantScrollTop(),
      ],
    });
    // The router's event stream is a subject, so scroll events can be fed in directly
    events = TestBed.inject(Router).events as Subject<RouterEvent>;
  });

  // Emits the scroll event the router sends after a navigation
  function scrolled(position: [number, number] | null, anchor: string | null, manual = false) {
    const end = new NavigationEnd(1, '/catering', '/catering');
    events.next(new Scroll(end, position, anchor, manual ? 'manual' : undefined));
  }

  // A plain link lands at the top
  it('jumps to the top on a new page', () => {
    scrolled(null, null);
    expect(scrollToPosition).toHaveBeenCalledWith([0, 0], { behavior: 'instant' });
  });

  // Back and forward keep the position the router restores
  it('leaves restored positions alone', () => {
    scrolled([0, 600], null);
    expect(scrollToPosition).not.toHaveBeenCalled();
  });

  // Jump links keep their anchor scrolling
  it('leaves fragment links alone', () => {
    scrolled(null, 'meat');
    expect(scrollToPosition).not.toHaveBeenCalled();
  });

  // Same-page navigations such as the dish dialog keep the visitor's place
  it('leaves manual navigations alone', () => {
    scrolled(null, null, true);
    expect(scrollToPosition).not.toHaveBeenCalled();
  });
});
