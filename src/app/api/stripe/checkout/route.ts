import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { SPRINT_PLANS, getStripeClient } from "@/lib/stripe";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  plan: z.enum(["sprint_a", "sprint_b"]),
  email: z.string().trim().email().optional(),
  domain: z.string().trim().max(253).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Invalid sprint selection. Choose 'sprint_a' or 'sprint_b' (with a valid optional email).",
        },
        { status: 400 }
      );
    }

    const stripe = getStripeClient();
    const planConfig = SPRINT_PLANS[parsed.data.plan];

    if (!stripe) {
      return NextResponse.json(
        {
          error:
            "Stripe is not configured yet. Set STRIPE_SECRET_KEY in .env.local to enable live 50% deposit checkout.",
        },
        { status: 503 }
      );
    }

    const priceId = process.env[planConfig.priceEnvKey]?.trim();
    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId
      ? {
          price: priceId,
          quantity: 1,
        }
      : {
          price_data: {
            currency: "usd",
            unit_amount: planConfig.depositPrice * 100,
            product_data: {
              name: `${planConfig.name} (50% Deposit)`,
              description: `50% upfront deposit ($${planConfig.depositPrice}). Remaining 50% invoiced upon final PR/deliverable handoff.`,
            },
          },
          quantity: 1,
        };

    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL || "https://citemerge.vercel.app"
    )
      .trim()
      .replace(/\/+$/, "");

    const metadata: Record<string, string> = {
      plan: planConfig.id,
      domain: parsed.data.domain || "",
      totalPrice: String(planConfig.totalPrice),
      depositPrice: String(planConfig.depositPrice),
    };

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [lineItem],
      customer_email: parsed.data.email,
      allow_promotion_codes: true,
      metadata,
      payment_intent_data: {
        metadata,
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
