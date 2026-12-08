import Stripe from "stripe";

export type BillingPlanId = "starter" | "pro";

export interface PlanConfig {
  id: BillingPlanId;
  name: string;
  priceMonthly: number;
  priceEnvKey: "STRIPE_PRICE_STARTER" | "STRIPE_PRICE_PRO";
  description: string;
  features: string[];
}

export const BILLING_PLANS: Record<BillingPlanId, PlanConfig> = {
  starter: {
    id: "starter",
    name: "Starter",
    priceMonthly: 49,
    priceEnvKey: "STRIPE_PRICE_STARTER",
    description: "For solo founders and indie SaaS shipping their first AI visibility fixes.",
    features: [
      "1-Click GitHub PR Engine (up to 5 repos)",
      "Weekly buyer-intent prompt monitoring",
      "Auto-generated llms.txt & JSON-LD schema",
      "AI crawler hit analytics (GPTBot, PerplexityBot, ClaudeBot)",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro Growth",
    priceMonthly: 129,
    priceEnvKey: "STRIPE_PRICE_PRO",
    description: "For growth teams capturing high-intent ChatGPT & Perplexity recommendations.",
    features: [
      "Unlimited GitHub repos & 1-Click GEO PRs",
      "Daily AI search tracking across 50+ prompts",
      "Automated competitor comparison page generator",
      "Reddit & YouTube citation velocity alerts",
      "Priority founder support",
    ],
  },
};

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;

  if (!stripeInstance) {
    stripeInstance = new Stripe(secretKey, {
      typescript: true,
    });
  }
  return stripeInstance;
}
