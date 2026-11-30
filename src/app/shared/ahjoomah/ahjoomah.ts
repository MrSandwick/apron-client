import { Component, booleanAttribute, computed, input } from '@angular/core';
import { AhjoomahFigure } from './ahjoomah-figure';

// Expression: calm closed eyes (as in the logo), the wide-eyed starry surprise, or that
// surprise playing its closing animation before the host returns to calm
export type AhjoomahMood = 'calm' | 'wow' | 'wow-out';

// Chibi Ahjoomah in a hanbok, offering a bowl of bibimbap. Pure inline SVG so it prerenders and
// so motion code can target her parts through data-part hooks (head, eyes, arms, hands, plate,
// body, skirt, hairpin). The component itself is static; animation is layered on by its host.
@Component({
  selector: 'app-ahjoomah',
  imports: [AhjoomahFigure],
  templateUrl: './ahjoomah.html',
  host: { class: 'block' },
})
export class Ahjoomah {
  readonly mood = input<AhjoomahMood>('calm');
  // Lets motion code open her calm eyes (animateMascot with eyes on)
  readonly eyesCanOpen = input(false, { transform: booleanAttribute });
  // Decorative copies (next to visible brand text) are hidden from assistive tech
  readonly decorative = input(false, { transform: booleanAttribute });
  readonly label = input('Ahjoomah in a white and red hanbok, holding a bowl of bibimbap');

  readonly ariaLabel = computed(() => (this.decorative() ? null : this.label()));
}
