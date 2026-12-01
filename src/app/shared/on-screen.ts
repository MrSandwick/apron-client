import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';

// Reports whether a block is in the viewport as `data-onscreen="true|false"`, so templates can
// pause their CSS loops with the `offscreen:` variant. SSR-safe: nothing runs on the server, and
// without IntersectionObserver the attribute is never set, which leaves the loops running.
@Directive({
  selector: '[appOnScreen]',
})
export class OnScreen implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => this.watch());
  }

  private watch(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    const el = this.host.nativeElement;
    this.observer = new IntersectionObserver((entries) => {
      // Several changes can queue up between callbacks; the newest one is the current state
      const latest = entries[entries.length - 1];
      if (latest) el.dataset['onscreen'] = String(latest.isIntersecting);
    });
    this.observer.observe(el);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
