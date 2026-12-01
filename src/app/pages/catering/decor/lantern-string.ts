import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

// The wire runs this far (in % of the width) past both sides of its box
const OVERHANG = 4;
// Control-point depth of the wire's curve, in % of the box height; the middle sags half of it
const SAG = 100;
// Time between neighbouring lanterns starting their sway, so they never swing in step
const SWAY_STEP_MS = 600;

// A string of paper lanterns sagging across the box its host sizes. The wire stretches with the
// width while the lanterns keep their shape, hung at points computed on the same curve. The wire
// takes the host's text colour. Decoration only, and pure markup, so it prerenders.
@Component({
  selector: 'app-lantern-string',
  templateUrl: './lantern-string.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pointer-events-none block',
    'aria-hidden': 'true',
    'data-testid': 'lantern-string',
  },
})
export class LanternString {
  readonly count = input.required<number>();

  protected readonly wire = `M${-OVERHANG} 0Q50 ${SAG} ${100 + OVERHANG} 0`;

  // Evenly spaced hanging points, in % of the box
  protected readonly lanterns = computed(() => {
    const count = this.count();
    return Array.from({ length: count }, (_, i) => {
      // Inset a little from the ends, where the wire is leaving the box
      const t = (i + 0.75) / (count + 0.5);
      return {
        x: -OVERHANG + (100 + 2 * OVERHANG) * t,
        y: 2 * t * (1 - t) * SAG,
        delay: i * SWAY_STEP_MS,
      };
    });
  });
}
