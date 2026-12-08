"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, AlertCircle } from "lucide-react";

export function PricingSection() {
  const [loadingPlan, setLoadingPlan] = useState<"starter" | "pro" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const handleCheckout = async (plan: "starter" | "pro") => {
    setCheckoutError(null);
    setLoadingPlan(plan);

    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || "Could not start Stripe checkout.");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setCheckoutError("Network error while connecting to Stripe checkout.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <section id="pricing" className="scroll-mt-20">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          Simple SaaS Pricing
        </span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-white">
          Start Free. Upgrade When You Want Automated AI Growth.
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
          Instant audits require zero signup. Upgrade to automate weekly visibility tracking, comparison pages, and 1-Click GitHub PRs.
        </p>
      </div>

      {checkoutError && (
        <div className="mx-auto mt-6 flex max-w-2xl items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{checkoutError}</span>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Free Tier */}
        <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111827]/70 p-6">
          <p className="text-sm font-semibold text-slate-200">Free Audit</p>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold text-white">$0</span>
            <span className="text-xs text-slate-400">/ forever</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Zero signup wall. Audit any URL and copy ready-to-ship GEO code.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-300">
            {[
              "Instant AI Visibility Score (0 to 100)",
              "Reddit & YouTube citation footprint",
              "4-point Technical Readiness checklist",
              "1200x630 Viral Scorecard PNG generator",
              "Copyable Next.js & Vite GEO templates",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <a
            href="#scanner"
            className="mt-8 inline-flex w-full items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.09]"
          >
            Run Free Scan
          </a>
        </div>

        {/* Starter Plan ($49/mo) */}
        <div className="flex flex-col rounded-2xl border border-emerald-500/40 bg-[#111827]/95 p-6 shadow-[0_0_40px_rgba(16,185,129,0.12)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-emerald-300">Starter</p>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              Most Popular
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold text-white">$49</span>
            <span className="text-xs text-slate-400">/ month</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            For solo founders shipping automated AI search visibility fixes.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-200">
            {[
              "1-Click GitHub PR Engine (up to 5 repos)",
              "Weekly buyer-intent prompt monitoring",
              "Auto-generated llms.txt & SoftwareSchema.tsx",
              "AI crawler hit tracking (GPTBot, PerplexityBot)",
              "Competitor steal alerts",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => handleCheckout("starter")}
            disabled={loadingPlan !== null}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loadingPlan === "starter" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Upgrade to Starter"
            )}
          </button>
        </div>

        {/* Pro Growth ($129/mo) */}
        <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111827]/70 p-6">
          <p className="text-sm font-semibold text-slate-200">Pro Growth</p>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold text-white">$129</span>
            <span className="text-xs text-slate-400">/ month</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            For scaling SaaS teams capturing high-intent AI recommendations daily.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-300">
            {[
              "Unlimited GitHub repos & 1-Click GEO PRs",
              "Daily tracking across 50+ buyer prompts",
              "Automated competitor comparison page PRs",
              "Reddit & YouTube citation velocity alerts",
              "Priority founder Slack/email support",
            ].map((feat) => (
              <li key={feat} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => handleCheckout("pro")}
            disabled={loadingPlan !== null}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
          >
            {loadingPlan === "pro" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Upgrade to Pro Growth"
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
