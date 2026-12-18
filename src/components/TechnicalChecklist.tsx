"use client";

import {
  CheckCircle2,
  XCircle,
  ShieldCheck,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import { type BotAccessStatus, type TechnicalReadiness } from "@/types/scan";

interface TechnicalChecklistProps {
  readiness: TechnicalReadiness;
  onJumpToPr?: (targetHint?: string) => void;
}

function BotBadge({ name, status }: { name: string; status: BotAccessStatus }) {
  const styles =
    status === "allowed"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status === "blocked"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
      : "border-amber-500/30 bg-amber-500/10 text-amber-300";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] ${styles}`}
    >
      {name}: {status}
    </span>
  );
}

function FixInPrLink({
  hint,
  onJumpToPr,
}: {
  hint?: string;
  onJumpToPr?: (targetHint?: string) => void;
}) {
  return (
    <a
      href="#pr-studio"
      onClick={(e) => {
        if (onJumpToPr) {
          e.preventDefault();
          onJumpToPr(hint);
        }
      }}
      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-400 transition hover:text-emerald-300"
    >
      Fix in PR
      <ArrowUpRight className="h-3 w-3" />
    </a>
  );
}

export function TechnicalChecklist({
  readiness,
  onJumpToPr,
}: TechnicalChecklistProps) {
  return (
    <div className="surface-card flex flex-col rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-semibold text-white">
            Technical Readiness
          </h3>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-[#111A2E] px-2.5 py-0.5 font-mono text-xs tabular-nums text-slate-300">
          {readiness.passedCount}/{readiness.totalChecks} Passed
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Core signals verified for GPTBot, PerplexityBot, and ClaudeBot during live site retrieval.
      </p>

      <div className="mt-5 space-y-3">
        {/* 1. llms.txt */}
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-3.5 transition hover:border-white/[0.12]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.hasLlmsTxt ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  <code className="font-mono text-xs text-emerald-300">
                    public/llms.txt
                  </code>
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {readiness.hasLlmsTxt
                    ? "AI-readable product dossier found at /llms.txt."
                    : "Missing /llms.txt file. AI engines lack a canonical brief of your product."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  readiness.hasLlmsTxt
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {readiness.hasLlmsTxt ? "Found" : "Missing"}
              </span>
              {!readiness.hasLlmsTxt && (
                <FixInPrLink hint="public/llms.txt" onJumpToPr={onJumpToPr} />
              )}
            </div>
          </div>
        </div>

        {/* 2. JSON-LD SoftwareApplication */}
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-3.5 transition hover:border-white/[0.12]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.hasSoftwareSchema ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  JSON-LD{" "}
                  <code className="font-mono text-xs text-emerald-300">
                    SoftwareApplication
                  </code>
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {readiness.hasSoftwareSchema
                    ? `Structured schema detected (${readiness.detectedSchemaTypes.join(", ")}).`
                    : readiness.detectedSchemaTypes.length > 0
                    ? `Found ${readiness.detectedSchemaTypes.join(", ")}, but no SoftwareApplication schema.`
                    : "No SoftwareApplication JSON-LD found in initial HTML."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  readiness.hasSoftwareSchema
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {readiness.hasSoftwareSchema ? "Valid" : "Missing"}
              </span>
              {!readiness.hasSoftwareSchema && (
                <FixInPrLink
                  hint="src/components/SoftwareSchema.tsx"
                  onJumpToPr={onJumpToPr}
                />
              )}
            </div>
          </div>
        </div>

        {/* 3. robots.txt AI Crawlers */}
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-3.5 transition hover:border-white/[0.12]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.robotsAllowsAiCrawlers ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  <code className="font-mono text-xs text-emerald-300">
                    robots.txt
                  </code>{" "}
                  AI Crawlers
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BotBadge name="GPTBot" status={readiness.robotsAiBots.GPTBot} />
                  <BotBadge
                    name="PerplexityBot"
                    status={readiness.robotsAiBots.PerplexityBot}
                  />
                  <BotBadge
                    name="ClaudeBot"
                    status={readiness.robotsAiBots.ClaudeBot}
                  />
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  readiness.robotsAllowsAiCrawlers
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {readiness.robotsAllowsAiCrawlers ? "Open" : "Needs Rules"}
              </span>
              {!readiness.robotsAllowsAiCrawlers && (
                <FixInPrLink hint="public/robots.txt" onJumpToPr={onJumpToPr} />
              )}
            </div>
          </div>
        </div>

        {/* 4. SSR HTML Check */}
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-3.5 transition hover:border-white/[0.12]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.ssrHtmlPassed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  SSR HTML Crawlability
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {readiness.ssrHtmlPassed
                    ? `Server returned ${readiness.ssrTextLength.toLocaleString()} chars of readable text without JavaScript.`
                    : `Only ${readiness.ssrTextLength} chars in raw HTML. Client-only SPAs often render blank to AI crawlers.`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  readiness.ssrHtmlPassed
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {readiness.ssrHtmlPassed ? "SSR Ready" : "JS-Only"}
              </span>
              {!readiness.ssrHtmlPassed && (
                <FixInPrLink hint="compare" onJumpToPr={onJumpToPr} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
