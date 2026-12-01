import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { motionAllowed } from '../../../shared/motion';
import { CateringSection } from '../catering.data';
import { pickActive } from './section-spy';

// Slack under the sticky bars, so a section lit by a jump link is the one it landed on
const SPY_SLACK_PX = 8;

// Sticky jump links to the price sections. In the browser it follows the scroll: the section
// being read gets a filled pill, kept in view in the sideways-scrolling row, and a rail along
// the bottom edge shows how far down the list that is.
@Component({
  selector: 'app-catering-nav',
  imports: [RouterLink],
  templateUrl: './catering-nav.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // No box of its own, so the bar stays sticky for the whole page rather than its host
  host: { class: 'contents' },
})
export class CateringNav {
  readonly sections = input.required<readonly CateringSection[]>();

  // Index of the section being read, -1 above the lists and past them
  protected readonly activeIndex = signal(-1);
  // True once the lists have scrolled up out of the way
  private readonly past = signal(false);
  // Share of the lists reached, which scales the rail's fill: empty above them, full past them
  protected readonly progress = computed(() =>
    this.past() ? 1 : (this.activeIndex() + 1) / Math.max(this.sections().length, 1),
  );

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => this.watchScroll());
    // Bring the lit pill to the middle of the row once its new state has rendered
    effect((onCleanup) => {
      const index = this.activeIndex();
      if (index < 0) return;
      const frame = requestAnimationFrame(() => this.centerPill(index));
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  // Browser only: follow the scroll, at most once per frame, and stop when the page goes away
  private watchScroll(): void {
    let frame = 0;
    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          this.updateActive();
        });
      }
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    // Pick the starting section, e.g. after a reload part-way down
    schedule();
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    });
  }

  private updateActive(): void {
    const bar = this.bar().nativeElement;
    // Nothing has a size (no layout), so there is nothing to follow
    if (bar.offsetHeight === 0) return;
    // Where the bar's lower edge sits once stuck, whether or not it is stuck yet
    const line = (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight + SPY_SLACK_PX;
    const boxes = this.sections().map((section) =>
      document.getElementById(section.id)?.getBoundingClientRect(),
    );
    const tops = boxes.map((box) => box?.top ?? Infinity);
    const end = boxes.at(-1)?.bottom ?? Infinity;
    // A page too short to scroll never counts as "at the bottom"
    const atBottom =
      window.scrollY > 0 &&
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    this.past.set(end <= line);
    this.activeIndex.set(pickActive(tops, end, line, atBottom));
  }

  // Scrolls only the row (never the page) so the pill sits in the middle
  private centerPill(index: number): void {
    const list = this.list().nativeElement;
    const pill = list.querySelectorAll('li')[index];
    if (!pill || typeof list.scrollTo !== 'function') return;
    list.scrollTo({
      left: pill.offsetLeft - (list.clientWidth - pill.offsetWidth) / 2,
      behavior: motionAllowed() ? 'smooth' : 'auto',
    });
  }
}
