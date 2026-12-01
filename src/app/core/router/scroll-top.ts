import { ViewportScroller } from '@angular/common';
import { inject, provideEnvironmentInitializer } from '@angular/core';
import { Router, Scroll } from '@angular/router';

// A followed link opens the new page at the top at once. Left to itself the router would glide
// there under the global smooth scrolling; after this instant jump its own scroll has nowhere
// to go. Back and forward (restored position), fragment links and 'manual' navigations are
// left alone. Scroll events only flow with in-memory scrolling turned on
export function provideInstantScrollTop() {
  return provideEnvironmentInitializer(() => {
    const scroller = inject(ViewportScroller);
    inject(Router).events.subscribe((event) => {
      if (!(event instanceof Scroll) || event.scrollBehavior === 'manual') return;
      if (event.position || event.anchor) return;
      scroller.scrollToPosition([0, 0], { behavior: 'instant' });
    });
  });
}
