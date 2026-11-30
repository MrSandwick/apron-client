import { Component, ElementRef, OnDestroy, afterNextRender, viewChild } from '@angular/core';
import { gsap } from 'gsap';
import { whenMotionAllowed } from '../../../shared/motion';
import { DishArt, DishKind } from '../../../shared/dish-art/dish-art';
import { VoiceBubble } from '../../../shared/voice-bubble/voice-bubble';

// Home steps: the daily dine-in specials, one round per weekday, and the page's sunset. From md
// up with motion allowed, the section pins below the navbar while each day takes over the
// stage; the sky scrubs from afternoon to twilight, the sun sinks and reddens, and the
// heading flips from ink to light at dusk. Phones, reduced-motion and prerendered/no-JS
// visitors get the same days as a static list over the same gradient.
@Component({
  selector: 'app-home-steps',
  imports: [DishArt, VoiceBubble],
  templateUrl: './steps.html',
})
export class HomeSteps implements OnDestroy {
  // One round per weekday, Monday first; wording and prices follow the live site. `dish` picks the
  // illustration in each round's image slot.
  readonly rounds: { day: string; deal: string; pick: string; price: string; dish: DishKind }[] = [
    { day: 'Monday', deal: 'All soups 50% off', pick: 'Kimchi chigae only', price: '$8.50', dish: 'stew' },
    { day: 'Tuesday', deal: 'All meats 50% off', pick: 'Kalbi only', price: '$22', dish: 'meat' },
    { day: 'Wednesday', deal: 'All noodles 50% off', pick: 'Jjangmyun only', price: '$9.50', dish: 'noodles' },
    { day: 'Thursday', deal: 'Bibimbop, fried rice half price', pick: 'Bibimbop from', price: '$9.50', dish: 'rice' },
    { day: 'Friday', deal: 'All appetizers 50% off', pick: '8 jumbo chicken wings only', price: '$9.50', dish: 'banchan' },
    { day: 'Saturday', deal: 'Liquor 50% off', pick: 'Soju only (somek combo excluded)', price: '$9', dish: 'drink' },
    { day: 'Sunday', deal: 'Dinner for 2 dishes 50% off', pick: '2 to 5 PM only. Grilled pork belly for 2, limit one:', price: '$19.99', dish: 'grill' },
  ];

  // The fine print, kept short; Sunday's own limit is stated in its round
  readonly terms = [
    'Limit 2 per table per visit',
    'No cash value',
    'Not combinable with other offers',
    'Subject to change without notice',
  ];

  private readonly section =viewChild.required<ElementRef<HTMLElement>>('section');
  private readonly sun = viewChild.required<ElementRef<HTMLElement>>('sun');
  private readonly lead = viewChild.required<ElementRef<HTMLElement>>('lead');
  private media?: gsap.MatchMedia;

  constructor() {
    afterNextRender(() => {
      this.media = whenMotionAllowed(() => {
        const el = this.section().nativeElement;
        const cards = gsap.utils.toArray<HTMLElement>('[data-round]', el);
        const counters = gsap.utils.toArray<HTMLElement>('[data-counter]', el);
        const token = (name: string) =>
          getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
        const steps = cards.length - 1;

        // Switch the stage into stacked mode: rounds overlap, only the first shows, and the
        // static gradient gives way to a single sky colour the timeline can scrub
        el.classList.add('is-pinned');
        gsap.set(el, { backgroundImage: 'none', backgroundColor: token('sky-afternoon') });
        gsap.set(cards.slice(1), { autoAlpha: 0, yPercent: 30 });
        gsap.set(counters.slice(1), { yPercent: 100 });

        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut', duration: 1 },
          scrollTrigger: {
            trigger: el,
            // Pin just below the sticky navbar (64px bar + 1px border) so nothing hides under it
            start: 'top 65px',
            end: () => `+=${window.innerHeight * steps * 0.9}`,
            pin: true,
            scrub: 0.6,
            snap: { snapTo: 1 / steps, duration: 0.4, ease: 'power1.inOut' },
            invalidateOnRefresh: true,
          },
        });

        // Sky: afternoon at the first day through to twilight at the last
        tl.to(
          el,
          {
            keyframes: {
              backgroundColor: ['sky-afternoon', 'sky-golden', 'sky-sunset', 'sky-dusk', 'sky-twilight'].map(token),
            },
            ease: 'none',
            duration: steps,
          },
          0,
        );
        // Sun sinks below the bottom edge and reddens as it goes
        tl.to(
          this.sun().nativeElement,
          { yPercent: 320, '--sun-c': token('sun-set'), ease: 'power1.in', duration: steps },
          0,
        );
        // Heading, counter and rail flip from ink to light about a third of the way through
        tl.to(this.lead().nativeElement, { color: token('night-text'), ease: 'none', duration: 0.6 }, steps * 0.3);
        tl.to(el.querySelector('[data-rail]'), { scaleX: 1, ease: 'none', duration: steps }, 0);
        cards.forEach((card, i) => {
          if (i === 0) return;
          const at = i - 1;
          tl.to(cards[i - 1], { autoAlpha: 0, yPercent: -30, scale: 0.94 }, at)
            .to(card, { autoAlpha: 1, yPercent: 0 }, at)
            .to(counters[i - 1], { yPercent: -100 }, at)
            .to(counters[i], { yPercent: 0 }, at);
        });

        return () => el.classList.remove('is-pinned');
      }, '(min-width: 768px) and (min-height: 640px)');
    });
  }

  ngOnDestroy(): void {
    this.media?.revert();
  }
}
