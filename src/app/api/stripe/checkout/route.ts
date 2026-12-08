import { NextResponse } from "next/server";
import { z } from "zod";
import { BILLING_PLANS, getStripeClient } from "@/lib/stripe";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  plan: z.enum(["starter", "pro"]),
  email: z.string().email().optional(),
  userId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan selection. Choose 'starter' or 'pro'." },
        { status: 400 }
      );
    }

    const stripe = getStripeClient();
    const planConfig = BILLING_PLANS[parsed.data.plan];
    const priceId = process.env[planConfig.priceEnvKey];

    if (!stripe || !priceId) {
      return NextResponse.json(
        {
          error: `Stripe is not configured yet. Set STRIPE_SECRET_KEY and ${planConfig.priceEnvKey} in .env.local to enable live $${planConfig.priceMonthly}/mo checkout.`,
        },
        { status: 503 }
      );
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      request.headers.get("origin") ||
      "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      customer_email: parsed.data.email,
      allow_promotion_codes: true,
      metadata: {
        plan: planConfig.id,
        userId: parsed.data.userId || "",
      },
      subscription_data: {
        metadata: {
          plan: planConfig.id,
          userId: parsed.data.userId || "",
        },
      },
      success_url: `${appUrl}/?checkout=success&plan=${planConfig.id}`,
      cancel_url: `${appUrl}/?checkout=cancelled#pricing`,
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("[POST /api/stripe/checkout] error:", err);
    return NextResponse.json(
      { error: "Could not create Stripe checkout session." },
      { status: 500 }
    );
  }
}
