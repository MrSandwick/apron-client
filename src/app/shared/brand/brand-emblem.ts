import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';
import { AhjoomahFigure } from '../ahjoomah/ahjoomah-figure';

// Gives each instance its own arc ids, so curved text never follows another emblem's path
let nextId = 0;

// The full restaurant emblem: Korean name, hanbok girl, English name and tagline on a brush disc.
// Pure inline SVG so it prerenders.
@Component({
  selector: 'app-brand-emblem',
  imports: [AhjoomahFigure],
  templateUrl: './brand-emblem.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class BrandEmblem {
  // Decorative copies (next to visible brand text) are hidden from assistive tech
  readonly decorative = input(false, { transform: booleanAttribute });
  readonly label = input("Ahjoomah's Apron, Well-Being Korean Dining");

  protected readonly topArcId = `emblem-${nextId}-top`;
  protected readonly bottomArcId = `emblem-${nextId++}-bottom`;
  protected readonly ariaLabel = computed(() => (this.decorative() ? null : this.label()));
}
