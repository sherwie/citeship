"use client";

import { CheckCircle2, XCircle, ShieldCheck, AlertTriangle } from "lucide-react";
import { type BotAccessStatus, type TechnicalReadiness } from "@/types/scan";

interface TechnicalChecklistProps {
  readiness: TechnicalReadiness;
}

function BotBadge({ name, status }: { name: string; status: BotAccessStatus }) {
  const styles =
    status === "allowed"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status === "blocked"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
      : "border-amber-500/30 bg-amber-500/10 text-amber-300";

  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono ${styles}`}>
      {name}: {status}
    </span>
  );
}

export function TechnicalChecklist({ readiness }: TechnicalChecklistProps) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#111827]/80 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-semibold text-white">
            Technical Readiness
          </h3>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-xs text-slate-300">
          {readiness.passedCount}/{readiness.totalChecks} Passed
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Core signals checked by GPTBot, PerplexityBot, and ClaudeBot during live retrieval.
      </p>

      <div className="mt-5 space-y-3">
        {/* 1. llms.txt */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.hasLlmsTxt ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  <code className="font-mono text-xs text-emerald-300">public/llms.txt</code>
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {readiness.hasLlmsTxt
                    ? "AI-readable product summary found at /llms.txt."
                    : "Missing /llms.txt file. LLMs lack a canonical summary of your app."}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                readiness.hasLlmsTxt
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-rose-500/15 text-rose-300"
              }`}
            >
              {readiness.hasLlmsTxt ? "Found" : "Missing"}
            </span>
          </div>
        </div>

        {/* 2. JSON-LD SoftwareApplication */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.hasSoftwareSchema ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  JSON-LD <code className="font-mono text-xs text-emerald-300">SoftwareApplication</code>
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
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                readiness.hasSoftwareSchema
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-rose-500/15 text-rose-300"
              }`}
            >
              {readiness.hasSoftwareSchema ? "Valid" : "Missing"}
            </span>
          </div>
        </div>

        {/* 3. robots.txt AI Crawlers */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.robotsAllowsAiCrawlers ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">
                  <code className="font-mono text-xs text-emerald-300">robots.txt</code> AI Crawlers
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BotBadge name="GPTBot" status={readiness.robotsAiBots.GPTBot} />
                  <BotBadge name="PerplexityBot" status={readiness.robotsAiBots.PerplexityBot} />
                  <BotBadge name="ClaudeBot" status={readiness.robotsAiBots.ClaudeBot} />
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                readiness.robotsAllowsAiCrawlers
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {readiness.robotsAllowsAiCrawlers ? "Open" : "Needs Rules"}
            </span>
          </div>
        </div>

        {/* 4. SSR HTML Check */}
        <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {readiness.ssrHtmlPassed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <p className="text-sm font-medium text-white">SSR HTML Crawlability</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {readiness.ssrHtmlPassed
                    ? `Server returned ${readiness.ssrTextLength.toLocaleString()} chars of readable text without JS.`
                    : `Only ${readiness.ssrTextLength} chars in raw HTML. Client-only SPAs are often blank to AI bots.`}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                readiness.ssrHtmlPassed
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-rose-500/15 text-rose-300"
              }`}
            >
              {readiness.ssrHtmlPassed ? "SSR Ready" : "JS-Only"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
