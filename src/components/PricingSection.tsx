"use client";

import { useState } from "react";
import {
  Check,
  Loader2,
  Sparkles,
  AlertCircle,
  ArrowRight,
  Mail,
  CalendarCheck,
  ShieldCheck,
  Repeat,
} from "lucide-react";

interface PricingSectionProps {
  scannedDomain?: string;
}

export function PricingSection({ scannedDomain }: PricingSectionProps) {
  const [loadingPlan, setLoadingPlan] = useState<"sprint_a" | "sprint_b" | null>(
    null
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const invoiceEmail =
    process.env.NEXT_PUBLIC_INVOICE_EMAIL || "hello@citemerge.com";
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;
  const invoiceSubject = encodeURIComponent(
    scannedDomain
      ? `Wise / Revolut Invoice Request: ${scannedDomain}`
      : "Wise / Revolut Invoice Request: CiteMerge Sprint"
  );
  const invoiceMailto = `mailto:${invoiceEmail}?subject=${invoiceSubject}`;
  const retainerSubject = encodeURIComponent(
    scannedDomain
      ? `Continuous Citation Ship ($1,500/mo): ${scannedDomain}`
      : "Continuous Citation Ship ($1,500/mo) Inquiry"
  );
  const retainerMailto = `mailto:${invoiceEmail}?subject=${retainerSubject}`;

  const handleCheckout = async (plan: "sprint_a" | "sprint_b") => {
    setCheckoutError(null);

    const paymentLink =
      plan === "sprint_a"
        ? process.env.NEXT_PUBLIC_STRIPE_LINK_SPRINT_A
        : process.env.NEXT_PUBLIC_STRIPE_LINK_SPRINT_B;

    if (paymentLink) {
      window.open(paymentLink, "_blank", "noopener,noreferrer");
      return;
    }

    setLoadingPlan(plan);

    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, domain: scannedDomain || undefined }),
      });
      const data = (await res.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;
      if (!res.ok) {
        setCheckoutError(
          data?.error ||
            (res.status >= 500
              ? `Checkout service error (${res.status}). Please try again or request a Wise / Revolut invoice.`
              : "Could not start checkout session.")
        );
        return;
      }
      if (data?.url) {
        window.location.href = data.url;
      } else {
        setCheckoutError(
          "Checkout session did not return a payment URL. Please try again."
        );
      }
    } catch {
      setCheckoutError("Network error while connecting to checkout.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <section id="pricing" className="scroll-mt-24">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0C1220] px-3 py-1 text-xs font-medium text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          Fixed-Scope Implementation Sprints
        </span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          No mandatory retainers. No slide-deck audits. Ready-to-merge code and clean pipeline.
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          Start with a live self-serve diagnostic at $0, then choose a fixed-price sprint delivered in 7 to 14 days.
        </p>
      </div>

      {checkoutError && (
        <div className="mx-auto mt-6 flex max-w-2xl items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{checkoutError}</span>
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Free Teardown ($0) */}
        <div className="surface-card flex flex-col rounded-2xl p-6">
          <p className="text-sm font-semibold text-slate-200">Free Teardown</p>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold tabular-nums text-white">$0</span>
            <span className="text-xs text-slate-400">/ self-serve</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Instant self-serve diagnostic + sample GitHub PR diff preview.
          </p>

          <ul className="mt-6 flex-1 space-y-2.5 text-xs text-slate-300">
            {[
              "Instant 0-100 AI Visibility Score & share of voice",
              "4-point technical crawlability & schema inspection",
              "Sample GitHub PR diff preview (Next.js or Vite)",
              "Reddit & YouTube community footprint check",
              "1200x630 Scorecard PNG + outbound teardown kit",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <a
            href="#scanner"
            className="mt-8 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111A2E] px-4 py-2.5 text-sm font-medium text-white transition hover:border-white/25 hover:bg-[#16223B]"
          >
            Run Free Teardown
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Sprint A ($1,500 | 7 Days) */}
        <div className="surface-elevated relative flex flex-col rounded-2xl border border-emerald-500/40 p-6 shadow-[0_0_50px_rgba(16,185,129,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-emerald-300">Sprint A</p>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full border border-white/[0.1] bg-[#0C1220] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                GEO Engineering
              </span>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                Most Popular
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-4xl font-bold tabular-nums text-white">$1,500</span>
            <span className="text-xs font-medium text-emerald-300">7 Days</span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            50% upfront, 50% on delivery
          </p>
          <p className="mt-2.5 text-xs font-semibold leading-snug text-white">
            Commercial Answer Architecture + GitHub PR Implementation
          </p>

          <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-200">
            {[
              "Benchmarks ChatGPT, Perplexity, and Claude against 3 competitors",
              "Ready-to-merge GitHub PRs: commercial /vs/ comparison pages, structured spec tables, SSR fixes, and JSON-LD schema",
              "AI crawler access rules (GPTBot, PerplexityBot, ClaudeBot) + llms.txt entity index",
              "Third-Party Citation Gap Hit-List & 30-day multi-run verification",
              "Auto-generated HD teardown video for engineering sign-off",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => handleCheckout("sprint_a")}
            disabled={loadingPlan !== null}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loadingPlan === "sprint_a" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Book Sprint A ($750 Deposit)"
            )}
          </button>
        </div>

        {/* Sprint B ($2,500 | 14 Days) */}
        <div className="surface-card flex flex-col rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-200">Sprint B</p>
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-sky-300">
              Revenue Engineering
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-4xl font-bold tabular-nums text-white">$2,500</span>
            <span className="text-xs font-medium text-sky-300">14 Days</span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            50% upfront, 50% on delivery
          </p>
          <p className="mt-2.5 text-xs font-semibold leading-snug text-white">
            HubSpot + Clay AI Outbound &amp; Data Hygiene Overhaul
          </p>

          <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-300">
            {[
              "Full HubSpot CRM deduplication and lifecycle hygiene",
              "Signal-based Clay enrichment with hard credit caps and GDPR guardrails",
              "Clean outbound routing and sequence handoff logic",
              "Power BI / SQL attribution view and RevOps runbook",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => handleCheckout("sprint_b")}
            disabled={loadingPlan !== null}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.12] px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
          >
            {loadingPlan === "sprint_b" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Book Sprint B ($1,250 Deposit)"
            )}
          </button>
        </div>
      </div>

      {/* Post-Sprint Retainer Callout Strip */}
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-500/25 bg-[#0C1220]/90 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10">
            <Repeat className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-white">
                Post-Sprint Retainer
              </p>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Optional
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300">
              Continuous Citation Ship ($1,500/mo after Sprint A): 2 new /vs/ or docs PRs, 1 comparison walkthrough video with transcript, and monthly multi-run verification to compound category share.
            </p>
          </div>
        </div>

        <a
          href={retainerMailto}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-emerald-500/30 bg-emerald-500/[0.1] px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 md:self-center"
        >
          Ask About Monthly
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Billing & Invoice Trust Bar */}
      <div className="surface-card mt-6 flex flex-col gap-4 rounded-2xl border-white/[0.08] p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-300">
            Reserve your sprint slot with a 1-click Stripe 50% deposit, or request an EU/international invoice via Wise or Revolut Business. The remaining 50% is invoiced only after final PRs and deliverables are handed over.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
          <a
            href={invoiceMailto}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111A2E] px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-white/25 hover:bg-[#16223B]"
          >
            <Mail className="h-3.5 w-3.5 text-emerald-400" />
            Request Wise / Revolut Invoice
          </a>
          {bookingUrl && (
            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.12] px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-emerald-400" />
              Book 15-Min Teardown Call
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
