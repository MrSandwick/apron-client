import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatAmount } from '../../../shared/format/price';
import { InView } from '../../../shared/in-view';
import { OnScreen } from '../../../shared/on-screen';
import { CateringSection } from '../catering.data';
import { PanArt } from '../pan-art/pan-art';

// Delay before a panel's first row appears, the step between rows, and the last row that adds
// to it (long lists then finish together instead of trailing on)
const ROW_BASE_MS = 200;
const ROW_STEP_MS = 50;
const ROW_STEPS_MAX = 9;
// A price stamps in just after its row
const STAMP_LAG_MS = 120;

// One price list: a heading band with its foil pan set on top, then the priced items. As each
// part scrolls into view the pan fills and the rows cascade in; the default markup is the
// finished list.
@Component({
  selector: 'app-catering-section',
  imports: [InView, OnScreen, PanArt],
  templateUrl: './catering-section.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // No box of its own, so the section's negative top margin acts directly in the page flow
  host: { class: 'contents' },
})
export class CateringSectionPanel {
  readonly section = input.required<CateringSection>();

  protected rowDelay(index: number): number {
    return ROW_BASE_MS + Math.min(index, ROW_STEPS_MAX) * ROW_STEP_MS;
  }

  protected stampDelay(index: number): number {
    return this.rowDelay(index) + STAMP_LAG_MS;
  }

  // Whole dollars print without cents; zero is never the menu's "$00" placeholder
  protected price(minor: number): string {
    return formatAmount(minor, 'USD');
  }

  // Pick-one options as one line, e.g. "Choice of beef, chicken or tofu"
  protected choiceLine(choices: readonly string[]): string {
    const names = choices.map((choice) => choice.toLowerCase());
    const last = names.pop();
    return `Choice of ${names.length > 0 ? `${names.join(', ')} or ` : ''}${last}`;
  }
}
