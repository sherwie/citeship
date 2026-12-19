import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

function resolvePlanFromPriceId(
  priceId: string | undefined
): "sprint_a" | "sprint_b" | "starter" | "pro" | "free" {
  if (!priceId) return "free";
  if (priceId === process.env.STRIPE_PRICE_SPRINT_B) return "sprint_b";
  if (priceId === process.env.STRIPE_PRICE_SPRINT_A) return "sprint_a";
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_STARTER) return "starter";
  return "starter";
}

export async function POST(request: Request) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook environment variables are not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    console.error("[Stripe Webhook] signature verification failed:", err);
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;
        const rawPlan = session.metadata?.plan;
        const email =
          session.customer_details?.email || session.customer_email || null;
        const userId = session.metadata?.userId || null;
        const domain = session.metadata?.domain || null;

        const isSprintDeposit =
          session.mode === "payment" ||
          rawPlan === "sprint_a" ||
          rawPlan === "sprint_b";

        if (isSprintDeposit) {
          const sprintPlan: "sprint_a" | "sprint_b" =
            rawPlan === "sprint_b" ? "sprint_b" : "sprint_a";

          console.info("[Stripe Webhook] sprint deposit received:", {
            sessionId: session.id,
            plan: sprintPlan,
            domain,
            email,
            totalPrice: session.metadata?.totalPrice || null,
            depositPrice: session.metadata?.depositPrice || null,
            amountTotal: session.amount_total,
            currency: session.currency,
          });

          if (supabase && (userId || email)) {
            const payload = {
              plan: sprintPlan,
              stripe_customer_id: customerId || null,
              subscription_status: "deposit_paid",
            };

            const query = userId
              ? supabase.from("profiles").update(payload).eq("id", userId)
              : supabase.from("profiles").update(payload).eq("email", email!);

            await query;
          }
        } else {
          const plan: "starter" | "pro" =
            rawPlan === "pro" ? "pro" : "starter";

          if (supabase && (userId || email)) {
            const payload = {
              plan,
              stripe_customer_id: customerId || null,
              stripe_subscription_id: subscriptionId || null,
              subscription_status: "active",
            };

            const query = userId
              ? supabase.from("profiles").update(payload).eq("id", userId)
              : supabase.from("profiles").update(payload).eq("email", email!);

            await query;
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id;
        const priceId = subscription.items.data[0]?.price?.id;
        const plan =
          subscription.status === "active" || subscription.status === "trialing"
            ? resolvePlanFromPriceId(priceId)
            : "free";
        const periodEnd = subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000).toISOString()
          : null;

        if (supabase && customerId) {
          await supabase
            .from("profiles")
            .update({
              plan,
              stripe_subscription_id: subscription.id,
              subscription_status: subscription.status,
              current_period_end: periodEnd,
            })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id;

        if (supabase && customerId) {
          await supabase
            .from("profiles")
            .update({
              plan: "free",
              subscription_status: "canceled",
            })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Stripe Webhook] handler error:", err);
    return NextResponse.json(
      { error: "Webhook handler error." },
      { status: 500 }
    );
  }
}
