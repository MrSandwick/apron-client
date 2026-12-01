import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CATERING_SECTIONS } from './catering.data';
import { CateringCta } from './cta/catering-cta';
import { CateringHero } from './hero/catering-hero';
import { CateringInfo } from './info/catering-info';
import { CateringNav } from './nav/catering-nav';
import { CateringSectionPanel } from './section/catering-section';
import { CateringSteps } from './steps/catering-steps';

// Catering page: a static price list with delivery fees and contact links, no ordering
@Component({
  selector: 'app-catering',
  imports: [
    CateringHero,
    CateringSteps,
    CateringNav,
    CateringSectionPanel,
    CateringInfo,
    CateringCta,
  ],
  templateUrl: './catering.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CateringPage {
  protected readonly sections = CATERING_SECTIONS;
}
