import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
} from '@angular/core';
import { gsap } from 'gsap';
import { formatAmount } from '../../../shared/format/price';
import { whenMotionAllowed } from '../../../shared/motion';
import { DeliveryFee } from '../catering.data';

// A wheel's diameter as a share of the van's width, as drawn
const WHEEL_SHARE = 12 / 64;
// Length of a tag's pop, as a share of the whole drive
const TAG_POP = 0.14;

// The delivery fees as a road drawn to scale: a tag over each distance band, the restaurant at
// the start and the van at the far end. With motion allowed the scroll drives the van along and
// each fee pops as the van enters its band. The fee table is the accessible version.
@Component({
  selector: 'app-delivery-route',
  templateUrl: './delivery-route.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true', 'data-testid': 'catering-route' },
})
export class DeliveryRoute implements OnDestroy {
  readonly fees = input.required<readonly DeliveryFee[]>();

  // Column widths in proportion to each band's miles
  protected readonly columns = computed(() =>
    this.fees()
      .map((fee) => `${fee.toMiles - fee.fromMiles}fr`)
      .join(' '),
  );
  // Miles the whole road covers
  private readonly miles = computed(() => this.fees().at(-1)?.toMiles ?? 0);
  // A label at each band boundary; the two end labels stay inside the road's width
  protected readonly ticks = computed(() => {
    const marks = [0, ...this.fees().map((fee) => fee.toMiles)];
    return marks.map((mile, i) => {
      const last = i === marks.length - 1;
      return {
        label: last ? `${mile} mi` : `${mile}`,
        left: (mile / this.miles()) * 100,
        shift: i === 0 ? '' : last ? '-translate-x-full' : '-translate-x-1/2',
      };
    });
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private media?: gsap.MatchMedia;

  constructor() {
    afterNextRender(() => {
      // Some environments have no matchMedia; the diagram then stays as drawn
      if (typeof window.matchMedia !== 'function') return;
      this.media = whenMotionAllowed(() => this.drive());
    });
  }

  protected price(minor: number): string {
    return formatAmount(minor, 'USD');
  }

  // Ties the van, its wheels and the tags to the scroll through the diagram
  private drive(): void {
    const root = this.host.nativeElement;
    const track = root.querySelector<HTMLElement>('[data-track]');
    const van = root.querySelector<HTMLElement>('[data-van]');
    if (!track || !van) return;
    // The van is drawn parked at the far end, so it starts this far back
    const travel = () => track.clientWidth - van.offsetWidth;

    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: 'top 80%',
        end: 'bottom 45%',
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });
    timeline.fromTo(van, { x: () => -travel() }, { x: 0, duration: 1, ease: 'none' }, 0);
    timeline.fromTo(
      van.querySelectorAll('[data-wheel]'),
      { rotation: 0, transformOrigin: '50% 50%' },
      {
        rotation: () => (travel() / (Math.PI * van.offsetWidth * WHEEL_SHARE)) * 360,
        duration: 1,
        ease: 'none',
      },
      0,
    );
    root.querySelectorAll('[data-tag]').forEach((tag, i) => {
      const entersAt = (this.fees()[i]?.fromMiles ?? 0) / this.miles();
      timeline.from(
        tag,
        { opacity: 0, scale: 0.6, y: 6, duration: TAG_POP, ease: 'back.out(2)' },
        entersAt,
      );
    });
  }

  ngOnDestroy(): void {
    this.media?.revert();
  }
}
