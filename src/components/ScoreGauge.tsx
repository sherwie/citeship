"use client";

import { Share2, GitPullRequest, Layers } from "lucide-react";
import { type ScanResult, type VisibilityStatus } from "@/types/scan";

interface ScoreGaugeProps {
  scan: ScanResult;
  onOpenShare: () => void;
  onJumpToPr: () => void;
}

function getStatusStyles(status: VisibilityStatus): {
  badge: string;
  stroke: string;
  text: string;
} {
  switch (status) {
    case "Category Leader":
      return {
        badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        stroke: "#10B981",
        text: "text-emerald-400",
      };
    case "Competitive":
      return {
        badge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
        stroke: "#38BDF8",
        text: "text-sky-400",
      };
    case "Emerging":
      return {
        badge: "border-amber-500/40 bg-amber-500/15 text-amber-300",
        stroke: "#F59E0B",
        text: "text-amber-400",
      };
    default:
      return {
        badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
        stroke: "#F43F5E",
        text: "text-rose-400",
      };
  }
}

export function ScoreGauge({ scan, onOpenShare, onJumpToPr }: ScoreGaugeProps) {
  const styles = getStatusStyles(scan.statusBadge);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (scan.visibilityScore / 100) * circumference;

  const citedCount = scan.promptAudit.filter((p) => p.cited).length;
  const totalPrompts = scan.promptAudit.length;

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#111827]/80 p-6 shadow-xl">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          {/* Circular Gauge */}
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="10"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={styles.stroke}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold tracking-tight text-white">
                {scan.visibilityScore}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                / 100
              </span>
            </div>
          </div>

          {/* Brand & Breakdown */}
          <div className="space-y-2.5 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                {scan.brandName}
              </h2>
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-xs text-slate-300">
                {scan.domain}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles.badge}`}
              >
                {scan.statusBadge}
              </span>
            </div>

            <p className="max-w-xl text-sm text-slate-300">{scan.tagline}</p>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs text-slate-400 sm:justify-start">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-2.5 py-1">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                Niche: <strong className="text-slate-200">{scan.niche}</strong>
              </span>
              <span className="rounded-md bg-white/[0.04] px-2.5 py-1">
                Cited in{" "}
                <strong className={styles.text}>
                  {citedCount}/{totalPrompts}
                </strong>{" "}
                buyer prompts
              </span>
              <span className="rounded-md bg-white/[0.04] px-2.5 py-1">
                Competitors:{" "}
                <strong className="text-slate-200">
                  {scan.competitors.join(", ")}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 lg:flex-col lg:items-stretch">
          <button
            type="button"
            onClick={onJumpToPr}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_25px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
          >
            <GitPullRequest className="h-4 w-4" />
            Fix with 1-Click GitHub PR
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-white/[0.09]"
          >
            <Share2 className="h-4 w-4 text-emerald-400" />
            Share Viral Scorecard
          </button>
        </div>
      </div>

      {/* Score Breakdown Strip */}
      <div className="mt-6 grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-5 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/60 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Prompt Citations (50 pts)</span>
            <span className="font-mono font-semibold text-white">
              {scan.scoreBreakdown.promptVisibility}/50
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-emerald-400"
              style={{ width: `${(scan.scoreBreakdown.promptVisibility / 50) * 100}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/60 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Technical Readiness (25 pts)</span>
            <span className="font-mono font-semibold text-white">
              {scan.scoreBreakdown.technicalReadiness}/25
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-sky-400"
              style={{ width: `${(scan.scoreBreakdown.technicalReadiness / 25) * 100}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/60 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Social Footprint (25 pts)</span>
            <span className="font-mono font-semibold text-white">
              {scan.scoreBreakdown.socialFootprint}/25
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-violet-400"
              style={{ width: `${(scan.scoreBreakdown.socialFootprint / 25) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
