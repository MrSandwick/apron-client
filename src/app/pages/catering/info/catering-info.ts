import { ChangeDetectionStrategy, Component } from '@angular/core';
import { formatAmount } from '../../../shared/format/price';
import { InView } from '../../../shared/in-view';
import { OnScreen } from '../../../shared/on-screen';
import {
  DELIVERY_FEES,
  DELIVERY_PERCENT,
  FREE_OF_CHARGE,
  KEPT_HOT,
  NOTICE,
} from '../catering.data';
import { DeliveryRoute } from './delivery-route';
import { PanSizes } from './pan-sizes';

// Good to know: pan sizes, lead times, free tableware, how food stays hot and the delivery fees,
// each as a card with a picture. Cards rise as they scroll in.
@Component({
  selector: 'app-catering-info',
  imports: [InView, OnScreen, PanSizes, DeliveryRoute],
  templateUrl: './catering-info.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class CateringInfo {
  protected readonly deliveryFees = DELIVERY_FEES;
  protected readonly deliveryPercent = DELIVERY_PERCENT;
  protected readonly notice = NOTICE;
  protected readonly freeOfCharge = FREE_OF_CHARGE;
  protected readonly keptHot = KEPT_HOT;

  // Shared surface and entrance of every card
  protected readonly card =
    'h-full rounded-3xl bg-dusk-card p-5 shadow-[0_24px_50px_-28px_rgba(26,26,46,0.7)] transition-[opacity,translate] duration-600 ease-print armed:translate-y-6 armed:opacity-0 sm:p-6';

  protected price(minor: number): string {
    return formatAmount(minor, 'USD');
  }
}
