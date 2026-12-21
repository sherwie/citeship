"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Search,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Globe,
  TrendingUp,
  ArrowRight,
  GitPullRequest,
  XCircle,
  Check,
  Bot,
  X,
  Mail,
  CalendarCheck,
} from "lucide-react";
import { type ScanResult } from "@/types/scan";
import { Navbar } from "@/components/Navbar";
import { ScoreGauge } from "@/components/ScoreGauge";
import { FixPriorityQueue } from "@/components/FixPriorityQueue";
import { TechnicalChecklist } from "@/components/TechnicalChecklist";
import { SocialFootprintCard } from "@/components/SocialFootprint";
import { PromptAuditTable } from "@/components/PromptAuditTable";
import { ViralScorecardModal } from "@/components/ViralScorecardModal";
import { PrStudio } from "@/components/PrStudio";
import { PricingSection } from "@/components/PricingSection";

const DEMO_PRESETS = [
  { label: "cal.com", domain: "cal.com", tag: "Scheduling" },
  { label: "resend.com", domain: "resend.com", tag: "Email API" },
  { label: "dub.co", domain: "dub.co", tag: "Link Attribution" },
] as const;

const SCAN_STEPS = [
  "Crawling live site, llms.txt & server-rendered HTML...",
  "Modeling product features, pricing & buyer-intent prompts...",
  "Auditing AI search citations & competitor share of voice...",
  "Scoring community mentions & building custom GEO fixes...",
];

const MICRO_TRUST_BULLETS = [
  "Instant 0-100 AI visibility score, no signup required",
  "Checks llms.txt, JSON-LD schema, SSR HTML, and AI crawler access",
  "Exports copyable Next.js/Vite code or opens a 1-click GitHub PR",
];

const WORKFLOW_STEPS = [
  {
    step: "01 / Audit",
    title: "Benchmark real AI buyer intent",
    description:
      "CiteMerge crawls your live site, llms.txt, robots.txt, and structured JSON-LD while checking which competitors win high-intent buyer queries.",
  },
  {
    step: "02 / Prioritize",
    title: "Rank fixes by visibility lift",
    description:
      "Every missing signal is scored by projected impact so engineering focuses first on changes that move AI citations fastest.",
  },
  {
    step: "03 / Ship 1-Click PR",
    title: "Merge production GEO assets",
    description:
      "Apply your tailored llms.txt, crawler rules, SoftwareApplication JSON-LD, and comparison route locally or via a 1-click GitHub PR.",
  },
];

