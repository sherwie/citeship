"use client";

import { useEffect, useState } from "react";
import {
  Video,
  GitPullRequest,
  Layers,
  TrendingUp,
  RefreshCw,
  ClipboardCopy,
  Check,
  Clock,
} from "lucide-react";
import { type ScanResult, type VisibilityStatus } from "@/types/scan";

interface ScoreGaugeProps {
  scan: ScanResult;
  onOpenShare: () => void;
  onJumpToPr: () => void;
  onForceRefresh?: () => void;
  refreshing?: boolean;
}

function getStatusStyles(status: VisibilityStatus): {
  badge: string;
  stroke: string;
  text: string;
  glow: string;
} {
  switch (status) {
    case "Category Leader":
      return {
        badge: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
        stroke: "#10B981",
        text: "text-emerald-400",
        glow: "rgba(16, 185, 129, 0.25)",
      };
    case "Competitive":
      return {
        badge: "border-sky-500/35 bg-sky-500/15 text-sky-300",
        stroke: "#38BDF8",
        text: "text-sky-400",
        glow: "rgba(56, 189, 248, 0.22)",
      };
    case "Emerging":
      return {
        badge: "border-amber-500/35 bg-amber-500/15 text-amber-300",
        stroke: "#F59E0B",
        text: "text-amber-400",
        glow: "rgba(245, 158, 11, 0.22)",
      };
    default:
      return {
        badge: "border-rose-500/35 bg-rose-500/15 text-rose-300",
        stroke: "#F43F5E",
        text: "text-rose-400",
        glow: "rgba(244, 63, 94, 0.22)",
      };
  }
}

const COMPETITOR_BAR_COLORS = [
  { bar: "bg-amber-400", dot: "bg-amber-400", text: "text-amber-300" },
  { bar: "bg-rose-400", dot: "bg-rose-400", text: "text-rose-300" },
  { bar: "bg-slate-400", dot: "bg-slate-400", text: "text-slate-300" },
  { bar: "bg-slate-500", dot: "bg-slate-500", text: "text-slate-400" },
];

