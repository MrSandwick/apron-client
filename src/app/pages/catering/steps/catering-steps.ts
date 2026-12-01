import { ChangeDetectionStrategy, Component } from '@angular/core';
import { InView } from '../../../shared/in-view';
import { OnScreen } from '../../../shared/on-screen';
import { CATERING_STEPS } from '../catering.data';

// Gap between neighbouring cards arriving, and how long after its card a stamp lands
const CARD_STEP_MS = 150;
const STAMP_LAG_MS = 200;

// How catering works: three numbered cards joined by a dashed line. Each rises as it scrolls in,
// its number stamps down and the notice clock winds forward; the default markup is the end state.
@Component({
  selector: 'app-catering-steps',
  imports: [InView, OnScreen],
  templateUrl: './catering-steps.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class CateringSteps {
  protected readonly steps = CATERING_STEPS;

  protected cardDelay(index: number): number {
    return index * CARD_STEP_MS;
  }

  protected stampDelay(index: number): number {
    return this.cardDelay(index) + STAMP_LAG_MS;
  }
}
