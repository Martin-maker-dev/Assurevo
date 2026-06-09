import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
} from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { StripeService } from './stripe.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

@Controller('stripe')
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @Post('checkout')
  createCheckout(
    @Body() dto: CreateCheckoutDto,
    @Headers('origin') origin: string,
  ) {
    return this.stripeService.createCheckoutSession(dto, origin ?? '');
  }

  @Post('portal')
  createPortal(
    @CurrentUser() user: AuthUser,
    @Headers('origin') origin: string,
  ) {
    return this.stripeService.createPortalSession(user.id, origin ?? '');
  }

  @Post('billing-overview')
  getBillingOverview(@CurrentUser() user: AuthUser) {
    return this.stripeService.getBillingOverview(user.id);
  }

  @Public()
  @Post('webhook')
  handleWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      return { error: 'No stripe-signature header' };
    }
    return this.stripeService.handleWebhook(req.rawBody!, signature);
  }
}