export function ScoreGauge({
  scan,
  onOpenShare,
  onJumpToPr,
  onForceRefresh,
  refreshing = false,
}: ScoreGaugeProps) {
  const styles = getStatusStyles(scan.statusBadge);
  const [animatedScore, setAnimatedScore] = useState(0);
  const [briefCopied, setBriefCopied] = useState(false);

  useEffect(() => {
    setAnimatedScore(0);
    let rafId = 0;
    const duration = 620;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(eased * scan.visibilityScore));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [scan.id, scan.visibilityScore]);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (animatedScore / 100) * circumference;

  const citedCount = scan.promptAudit.filter((p) => p.cited).length;
  const totalPrompts = scan.promptAudit.length;
  const prLift = scan.projectedScoreAfterPr - scan.visibilityScore;

  const shareItems = scan.competitorShareOfVoice || [];
  const totalSharePct = shareItems.reduce((sum, item) => sum + item.percentage, 0);
  const shareScale = totalSharePct > 100 ? 100 / totalSharePct : 1;
  const unclaimedPct = Math.max(0, 100 - totalSharePct);

  let nonBrandIdx = 0;
  const shareWithColors = shareItems.map((item) => {
    if (item.isBrand) {
      return {
        ...item,
        barClass: "bg-emerald-400",
        dotClass: "bg-emerald-400",
        textClass: "text-emerald-300",
      };
    }
    const palette =
      COMPETITOR_BAR_COLORS[
        Math.min(nonBrandIdx, COMPETITOR_BAR_COLORS.length - 1)
      ];
    nonBrandIdx += 1;
    return {
      ...item,
      barClass: palette.bar,
      dotClass: palette.dot,
      textClass: palette.text,
    };
  });

  const handleCopyBrief = async () => {
    const missingPrompts = scan.promptAudit
      .filter((p) => !p.cited)
      .slice(0, 4)
      .map(
        (p) =>
          `- "${p.prompt}"${p.competitorStole ? ` (won by ${p.competitorStole})` : ""}`
      );

    const topFixes = scan.fixPriorityQueue
      .filter((f) => f.status === "todo")
      .slice(0, 3)
      .map((f) => `- [+${f.impactPoints} pts | ${f.effort}] ${f.title}`);

    const lines = [
      `AI Search Visibility Executive Brief: ${scan.brandName} (${scan.domain})`,
      `Current Score: ${scan.visibilityScore}/100 (${scan.statusBadge})`,
      prLift > 0
        ? `Projected After 1-Click PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} pts)`
        : `Projected After 1-Click PR: ${scan.projectedScoreAfterPr}/100`,
      `Buyer Prompts Cited: ${citedCount}/${totalPrompts}`,
      `Technical Readiness: ${scan.technicalReadiness.passedCount}/${scan.technicalReadiness.totalChecks} checks passed`,
      `Community Mentions: ${scan.socialFootprint.redditMentions} Reddit, ${scan.socialFootprint.youtubeMentions} YouTube`,
      "",
      missingPrompts.length > 0
        ? `Missing High-Intent Prompts:\n${missingPrompts.join("\n")}`
        : "Missing High-Intent Prompts: None (cited across audited queries).",
      "",
      topFixes.length > 0
        ? `Top Priority Fixes:\n${topFixes.join("\n")}`
        : "Top Priority Fixes: All technical GEO signals are active.",
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setBriefCopied(true);
      setTimeout(() => setBriefCopied(false), 2000);
    } catch {
      // Clipboard API unavailable or permission denied
    }
  };

  return (
    <div className="surface-card rounded-2xl p-6 sm:p-7">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          {/* Animated Circular SVG Gauge */}
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg
              className="h-36 w-36 -rotate-90"
              viewBox="0 0 144 144"
              style={{ filter: `drop-shadow(0 0 16px ${styles.glow})` }}
            >
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="10"
              />
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={styles.stroke}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-sans text-4xl font-bold tabular-nums tracking-tight text-white">
                {animatedScore}
              </span>
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
                / 100
              </span>
            </div>
          </div>

          {/* Brand Metadata & Projected Pill */}
          <div className="space-y-3 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h2 className="text-2xl font-bold tracking-tight text-white">
                {scan.brandName}
              </h2>
              <span className="rounded-md border border-white/[0.08] bg-[#111A2E] px-2 py-0.5 font-mono text-xs text-slate-300">
                {scan.domain}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles.badge}`}
              >
                {scan.statusBadge}
              </span>
              {prLift > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                  <TrendingUp className="h-3 w-3" />
                  Projected after PR: {scan.projectedScoreAfterPr}/100 (+
                  {prLift} pts)
                </span>
              )}
            </div>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
              {scan.tagline}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-xs text-slate-400 sm:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#111A2E]/75 px-2.5 py-1">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  Niche: <strong className="font-medium text-slate-200">{scan.niche}</strong>
                </span>
              </span>
              <span className="rounded-lg border border-white/[0.06] bg-[#111A2E]/75 px-2.5 py-1 tabular-nums">
                Cited in{" "}
                <strong className={styles.text}>
                  {citedCount}/{totalPrompts}
                </strong>{" "}
                buyer prompts
              </span>
              <span className="rounded-lg border border-white/[0.06] bg-[#111A2E]/75 px-2.5 py-1">
                Rivals:{" "}
                <strong className="font-medium text-slate-200">
                  {scan.competitors.join(", ")}
                </strong>
              </span>

              {scan.cached && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-400">
                  <Clock className="h-3 w-3 text-slate-400" />
                  Cached snapshot
                  {onForceRefresh && (
                    <button
                      type="button"
                      onClick={onForceRefresh}
                      disabled={refreshing}
                      className="ml-1 inline-flex items-center gap-1 font-medium text-emerald-300 transition hover:text-emerald-200 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
                      />
                      {refreshing ? "Refreshing..." : "Refresh live"}
                    </button>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 lg:w-64 lg:shrink-0 lg:flex-col lg:items-stretch">
          <button
            type="button"
            onClick={onJumpToPr}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_25px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
          >
            <GitPullRequest className="h-4 w-4" />
            Fix with 1-Click PR
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/[0.1] bg-[#111A2E] px-4 py-2.5 text-xs font-medium text-slate-100 transition hover:border-white/20 hover:bg-[#16223B]"
          >
            <Video className="h-3.5 w-3.5 text-emerald-400" />
            Generate Video &amp; Outbound Kit
          </button>
          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.05] hover:text-white"
          >
            {briefCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Executive Brief Copied</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="h-3.5 w-3.5 text-slate-400" />
                Copy Executive Brief
              </>
            )}
          </button>
        </div>
      </div>

      {/* Competitor Share of Voice Stacked Bar */}
      {shareWithColors.length > 0 && (
        <div className="mt-6 rounded-xl border border-white/[0.07] bg-[#060911]/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Competitor Share of Voice
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Distribution of buyer-intent prompt recommendations across {scan.brandName} and top rivals.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {citedCount}/{totalPrompts} prompts owned
            </span>
          </div>

          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {shareWithColors.map((item) => {
              const widthPct = item.percentage * shareScale;
              if (widthPct <= 0) return null;
              return (
                <div
                  key={item.name}
                  style={{ width: `${widthPct}%` }}
                  title={`${item.name}: ${item.percentage}% (${item.wins} ${
                    item.wins === 1 ? "prompt win" : "prompt wins"
                  })`}
                  className={`${item.barClass} h-full border-r border-[#060911]/80 last:border-r-0 transition-all duration-500`}
                />
              );
            })}
            {unclaimedPct > 0 && totalSharePct > 0 && (
              <div
                style={{ width: `${unclaimedPct}%` }}
                title={`Other sources: ${unclaimedPct}%`}
                className="h-full bg-white/[0.04]"
              />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {shareWithColors.map((item) => (
              <div
                key={item.name}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                  item.isBrand
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : "border-white/[0.07] bg-[#0C1220] text-slate-300"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${item.dotClass}`} />
                <span className="font-medium">{item.name}</span>
                {item.isBrand && (
                  <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                    You
                  </span>
                )}
                <span className={`font-mono text-[11px] tabular-nums ${item.textClass}`}>
                  {item.percentage}%
                </span>
              </div>
            ))}
            {unclaimedPct > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1 text-xs text-slate-400">
                <span className="h-2 w-2 rounded-full bg-slate-600" />
                <span>Unclaimed</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {unclaimedPct}%
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Score Breakdown Strip */}
      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-5 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/70 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Prompt Citations (50 pts)</span>
            <span className="font-mono font-semibold tabular-nums text-white">
              {scan.scoreBreakdown.promptVisibility}/50
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-500"
              style={{
                width: `${(scan.scoreBreakdown.promptVisibility / 50) * 100}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/70 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Technical Readiness (25 pts)</span>
            <span className="font-mono font-semibold tabular-nums text-white">
              {scan.scoreBreakdown.technicalReadiness}/25
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-sky-400 transition-all duration-500"
              style={{
                width: `${(scan.scoreBreakdown.technicalReadiness / 25) * 100}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/70 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Social Footprint (25 pts)</span>
            <span className="font-mono font-semibold tabular-nums text-white">
              {scan.scoreBreakdown.socialFootprint}/25
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-violet-400 transition-all duration-500"
              style={{
                width: `${(scan.scoreBreakdown.socialFootprint / 25) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
