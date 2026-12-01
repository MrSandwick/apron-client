import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CATERING_CONTACT, CATERING_INTRO, NOTICE_COPY } from '../catering.data';
import { CateringScene } from './catering-scene';

// Catering header on golden sky: the title, intro, notice and contact links beside the banquet
// scene. The copy is never animated, so it reads and works from the first paint.
@Component({
  selector: 'app-catering-hero',
  imports: [CateringScene],
  templateUrl: './catering-hero.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class CateringHero {
  protected readonly contact = CATERING_CONTACT;
  protected readonly intro = CATERING_INTRO;
  protected readonly noticeCopy = NOTICE_COPY;
}
