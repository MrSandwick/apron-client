import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PanKind } from '../catering.data';

// Cold food and lidded pans give off no steam
const NO_STEAM: readonly PanKind[] = ['banchan', 'kimchi', 'stack'];

// A foil catering pan holding one section's food, drawn flat with ink outlines. Each [data-fill]
// group drops into place while an ancestor with appInView goes from armed to in, so the pan fills
// as it scrolls into view; the default markup is the filled pan. Pure inline SVG, so it prerenders.
@Component({
  selector: 'app-pan-art',
  templateUrl: './pan-art.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true', 'data-testid': 'pan-art' },
})
export class PanArt {
  readonly kind = input.required<PanKind>();
  // 'drop' lands the stacked pans on first paint (the hero); 'fill' follows the parent's state
  readonly entrance = input<'fill' | 'drop'>('fill');

  protected readonly steaming = computed(() => !NO_STEAM.includes(this.kind()));

  // Shared motion of every fill group
  protected readonly fill =
    'transition-[opacity,translate] duration-[400ms] ease-spring armed:-translate-y-2.5 armed:opacity-0';

  // Where each repeated piece of food sits, as SVG transforms, farthest first
  protected readonly mandu = ['translate(98 44)', 'translate(120 48)', 'translate(103 53)'];
  protected readonly tofu = [
    'translate(88 41)',
    'translate(60 45)',
    'translate(106 47)',
    'translate(78 50)',
  ];
  protected readonly strips = [
    { at: 'translate(46 45) rotate(-9)', tone: 'fill-kitchen-wood' },
    { at: 'translate(72 42) rotate(11)', tone: 'fill-kitchen-wood-dark' },
    { at: 'translate(100 43) rotate(-5)', tone: 'fill-kitchen-wood' },
    { at: 'translate(119 49) rotate(14)', tone: 'fill-kitchen-wood-dark' },
    { at: 'translate(41 54) rotate(7)', tone: 'fill-kitchen-wood-dark' },
    { at: 'translate(62 51) rotate(-12)', tone: 'fill-kitchen-wood' },
    { at: 'translate(87 52) rotate(6)', tone: 'fill-kitchen-wood-dark' },
    { at: 'translate(110 55) rotate(-4)', tone: 'fill-kitchen-wood' },
  ];
  protected readonly leaves = [
    'translate(38 50) rotate(-8)',
    'translate(63 47) rotate(7)',
    'translate(84 53) rotate(-4)',
    'translate(30 59) rotate(5)',
    'translate(57 58) rotate(-6)',
  ];

  // Fried rice eggs in a 3 by 3 grid, back row first so nearer eggs overlap farther ones
  protected readonly eggs = [
    { x: 54, y: 44 },
    { x: 80, y: 43 },
    { x: 106, y: 44 },
    { x: 50, y: 49.5 },
    { x: 80, y: 49 },
    { x: 110, y: 49.5 },
    { x: 45, y: 55 },
    { x: 80, y: 55 },
    { x: 115, y: 55 },
  ];

  // Lidded pans of the stack, bottom first so each upper pan sits on the one below
  protected readonly stack = [
    { x: 80, y: 89 },
    { x: 83, y: 68 },
    { x: 78, y: 47 },
  ];
}
