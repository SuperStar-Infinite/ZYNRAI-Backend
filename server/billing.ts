import Stripe from "stripe";
import { db } from "./db";
import { 
  subscription_plans, 
  restaurant_subscriptions, 
  usage_charges
} from "@shared/schema";
import { eq, and, gte, lte } from "drizzle-orm";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-07-30.basil",
});

export interface BillingService {
  // Subscription management
  createCustomer(restaurantId: string, email: string, name: string): Promise<string>;
  createSubscription(customerId: string, planId: string): Promise<{ subscriptionId: string; clientSecret?: string }>;
  updateSubscription(subscriptionId: string, newPlanId: string): Promise<void>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  
  // Usage tracking
  recordUsage(restaurantId: string, usageType: 'phone_calls' | 'ai_requests', quantity: number): Promise<void>;
  calculateUsageCharges(restaurantId: string, periodStart: Date, periodEnd: Date): Promise<number>;
  
  // Invoice management
  getInvoices(customerId: string): Promise<Stripe.Invoice[]>;
  getUpcomingInvoice(customerId: string): Promise<Stripe.UpcomingInvoice | null>;
}

export class StripeBillingService implements BillingService {
  async createCustomer(restaurantId: string, email: string, name: string): Promise<string> {
    const customer = await stripe.customers.create({
      email,
      name,
      metadata: {
        restaurant_id: restaurantId,
      },
    });
    
    return customer.id;
  }

  async createSubscription(customerId: string, planId: string): Promise<{ subscriptionId: string; clientSecret?: string }> {
    // Get plan details from database
    const [plan] = await db.select().from(subscription_plans).where(eq(subscription_plans.id, planId));
    
    if (!plan) {
      throw new Error(`Plan ${planId} not found`);
    }

    // Create Stripe price if it doesn't exist
    const priceId = await this.getOrCreateStripePrice(plan);
    
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{
        price: priceId,
      }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    });

    const invoice = subscription.latest_invoice as Stripe.Invoice;
    const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent;

    return {
      subscriptionId: subscription.id,
      clientSecret: paymentIntent.client_secret || undefined,
    };
  }

  async updateSubscription(subscriptionId: string, newPlanId: string): Promise<void> {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const [plan] = await db.select().from(subscription_plans).where(eq(subscription_plans.id, newPlanId));
    
    if (!plan) {
      throw new Error(`Plan ${newPlanId} not found`);
    }

    const priceId = await this.getOrCreateStripePrice(plan);

    await stripe.subscriptions.update(subscriptionId, {
      items: [{
        id: subscription.items.data[0].id,
        price: priceId,
      }],
      proration_behavior: 'create_prorations',
    });
  }

  async cancelSubscription(subscriptionId: string): Promise<void> {
    await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });
  }

  async recordUsage(restaurantId: string, usageType: 'phone_calls' | 'ai_requests', quantity: number): Promise<void> {
    // Get current subscription
    const [subscription] = await db
      .select()
      .from(restaurant_subscriptions)
      .where(
        and(
          eq(restaurant_subscriptions.restaurant_id, restaurantId),
          eq(restaurant_subscriptions.status, 'active')
        )
      );

    if (!subscription) {
      return; // No active subscription, can't record usage
    }

    // Check if usage exceeds plan limits
    const [plan] = await db.select().from(subscription_plans).where(eq(subscription_plans.id, subscription.plan_id!));
    
    if (!plan) {
      return;
    }

    const limits = plan.limits as any;
    const limit = limits[usageType] || 0;

    // Get current usage for this period
    const currentUsage = await this.getCurrentPeriodUsage(restaurantId, usageType, subscription);

    if (currentUsage + quantity > limit) {
      // Usage exceeds plan limit - create overage charge
      const overageQuantity = (currentUsage + quantity) - limit;
      const unitPrice = this.getOveragePrice(usageType);

      await db.insert(usage_charges).values({
        restaurant_id: restaurantId,
        subscription_id: subscription.id,
        charge_type: usageType,
        quantity: overageQuantity,
        unit_price_cents: unitPrice,
        total_amount_cents: overageQuantity * unitPrice,
        billing_period_start: subscription.current_period_start!,
        billing_period_end: subscription.current_period_end!,
      });

      // Create Stripe usage record for metered billing
      await this.createStripeUsageRecord(subscription.stripe_subscription_id!, usageType, overageQuantity);
    }
  }

  async calculateUsageCharges(restaurantId: string, periodStart: Date, periodEnd: Date): Promise<number> {
    const charges = await db
      .select()
      .from(usage_charges)
      .where(
        and(
          eq(usage_charges.restaurant_id, restaurantId),
          gte(usage_charges.billing_period_start, periodStart),
          lte(usage_charges.billing_period_end, periodEnd)
        )
      );

    return charges.reduce((total, charge) => total + charge.total_amount_cents, 0);
  }

  async getInvoices(customerId: string): Promise<Stripe.Invoice[]> {
    const invoices = await stripe.invoices.list({
      customer: customerId,
      limit: 100,
    });

    return invoices.data;
  }

  async getUpcomingInvoice(customerId: string): Promise<Stripe.UpcomingInvoice | null> {
    try {
      return await stripe.invoices.retrieveUpcoming({
        customer: customerId,
      });
    } catch (error) {
      // No upcoming invoice
      return null;
    }
  }

  // Private helper methods

  private async getOrCreateStripePrice(plan: any): Promise<string> {
    // Try to find existing price
    const prices = await stripe.prices.list({
      product: `plan_${plan.id}`,
      active: true,
    });

    if (prices.data.length > 0) {
      return prices.data[0].id;
    }

    // Create product first
    const product = await stripe.products.create({
      id: `plan_${plan.id}`,
      name: plan.name,
      description: plan.description,
    });

    // Create price
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: plan.monthly_price_cents,
      currency: 'usd',
      recurring: {
        interval: 'month',
      },
    });

    return price.id;
  }

  private async getCurrentPeriodUsage(
    restaurantId: string, 
    usageType: string, 
    subscription: any
  ): Promise<number> {
    // This would typically query your usage tracking system
    // For now, we'll query the usage_charges table
    const charges = await db
      .select()
      .from(usage_charges)
      .where(
        and(
          eq(usage_charges.restaurant_id, restaurantId),
          eq(usage_charges.charge_type, usageType),
          eq(usage_charges.subscription_id, subscription.id)
        )
      );

    return charges.reduce((total, charge) => total + charge.quantity, 0);
  }

  private getOveragePrice(usageType: 'phone_calls' | 'ai_requests'): number {
    // Overage pricing in cents
    const pricing = {
      phone_calls: 50, // $0.50 per additional call
      ai_requests: 10, // $0.10 per additional AI request
    };

    return pricing[usageType];
  }

  private async createStripeUsageRecord(subscriptionId: string, usageType: string, quantity: number): Promise<void> {
    // Get subscription items for metered billing
    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['items'],
    });

    // Find the usage-based item (if you have metered billing items)
    // This is a simplified version - you'd typically have separate line items for overages
    // For now, we'll just log the usage
    console.log(`Recording ${quantity} ${usageType} usage for subscription ${subscriptionId}`);
  }
}

