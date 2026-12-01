import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AhjoomahPeek } from '../../../shared/ahjoomah/ahjoomah-peek';
import { OnScreen } from '../../../shared/on-screen';
import { Reveal } from '../../../shared/reveal';
import { CATERING_CONTACT, MAIL_PROMPTS } from '../catering.data';
import { LanternString } from '../decor/lantern-string';
import { PanArt } from '../pan-art/pan-art';

// Closing call to action: an order ticket under lanterns, with Ahjoomah peeking over it. What to
// tell us on the left, the call and email stub on the right.
@Component({
  selector: 'app-catering-cta',
  imports: [AhjoomahPeek, LanternString, OnScreen, PanArt, Reveal],
  templateUrl: './catering-cta.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class CateringCta {
  protected readonly contact = CATERING_CONTACT;
  protected readonly prompts = MAIL_PROMPTS;
}
