import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const StripeLib = require('stripe');
import { SupabaseService } from '../../common/supabase/supabase.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

// Use any for the Stripe instance to avoid version-specific type issues
type StripeInstance = any;

@Injectable()
export class StripeService {
  private stripe: StripeInstance | null;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    const key = (config.get<string>('STRIPE_SECRET_KEY') ?? '').trim();
    this.stripe = key
      ? new StripeLib(key, { apiVersion: '2023-10-16' })
      : null;
  }

  private requireStripe(): StripeInstance {
    if (!this.stripe) {
      throw new ServiceUnavailableException(
        'Stripe is not configured. Set STRIPE_SECRET_KEY in assurevo-backend/.env (Dashboard → Developers → API keys, use a secret key such as sk_test_...).',
      );
    }
    return this.stripe;
  }

  async createCheckoutSession(dto: CreateCheckoutDto, origin: string) {
    const stripe = this.requireStripe();
    const { userId, email } = dto;

    const customers = await stripe.customers.list({ email, limit: 1 });
    let customerId: string;

    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        email,
        metadata: { supabase_user_id: userId },
      });
      customerId = customer.id;
    }

    const priceId =
      this.config.get<string>('PRICE_ID_MANDATAIRE_PLAN') ||
      'price_1SfV3bDd5UFNZxGsfyIUaCwW';

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: `${origin}/settings?tab=subscription&success=true`,
      cancel_url: `${origin}/abonnement?canceled=true`,
      allow_promotion_codes: true,
      metadata: { supabase_user_id: userId },
      subscription_data: { metadata: { supabase_user_id: userId } },
    });

    return { sessionId: session.id, url: session.url };
  }

  async createPortalSession(userId: string, origin: string) {
    const stripe = this.requireStripe();
    const { data: subscription, error } = await this.supabase.admin
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!subscription?.stripe_customer_id) {
      throw new InternalServerErrorException('No active subscription found');
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripe_customer_id,
      return_url: `${origin}/parametres?tab=subscription`,
    });

    return { url: session.url };
  }

  async getBillingOverview(userId: string) {
    const stripe = this.requireStripe();
    const { data: dbSub, error: subError } = await this.supabase.admin
      .from('subscriptions')
      .select(
        'stripe_customer_id, stripe_subscription_id, status, cancel_at_period_end, current_period_start, current_period_end',
      )
      .eq('user_id', userId)
      .maybeSingle();

    if (subError) throw new InternalServerErrorException(subError.message);

    const empty = {
      hasBillingData: false,
      subscription: {
        id: dbSub?.stripe_subscription_id ?? null,
        status: dbSub?.status ?? null,
        cancelAtPeriodEnd: Boolean(dbSub?.cancel_at_period_end),
        currentPeriodStart: dbSub?.current_period_start ?? null,
        currentPeriodEnd: dbSub?.current_period_end ?? null,
      },
      plan: { productName: null, amount: null, currency: null, interval: null, quantity: null },
      paymentMethod: { brand: null, last4: null, expMonth: null, expYear: null },
      invoices: [],
    };

    if (!dbSub?.stripe_customer_id) return empty;

    let stripeSub: any = null;
    if (dbSub.stripe_subscription_id) {
      stripeSub = await stripe.subscriptions.retrieve(
        dbSub.stripe_subscription_id,
        { expand: ['items.data.price.product', 'default_payment_method'] },
      );
    }

    const invoices = await stripe.invoices.list({
      customer: dbSub.stripe_customer_id,
      limit: 24,
    });

    const defaultPM = stripeSub?.default_payment_method;
    const pm =
      typeof defaultPM === 'object' && defaultPM?.type === 'card'
        ? defaultPM
        : null;

    const firstItem = stripeSub?.items.data?.[0];
    const price = firstItem?.price ?? null;
    const product =
      price?.product && typeof price.product === 'object'
        ? (price.product as any)
        : null;

    return {
      hasBillingData: true,
      subscription: {
        id: stripeSub?.id ?? dbSub.stripe_subscription_id ?? null,
        status: stripeSub?.status ?? dbSub?.status ?? null,
        cancelAtPeriodEnd: Boolean(
          stripeSub?.cancel_at_period_end ?? dbSub?.cancel_at_period_end,
        ),
        currentPeriodStart: stripeSub?.current_period_start
          ? new Date(stripeSub.current_period_start * 1000).toISOString()
          : dbSub?.current_period_start ?? null,
        currentPeriodEnd: stripeSub?.current_period_end
          ? new Date(stripeSub.current_period_end * 1000).toISOString()
          : dbSub?.current_period_end ?? null,
      },
      plan: {
        productName: product?.name ?? null,
        amount: price?.unit_amount ?? null,
        currency: price?.currency ?? null,
        interval: (price?.recurring as any)?.interval ?? null,
        quantity: firstItem?.quantity ?? null,
      },
      paymentMethod: {
        brand: (pm as any)?.card?.brand ?? null,
        last4: (pm as any)?.card?.last4 ?? null,
        expMonth: (pm as any)?.card?.exp_month ?? null,
        expYear: (pm as any)?.card?.exp_year ?? null,
      },
      invoices: invoices.data.map((inv) => ({
        id: inv.id,
        number: inv.number ?? null,
        created: new Date(inv.created * 1000).toISOString(),
        status: inv.status ?? null,
        total: inv.total ?? null,
        amountPaid: inv.amount_paid ?? null,
        currency: inv.currency ?? null,
        hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
        invoicePdf: inv.invoice_pdf ?? null,
      })),
    };
  }

  async handleWebhook(rawBody: Buffer, signature: string) {
    const stripe = this.requireStripe();
    const webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret) throw new Error('STRIPE_WEBHOOK_SECRET not configured');

    let event: any;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err: any) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }

    const supabase = this.supabase.admin;

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as any;
        const userId = subscription.metadata.supabase_user_id;
        if (!userId) break;
        if (subscription.status === 'incomplete') break;

        let periodStart: string;
        let periodEnd: string;
        if (subscription.status === 'trialing' && subscription.trial_start && subscription.trial_end) {
          periodStart = new Date(subscription.trial_start * 1000).toISOString();
          periodEnd = new Date(subscription.trial_end * 1000).toISOString();
        } else if (subscription.current_period_start && subscription.current_period_end) {
          periodStart = new Date(subscription.current_period_start * 1000).toISOString();
          periodEnd = new Date(subscription.current_period_end * 1000).toISOString();
        } else {
          periodStart = new Date((subscription as any).start_date * 1000).toISOString();
          periodEnd = new Date((subscription as any).billing_cycle_anchor * 1000).toISOString();
        }

        let internalStatus: string;
        if (subscription.status === 'active') internalStatus = 'active';
        else if (subscription.status === 'trialing') internalStatus = 'trialing';
        else if (['canceled', 'incomplete_expired', 'unpaid'].includes(subscription.status)) internalStatus = 'canceled';
        else internalStatus = 'inactive';

        const cancelAt = subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000).toISOString()
          : null;

        const { data: existingSub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id, status, current_period_start')
          .eq('user_id', userId)
          .maybeSingle();

        const incomingCreated = new Date((subscription as any).created * 1000);
        const existingStart = existingSub?.current_period_start
          ? new Date(existingSub.current_period_start)
          : null;
        const isDifferent = existingSub?.stripe_subscription_id !== subscription.id;
        const isActive = internalStatus === 'active' || internalStatus === 'trialing';
        const existingIsActive = existingSub?.status === 'active' || existingSub?.status === 'trialing';

        const shouldSkip =
          isDifferent && !isActive && existingIsActive && existingStart && incomingCreated < existingStart;
        if (shouldSkip) break;

        if (existingIsActive && internalStatus === 'inactive' && !isDifferent) break;

        await supabase.from('subscriptions').upsert(
          {
            user_id: userId,
            stripe_customer_id: subscription.customer,
            stripe_subscription_id: subscription.id,
            status: internalStatus,
            current_period_start: periodStart,
            current_period_end: periodEnd,
            cancel_at_period_end: subscription.cancel_at_period_end || false,
            cancel_at: cancelAt,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' },
        );
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any;
        const userId = subscription.metadata.supabase_user_id;
        if (!userId) break;

        const { data: existingSub } = await supabase
          .from('subscriptions')
          .select('stripe_subscription_id, status')
          .eq('user_id', userId)
          .maybeSingle();

        if (!existingSub || existingSub.stripe_subscription_id !== subscription.id) break;

        await supabase
          .from('subscriptions')
          .update({ status: 'canceled', cancel_at_period_end: false, cancel_at: null, updated_at: new Date().toISOString() })
          .eq('user_id', userId)
          .eq('stripe_subscription_id', subscription.id);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any;
        const subId = (invoice as any).subscription;
        if (!subId) break;
        await supabase
          .from('subscriptions')
          .update({ status: 'inactive', updated_at: new Date().toISOString() })
          .eq('stripe_subscription_id', subId);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as any;
        const subId = (invoice as any).subscription as string;
        if (!subId) break;

        const sub = await stripe.subscriptions.retrieve(subId);
        const userId = sub.metadata.supabase_user_id;
        if (!userId) break;

        const periodStart = new Date(sub.current_period_start * 1000).toISOString();
        const periodEnd = new Date(sub.current_period_end * 1000).toISOString();
        const subData = {
          user_id: userId,
          stripe_customer_id: sub.customer as string,
          stripe_subscription_id: sub.id,
          status: 'active' as const,
          current_period_start: periodStart,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          cancel_at: null,
          updated_at: new Date().toISOString(),
        };

        const { data: existingSub } = await supabase.from('subscriptions').select('id').eq('user_id', userId).maybeSingle();
        if (existingSub) {
          await supabase.from('subscriptions').update(subData).eq('user_id', userId);
        } else {
          await supabase.from('subscriptions').insert(subData);
        }
        break;
      }

      case 'checkout.session.completed': {
        const session = event.data.object as any;
        if (session.mode !== 'subscription') break;

        const subId = session.subscription as string;
        const userId = session.metadata?.supabase_user_id;
        if (!subId || !userId) break;

        const sub = await stripe.subscriptions.retrieve(subId);
        const periodStart = new Date(sub.current_period_start * 1000).toISOString();
        const periodEnd = new Date(sub.current_period_end * 1000).toISOString();
        const subData = {
          user_id: userId,
          stripe_customer_id: session.customer as string,
          stripe_subscription_id: sub.id,
          status: 'active' as const,
          current_period_start: periodStart,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          cancel_at: null,
          updated_at: new Date().toISOString(),
        };

        const { data: existingSub } = await supabase.from('subscriptions').select('id').eq('user_id', userId).maybeSingle();
        if (existingSub) {
          await supabase.from('subscriptions').update(subData).eq('user_id', userId);
        } else {
          await supabase.from('subscriptions').insert(subData);
        }
        break;
      }

      default:
        console.log('Unhandled Stripe event:', event.type);
    }

    return { received: true };
  }
}

