"use client";

import { useState } from "react";
import {
  Search,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Globe,
  Cpu,
} from "lucide-react";
import { type ScanResult } from "@/types/scan";
import { Navbar } from "@/components/Navbar";
import { ScoreGauge } from "@/components/ScoreGauge";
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
  "Fetching live copy via Jina Reader + inspecting /llms.txt, /robots.txt & SSR HTML...",
  "Extracting brand, niche, competitors & buyer-intent prompts via Gemini...",
  "Auditing AI search visibility in parallel via Tavily...",
  "Counting Reddit & YouTube citations via Monid...",
];

export default function HomePage() {
  const [urlInput, setUrlInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const runScan = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setScanError("Enter a domain or URL to scan (e.g. cal.com).");
      return;
    }

    setScanError(null);
    setScanning(true);
    setScanStepIdx(0);

    const stepTimer = setInterval(() => {
      setScanStepIdx((prev) => (prev < SCAN_STEPS.length - 1 ? prev + 1 : prev));
    }, 1400);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error || "Scan failed. Please check the URL and try again.");
        return;
      }

      setScanResult(data as ScanResult);
    } catch {
      setScanError("Network error while running the scan. Please try again.");
    } finally {
      clearInterval(stepTimer);
      setScanning(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan(urlInput);
  };

  const handlePresetClick = (domain: string) => {
    setUrlInput(domain);
    void runScan(domain);
  };

  const scrollToPrStudio = () => {
    const el = document.getElementById("pr-studio");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div id="top" className="relative min-h-screen overflow-x-hidden bg-[#0B0F19]">
      {/* Subtle background grid & top emerald aura */}
      <div className="pointer-events-none fixed inset-0 bg-grid-subtle opacity-70" />
      <div
        className="pointer-events-none fixed left-1/2 top-0 h-[440px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-[130px]"
        style={{
          background:
            "radial-gradient(circle, rgba(16,185,129,0.55) 0%, rgba(11,15,25,0) 70%)",
        }}
      />

      <Navbar />

      <main className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        {/* Hero & Zero-Signup URL Scanner */}
        <section id="scanner" className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Zero Signup Wall | 100% Free AI Search Audit
          </div>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
            Does AI Search even know your app exists?
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-400 sm:text-lg">
            Audit how ChatGPT, Perplexity, Claude, and Gemini rank your SaaS across real buyer-intent prompts, check your Reddit &amp; YouTube citations, and open a 1-Click GitHub PR to fix missing signals.
          </p>

          {/* Prominent URL Input */}
          <form onSubmit={handleSubmit} className="mt-8">
            <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#111827]/90 p-2 shadow-[0_0_50px_rgba(16,185,129,0.12)] focus-within:border-emerald-500/60 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2.5 px-3 py-1.5">
                <Globe className="h-5 w-5 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Enter your app URL (e.g. cal.com or yoursaas.io)"
                  aria-label="Website URL to scan"
                  className="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none sm:text-base"
                />
              </div>

              <button
                type="submit"
                disabled={scanning}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Scan Visibility
                  </>
                )}
              </button>
            </div>
          </form>

          {/* 3 Instant Demo Presets */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Try an instant preset:</span>
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.domain}
                type="button"
                disabled={scanning}
                onClick={() => handlePresetClick(preset.domain)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-slate-200 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 disabled:opacity-50"
              >
                <span>{preset.label}</span>
                <span className="font-sans text-[10px] text-slate-500">
                  {preset.tag}
                </span>
              </button>
            ))}
          </div>

          {/* Scan Error */}
          {scanError && (
            <div className="mx-auto mt-5 flex max-w-xl items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{scanError}</span>
            </div>
          )}

          {/* Live Multi-Step Loading State */}
          {scanning && (
            <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-emerald-500/25 bg-[#111827]/90 p-5 text-left">
              <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Running Live AI Search Visibility Audit...
              </div>
              <div className="mt-3 space-y-2">
                {SCAN_STEPS.map((step, idx) => {
                  const done = idx < scanStepIdx;
                  const active = idx === scanStepIdx;
                  return (
                    <div
                      key={step}
                      className={`flex items-center gap-2 text-xs ${
                        done
                          ? "text-emerald-400"
                          : active
                          ? "text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : active ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-400" />
                      ) : (
                        <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-700" />
                      )}
                      <span>{step}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Live Scan Results Dashboard */}
        {scanResult && (
          <section className="space-y-6">
            {/* Data Source Telemetry Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#111827]/60 px-4 py-2.5 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                <span>Free API Pipeline:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono">
                {(
                  [
                    ["Jina", scanResult.dataSources.jina],
                    ["Gemini", scanResult.dataSources.gemini],
                    ["Tavily", scanResult.dataSources.tavily],
                    ["Monid", scanResult.dataSources.monid],
                  ] as const
                ).map(([name, mode]) => (
                  <span
                    key={name}
                    className={`rounded px-2 py-0.5 ${
                      mode === "live"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/[0.05] text-slate-400"
                    }`}
                  >
                    {name}: {mode}
                  </span>
                ))}
                {scanResult.dataSources.supabaseLogged && (
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                    Supabase: logged
                  </span>
                )}
              </div>
            </div>

            {/* (a) AI Visibility Score Gauge */}
            <ScoreGauge
              scan={scanResult}
              onOpenShare={() => setShareOpen(true)}
              onJumpToPr={scrollToPrStudio}
            />

            {/* (b) Social Citation Footprint & (c) Technical Readiness Checklist */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <TechnicalChecklist readiness={scanResult.technicalReadiness} />
              <SocialFootprintCard
                footprint={scanResult.socialFootprint}
                brandName={scanResult.brandName}
              />
            </div>

            {/* (d) Live Buyer-Intent Prompt Audit Table */}
            <PromptAuditTable
              items={scanResult.promptAudit}
              tavilyMode={scanResult.dataSources.tavily}
            />
          </section>
        )}

        {/* 1-Click GitHub PR Studio */}
        <PrStudio scan={scanResult} />

        {/* Pricing Section */}
        <PricingSection />
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.07] py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          CiteShip | Built to launch on a $0.00 free API stack (Jina Reader, Google AI Studio, Tavily, Monid &amp; Octokit).
        </div>
      </footer>

      {/* (e) Shareable Viral Scorecard Modal */}
      {scanResult && (
        <ViralScorecardModal
          scan={scanResult}
          open={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}
