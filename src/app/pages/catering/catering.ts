import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandEmblem } from '../../shared/brand/brand-emblem';
import { formatAmount } from '../../shared/format/price';
import { Reveal } from '../../shared/reveal';
import {
  CATERING_CONTACT,
  CATERING_INTRO,
  CATERING_SECTIONS,
  DELIVERY_FEES,
  DELIVERY_PERCENT,
  FREE_OF_CHARGE,
  NOTICE,
  NOTICE_COPY,
} from './catering.data';

// Catering page: a static price list with delivery fees and contact links, no ordering
@Component({
  selector: 'app-catering',
  imports: [RouterLink, Reveal, BrandEmblem],
  templateUrl: './catering.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CateringPage {
  protected readonly sections = CATERING_SECTIONS;
  protected readonly deliveryFees = DELIVERY_FEES;
  protected readonly deliveryPercent = DELIVERY_PERCENT;
  protected readonly notice = NOTICE;
  protected readonly contact = CATERING_CONTACT;
  protected readonly intro = CATERING_INTRO;
  protected readonly noticeCopy = NOTICE_COPY;
  protected readonly freeOfCharge = FREE_OF_CHARGE;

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