// Initialize the billing service
export const billingService = new StripeBillingService();

// Webhook handling for Stripe events
export async function handleStripeWebhook(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      await handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
      break;
      
    case 'customer.subscription.deleted':
      await handleSubscriptionCancellation(event.data.object as Stripe.Subscription);
      break;
      
    case 'invoice.payment_succeeded':
      await handlePaymentSuccess(event.data.object as Stripe.Invoice);
      break;
      
    case 'invoice.payment_failed':
      await handlePaymentFailure(event.data.object as Stripe.Invoice);
      break;
      
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}

async function handleSubscriptionUpdate(subscription: Stripe.Subscription): Promise<void> {
  const customerId = subscription.customer as string;
  
  // Find restaurant by customer ID
  const [restaurantSub] = await db
    .select()
    .from(restaurant_subscriptions)
    .where(eq(restaurant_subscriptions.stripe_customer_id, customerId));

  if (restaurantSub) {
    await db
      .update(restaurant_subscriptions)
      .set({
        status: subscription.status,
        current_period_start: new Date(subscription.current_period_start * 1000),
        current_period_end: new Date(subscription.current_period_end * 1000),
        cancel_at_period_end: subscription.cancel_at_period_end,
        updated_at: new Date(),
      })
      .where(eq(restaurant_subscriptions.id, restaurantSub.id));
  }
}

async function handleSubscriptionCancellation(subscription: Stripe.Subscription): Promise<void> {
  const customerId = subscription.customer as string;
  
  const [restaurantSub] = await db
    .select()
    .from(restaurant_subscriptions)
    .where(eq(restaurant_subscriptions.stripe_customer_id, customerId));

  if (restaurantSub) {
    await db
      .update(restaurant_subscriptions)
      .set({
        status: 'canceled',
        updated_at: new Date(),
      })
      .where(eq(restaurant_subscriptions.id, restaurantSub.id));
  }
}

async function handlePaymentSuccess(invoice: Stripe.Invoice): Promise<void> {
  // Update any pending usage charges with the invoice ID
  const customerId = invoice.customer as string;
  
  const [restaurantSub] = await db
    .select()
    .from(restaurant_subscriptions)
    .where(eq(restaurant_subscriptions.stripe_customer_id, customerId));

  if (restaurantSub) {
    await db
      .update(usage_charges)
      .set({
        stripe_invoice_id: invoice.id,
      })
      .where(
        and(
          eq(usage_charges.subscription_id, restaurantSub.id),
          eq(usage_charges.stripe_invoice_id, null)
        )
      );
  }
}

async function handlePaymentFailure(invoice: Stripe.Invoice): Promise<void> {
  // Handle failed payment - send notifications, update status, etc.
  console.log(`Payment failed for invoice ${invoice.id}`);
}