export default function HomePage() {
  const [urlInput, setUrlInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [prFileRequest, setPrFileRequest] = useState<{
    hint: string;
    nonce: number;
  } | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<{
    status: "success" | "cancelled";
    plan: "sprint_a" | "sprint_b" | null;
  } | null>(null);

  const scannerInputRef = useRef<HTMLInputElement | null>(null);
  const autoScanStartedRef = useRef(false);
  const prNonceRef = useRef(0);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const invoiceEmail =
    process.env.NEXT_PUBLIC_INVOICE_EMAIL || "hello@citemerge.com";
  const bookingUrl = process.env.NEXT_PUBLIC_BOOKING_URL;

  const handleCloseShare = useCallback(() => {
    setShareOpen(false);
  }, []);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current) {
        clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    if (checkout === "success") {
      const planParam = params.get("plan");
      const plan =
        planParam === "sprint_a" || planParam === "sprint_b"
          ? planParam
          : null;
      setCheckoutBanner({ status: "success", plan });
    } else if (checkout === "cancelled") {
      setCheckoutBanner({ status: "cancelled", plan: null });
    }
  }, []);

  const dismissCheckoutBanner = () => {
    setCheckoutBanner(null);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.delete("checkout");
      params.delete("plan");
      const query = params.toString();
      const hash = window.location.hash || "";
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}${hash}`
      );
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      scannerInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const runScan = useCallback(async (targetUrl: string, forceRefresh = false) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setScanError("Enter a domain or URL to scan (e.g. cal.com).");
      return;
    }

    setScanError(null);
    setScanning(true);
    setScanStepIdx(0);

    if (stepTimerRef.current) {
      clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }

    const stepTimer = setInterval(() => {
      setScanStepIdx((prev) =>
        prev < SCAN_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 1400);
    stepTimerRef.current = stepTimer;

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed, forceRefresh }),
      });

      const data = (await res.json().catch(() => null)) as
        | (ScanResult & { error?: string })
        | { error?: string }
        | null;
      if (!res.ok) {
        setScanError(
          data?.error ||
            (res.status >= 500
              ? `Server error (${res.status}) while running the audit. Please try again in a moment.`
              : "Scan failed. Please check the domain and try again.")
        );
        return;
      }

      if (!data || !("domain" in data)) {
        setScanError(
          "Received an unexpected response from the scanner. Please try again."
        );
        return;
      }

      const result = data as ScanResult;
      setScanResult(result);
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        params.set("domain", result.domain);
        const query = params.toString();
        const hash = window.location.hash || "";
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${query ? `?${query}` : ""}${hash}`
        );
      }
    } catch {
      setScanError("Network error while running the audit. Please try again.");
    } finally {
      if (stepTimerRef.current === stepTimer) {
        clearInterval(stepTimer);
        stepTimerRef.current = null;
      }
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    if (autoScanStartedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const param = params.get("domain") || params.get("scan");
    if (param && param.trim()) {
      autoScanStartedRef.current = true;
      const cleanParam = param.trim();
      setUrlInput(cleanParam);
      void runScan(cleanParam, false);
    }
  }, [runScan]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan(urlInput, false);
  };

  const handlePresetClick = (domain: string) => {
    setUrlInput(domain);
    void runScan(domain, false);
  };

  const jumpToPrStudio = (fileHint?: string) => {
    if (fileHint) {
      prNonceRef.current += 1;
      setPrFileRequest({ hint: fileHint, nonce: prNonceRef.current });
    }
    const el = document.getElementById("pr-studio");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const checkoutPlanLabel =
    checkoutBanner?.plan === "sprint_a"
      ? "Sprint A ($750 50% deposit)"
      : checkoutBanner?.plan === "sprint_b"
      ? "Sprint B ($1,250 50% deposit)"
      : "50% sprint deposit";

  const checkoutContactMailto = `mailto:${invoiceEmail}?subject=${encodeURIComponent(
    checkoutBanner?.plan === "sprint_b"
      ? "CiteMerge Sprint B Kickoff & Invoice"
      : checkoutBanner?.plan === "sprint_a"
      ? "CiteMerge Sprint A Kickoff & Invoice"
      : "CiteMerge Sprint Kickoff & Invoice"
  )}`;

  return (
    <div id="top" className="relative min-h-screen overflow-x-clip bg-[#060911]">
      {/* Architectural grid + radial emerald spotlight */}
      <div className="pointer-events-none fixed inset-0 bg-grid-obsidian" />
      <div className="emerald-spotlight pointer-events-none fixed inset-x-0 top-0 h-[560px]" />

      <Navbar />

      <main className="relative z-10 mx-auto max-w-6xl space-y-20 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        {/* Checkout Status Banner */}
        {checkoutBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`relative rounded-2xl border p-4 sm:p-5 ${
              checkoutBanner.status === "success"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
                : "border-amber-500/30 bg-amber-500/10 text-amber-100"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {checkoutBanner.status === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                )}
                <div className="space-y-1.5 text-xs leading-relaxed sm:text-sm">
                  {checkoutBanner.status === "success" ? (
                    <>
                      <p className="font-semibold text-white">
                        Deposit received: {checkoutPlanLabel} confirmed.
                      </p>
                      <p className="text-emerald-100/90">
                        Your sprint slot is reserved. We will reach out within 24 hours with your kickoff checklist, repository access steps, and receipt. The remaining 50% is invoiced only after final delivery.
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                        <a
                          href={checkoutContactMailto}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-[#0C1220]/80 px-3 py-1.5 font-medium text-emerald-200 transition hover:bg-[#111A2E]"
                        >
                          <Mail className="h-3.5 w-3.5 text-emerald-400" />
                          {invoiceEmail}
                        </a>
                        {bookingUrl && (
                          <a
                            href={bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 transition hover:bg-emerald-400"
                          >
                            <CalendarCheck className="h-3.5 w-3.5" />
                            Book Kickoff Call
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-white">
                        Checkout cancelled. No charge was made.
                      </p>
                      <p className="text-amber-100/90">
                        Whenever you are ready, you can retry checkout below or email{" "}
                        <a
                          href={checkoutContactMailto}
                          className="font-medium underline hover:text-white"
                        >
                          {invoiceEmail}
                        </a>{" "}
                        for a Wise or Revolut invoice.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={dismissCheckoutBanner}
                aria-label="Dismiss checkout notice"
                className={`shrink-0 rounded-lg p-1.5 transition ${
                  checkoutBanner.status === "success"
                    ? "text-emerald-200 hover:bg-emerald-500/20 hover:text-white"
                    : "text-amber-200 hover:bg-amber-500/20 hover:text-white"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        {/* Hero & Scanner */}
        <section id="scanner" className="scroll-mt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
              <Sparkles className="h-3.5 w-3.5" />
              Free AI Visibility Teardown + GitHub PR Diff Generator
            </div>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.06]">
              Stop losing B2B pipeline inside ChatGPT and Perplexity.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Run a free technical scan to see the exact buyer prompts where competitors replace you in AI answers, then preview the GitHub PR diff required to fix it. Ship the sample patch yourself, or book a 7-day implementation sprint to close every citation gap across your site and docs.
            </p>

            {/* Scanner Bar with / Shortcut */}
            <form onSubmit={handleSubmit} className="mt-8">
              <div className="flex flex-col gap-2 rounded-2xl border border-white/[0.12] bg-[#0C1220]/95 p-2 shadow-[0_0_60px_rgba(16,185,129,0.12),inset_0_1px_0_0_rgba(255,255,255,0.06)] transition focus-within:border-emerald-500/60 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-2.5 px-3 py-1.5">
                  <Globe className="h-5 w-5 shrink-0 text-slate-400" />
                  <input
                    ref={scannerInputRef}
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Enter your app domain (e.g. cal.com or yoursaas.io)"
                    aria-label="Domain to audit"
                    className="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none sm:text-base"
                  />
                  <kbd
                    title="Press / to focus"
                    className="hidden shrink-0 rounded-md border border-white/[0.1] bg-[#111A2E] px-1.5 py-0.5 font-mono text-[11px] text-slate-400 sm:inline-block"
                  >
                    /
                  </kbd>
                </div>

                <button
                  type="submit"
                  disabled={scanning}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      Run Free Teardown
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Instant Demo Presets */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-slate-500">Try an instant preset:</span>
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.domain}
                  type="button"
                  disabled={scanning}
                  onClick={() => handlePresetClick(preset.domain)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-1.5 font-mono text-xs text-slate-200 transition hover:border-emerald-500/40 hover:bg-[#111A2E] hover:text-emerald-300 disabled:opacity-50"
                >
                  <span>{preset.label}</span>
                  <span className="font-sans text-[10px] text-slate-500">
                    {preset.tag}
                  </span>
                </button>
              ))}
            </div>

            {/* 3 Micro-Trust Bullets */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-400">
              {MICRO_TRUST_BULLETS.map((bullet) => (
                <span key={bullet} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{bullet}</span>
                </span>
              ))}
            </div>

            {/* Error Alert */}
            {scanError && (
              <div className="mx-auto mt-5 flex max-w-xl items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{scanError}</span>
              </div>
            )}

            {/* Multi-Step Loading State */}
            {scanning && (
              <div className="surface-card mx-auto mt-8 max-w-xl rounded-2xl border-emerald-500/25 p-5 text-left">
                <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running Live AI Search Visibility Audit...
                </div>
                <div className="mt-3.5 space-y-2.5">
                  {SCAN_STEPS.map((step, idx) => {
                    const done = idx < scanStepIdx;
                    const active = idx === scanStepIdx;
                    return (
                      <div
                        key={step}
                        className={`flex items-center gap-2.5 text-xs ${
                          done
                            ? "text-emerald-400"
                            : active
                            ? "text-white"
                            : "text-slate-400"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : active ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-400" />
                        ) : (
                          <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-500" />
                        )}
                        <span>{step}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Above-the-Fold Pre-Scan Showcase (visible when no scanResult is active yet) */}
          {!scanResult && !scanning && (
            <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: AI Answer Preview */}
              <div className="surface-card overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                    <Bot className="h-4 w-4 text-emerald-400" />
                    AI Answer Preview
                  </div>
                  <span className="rounded-full border border-white/[0.08] bg-[#111A2E] px-2.5 py-0.5 font-mono text-[10px] text-slate-400">
                    ChatGPT / Perplexity Simulation
                  </span>
                </div>

                {/* Buyer Prompt Bubble */}
                <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#060911]/85 px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Buyer Prompt
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    &ldquo;What is the best scheduling API for SaaS teams?&rdquo;
                  </p>
                </div>

                {/* AI Engine Citations */}
                <div className="mt-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#111A2E]/55 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          [1] Cited
                        </span>
                        <span className="text-sm font-semibold text-white">
                          Calendly
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          calendly.com
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        Recommended for team routing, webhook APIs, and documented enterprise embeds.
                      </p>
                    </div>
                    <span className="hidden shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300 sm:inline-block">
                      Schema + Docs
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#111A2E]/55 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          [2] Cited
                        </span>
                        <span className="text-sm font-semibold text-white">
                          Cronofy
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          cronofy.com
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        Cited for unified two-way calendar API and structured comparison guides.
                      </p>
                    </div>
                    <span className="hidden shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300 sm:inline-block">
                      Comparison Page
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                          <XCircle className="h-3 w-3" />
                          Skipped
                        </span>
                        <span className="text-sm font-semibold text-slate-200">
                          Unoptimized SaaS App
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-rose-200/80">
                        Omitted from answer: missing /llms.txt dossier, SoftwareApplication JSON-LD, and comparison copy.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Compact +24 pts Projected Lift Preview */}
              <div className="surface-elevated flex flex-col justify-between rounded-2xl border-emerald-500/25 p-5 sm:p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      <TrendingUp className="h-4 w-4" />
                      1-Click PR Impact
                    </span>
                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                      +24 pts
                    </span>
                  </div>

                  <div className="mt-4 flex items-center gap-4 rounded-xl border border-white/[0.07] bg-[#060911]/85 p-4">
                    <div>
                      <p className="text-[11px] text-slate-400">Before PR</p>
                      <p className="mt-0.5 font-sans text-2xl font-bold tabular-nums text-amber-300">
                        42
                        <span className="text-xs font-normal text-slate-500">
                          /100
                        </span>
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-emerald-400" />
                    <div>
                      <p className="text-[11px] text-emerald-300">
                        Projected After PR
                      </p>
                      <p className="mt-0.5 font-sans text-2xl font-bold tabular-nums text-emerald-400">
                        66
                        <span className="text-xs font-normal text-emerald-300/70">
                          /100
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {[
                      {
                        label: "public/llms.txt dossier",
                        lift: "+10 pts",
                      },
                      {
                        label: "SoftwareApplication + FAQ JSON-LD",
                        lift: "+8 pts",
                      },
                      {
                        label: "Comparison page & AI crawler rules",
                        lift: "+6 pts",
                      },
                    ].map((fix) => (
                      <div
                        key={fix.label}
                        className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#060911]/60 px-3 py-2 text-xs"
                      >
                        <span className="text-slate-200">{fix.label}</span>
                        <span className="font-mono font-semibold text-emerald-300">
                          {fix.lift}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePresetClick("cal.com")}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <GitPullRequest className="h-3.5 w-3.5 text-emerald-400" />
                  Run live audit on cal.com
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Live Scan Results Dashboard */}
        {scanResult && (
          <section className="space-y-6">
            <ScoreGauge
              scan={scanResult}
              onOpenShare={() => setShareOpen(true)}
              onJumpToPr={() => jumpToPrStudio()}
              onForceRefresh={() => void runScan(scanResult.domain, true)}
              refreshing={scanning}
            />

            <FixPriorityQueue
              queue={scanResult.fixPriorityQueue}
              learnedInsights={scanResult.learnedInsights}
              currentScore={scanResult.visibilityScore}
              projectedScoreAfterPr={scanResult.projectedScoreAfterPr}
              onJumpToPr={jumpToPrStudio}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <TechnicalChecklist
                readiness={scanResult.technicalReadiness}
                onJumpToPr={jumpToPrStudio}
              />
              <SocialFootprintCard
                footprint={scanResult.socialFootprint}
                brandName={scanResult.brandName}
              />
            </div>

            <PromptAuditTable
              items={scanResult.promptAudit}
              onJumpToPr={jumpToPrStudio}
            />
          </section>
        )}

        {/* How It Works: From invisible to cited in three steps */}
        <section id="how-it-works" className="scroll-mt-24">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-xs font-medium uppercase tracking-wider text-emerald-400">
                Workflow
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                From invisible to cited in three steps
              </h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-slate-400">
              Built for product engineers and founders who want measurable AI search share without weeks of manual SEO guesswork.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="surface-card rounded-2xl p-6 transition hover:border-white/[0.14]"
              >
                <span className="inline-block rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 1-Click GitHub PR Studio */}
        <PrStudio
          scan={scanResult}
          selectedFileRequest={prFileRequest}
          onRunSampleScan={handlePresetClick}
          scanningSample={scanning}
        />

        {/* Pricing Section */}
        <PricingSection scannedDomain={scanResult?.domain} />
      </main>

      {/* Clean Product Footer */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#060911]/90 py-8 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-slate-400">
            <span className="font-semibold text-white">
              Cite<span className="text-emerald-400">Merge</span>
            </span>
            <span>-</span>
            <span>AI Search Visibility Teardown &amp; GitHub PR Implementation</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#scanner" className="transition hover:text-slate-300">
              Teardown
            </a>
            <a href="#how-it-works" className="transition hover:text-slate-300">
              How It Works
            </a>
            <a href="#pr-studio" className="transition hover:text-slate-300">
              PR Diff Studio
            </a>
            <a href="#pricing" className="transition hover:text-slate-300">
              Sprints
            </a>
          </div>
        </div>
      </footer>

      {/* Outbound Teardown Kit & Scorecard Modal */}
      {scanResult && (
        <ViralScorecardModal
          scan={scanResult}
          open={shareOpen}
          onClose={handleCloseShare}
        />
      )}
    </div>
  );
}
