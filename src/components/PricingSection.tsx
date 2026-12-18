"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, AlertCircle, ArrowRight } from "lucide-react";

export function PricingSection() {
  const [loadingPlan, setLoadingPlan] = useState<"starter" | "pro" | null>(
    null
  );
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
        setCheckoutError(data.error || "Could not start checkout session.");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setCheckoutError("Network error while connecting to checkout.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <section id="pricing" className="scroll-mt-20">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0C1220] px-3 py-1 text-xs font-medium text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          ROI-Backed Pricing
        </span>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Capture one AI-referred customer and CiteShip pays for the year.
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          Run instant audits with zero signup. Upgrade to monitor buyer-intent prompts continuously, outrank competitors in AI answers, and ship merge-ready GEO PRs automatically.
        </p>
      </div>

      {checkoutError && (
        <div className="mx-auto mt-6 flex max-w-2xl items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{checkoutError}</span>
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Free Audit */}
        <div className="surface-card flex flex-col rounded-2xl p-6">
          <p className="text-sm font-semibold text-slate-200">Free Audit</p>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold tabular-nums text-white">$0</span>
            <span className="text-xs text-slate-400">/ forever</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Zero signup required. Benchmark your domain and export copyable GEO code in seconds.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-300">
            {[
              "Instant 0-100 AI Visibility Score & share of voice",
              "4-point technical crawlability & schema inspection",
              "Reddit & YouTube community footprint check",
              "1200x630 shareable Scorecard PNG export",
              "Copyable Next.js & Vite GEO templates + 1-line CLI",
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
            Audit My Domain
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Starter ($49/mo) */}
        <div className="surface-elevated relative flex flex-col rounded-2xl border border-emerald-500/40 p-6 shadow-[0_0_50px_rgba(16,185,129,0.14)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-emerald-300">Starter</p>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              Most Popular
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold tabular-nums text-white">$49</span>
            <span className="text-xs text-slate-400">/ month</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Built for product founders turning missing AI citations into recurring pipeline.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-200">
            {[
              "1-Click GitHub PR Engine (up to 5 repositories)",
              "Weekly buyer-intent prompt citation tracking",
              "Auto-maintained llms.txt & SoftwareSchema.tsx",
              "GPTBot, PerplexityBot & ClaudeBot crawl monitoring",
              "Instant alerts when a rival steals a prompt",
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
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loadingPlan === "starter" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Start Capturing Citations"
            )}
          </button>
        </div>

        {/* Pro Growth ($129/mo) */}
        <div className="surface-card flex flex-col rounded-2xl p-6">
          <p className="text-sm font-semibold text-slate-200">Pro Growth</p>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-4xl font-bold tabular-nums text-white">$129</span>
            <span className="text-xs text-slate-400">/ month</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            For scaling SaaS teams defending share of voice across every buyer query daily.
          </p>

          <ul className="mt-6 space-y-2.5 text-xs text-slate-300">
            {[
              "Unlimited GitHub repositories & 1-Click GEO PRs",
              "Daily tracking across 50+ high-intent buyer prompts",
              "Automated competitor comparison page PR workflows",
              "Reddit & YouTube citation velocity tracking",
              "Priority founder Slack & email support",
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
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
          >
            {loadingPlan === "pro" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Redirecting...
              </>
            ) : (
              "Scale AI Acquisition"
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
