import Stripe from "stripe";

export type SprintPlanId = "sprint_a" | "sprint_b";

export interface SprintPlanConfig {
  id: SprintPlanId;
  name: string;
  totalPrice: number;
  depositPrice: number;
  deliveryDays: number;
  priceEnvKey: "STRIPE_PRICE_SPRINT_A" | "STRIPE_PRICE_SPRINT_B";
  description: string;
  features: string[];
}

export const SPRINT_PLANS: Record<SprintPlanId, SprintPlanConfig> = {
  sprint_a: {
    id: "sprint_a",
    name: "Sprint A: AI Search (GEO) Visibility Audit + GitHub PR Implementation",
    totalPrice: 1500,
    depositPrice: 750,
    deliveryDays: 7,
    priceEnvKey: "STRIPE_PRICE_SPRINT_A",
    description:
      "Fixed-scope 7-day sprint: full AI search visibility audit plus merge-ready GitHub PRs implementing llms.txt, JSON-LD schema, AI crawler rules, and comparison pages. 50% upfront, 50% on delivery.",
    features: [
      "Full ChatGPT, Perplexity, and Claude buyer-intent citation audit",
      "Tailored public/llms.txt and robots.txt AI crawler rules",
      "SoftwareApplication & FAQPage JSON-LD schema PR",
      "Factual competitor comparison page PR for Next.js or Vite",
      "7-day delivery (50% upfront deposit, 50% on PR handoff)",
    ],
  },
  sprint_b: {
    id: "sprint_b",
    name: "Sprint B: HubSpot + Clay AI Outbound & Data Hygiene Overhaul",
    totalPrice: 2500,
    depositPrice: 1250,
    deliveryDays: 14,
    priceEnvKey: "STRIPE_PRICE_SPRINT_B",
    description:
      "Fixed-scope 14-day sprint: HubSpot CRM deduplication and lifecycle hygiene, Clay enrichment waterfalls, and AI-personalized outbound sequences. 50% upfront, 50% on delivery.",
    features: [
      "HubSpot CRM deduplication, property cleanup, and lifecycle hygiene",
      "Clay multi-source enrichment waterfall and ICP scoring setup",
      "AI-researched outbound sequence templates and routing logic",
      "RevOps documentation and handoff walkthrough",
      "14-day delivery (50% upfront deposit, 50% on deliverable handoff)",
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
