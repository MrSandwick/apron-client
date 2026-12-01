import { ChangeDetectionStrategy, Component } from '@angular/core';

// People each pan serves, as drawn
const QUART_PAN_PEOPLE = 9;
const FULL_TRAY_PEOPLE = 18;
// The pans arrive first, then the people one after another
const PEOPLE_START_MS = 250;
const PERSON_STEP_MS = 30;

// The two pan sizes drawn to scale (the full tray exactly twice as wide) over the people each one
// feeds. The paragraph beside it says the same, so the picture is hidden from assistive tech.
@Component({
  selector: 'app-pan-sizes',
  templateUrl: './pan-sizes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grid grid-cols-[1fr_2fr] items-start gap-4 sm:gap-8',
    'aria-hidden': 'true',
    'data-testid': 'catering-pan-sizes',
  },
})
export class PanSizes {
  protected readonly quartPeople = Array.from({ length: QUART_PAN_PEOPLE }, (_, i) => i);
  protected readonly trayPeople = Array.from({ length: FULL_TRAY_PEOPLE }, (_, i) => i);
  // Bibimbap toppings across the tray, as left edges of equal stripes
  protected readonly stripes = [
    { x: 10, tone: 'fill-bap-carrot' },
    { x: 32.5, tone: 'fill-bap-greens' },
    { x: 55, tone: 'fill-kitchen-wood' },
    { x: 77.5, tone: 'fill-mascot-skin' },
    { x: 100, tone: 'fill-bap-carrot' },
    { x: 122.5, tone: 'fill-bap-greens' },
    { x: 145, tone: 'fill-kitchen-wood' },
    { x: 167.5, tone: 'fill-mascot-skin' },
  ];

  // Three short strokes inside the stripe starting at x
  protected shreds(x: number): string {
    return `M${x + 5} 17l11 4M${x + 7} 44l9-4M${x + 6} 51l10 1`;
  }

  // The tray's people follow on from the quart pan's
  protected personDelay(index: number): number {
    return PEOPLE_START_MS + index * PERSON_STEP_MS;
  }
}
