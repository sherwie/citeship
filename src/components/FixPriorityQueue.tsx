"use client";

import {
  CheckCircle2,
  Circle,
  GitPullRequest,
  Sparkles,
  TrendingUp,
  ArrowRight,
  Zap,
} from "lucide-react";
import { type FixPriorityItem } from "@/types/scan";

interface FixPriorityQueueProps {
  queue: FixPriorityItem[];
  learnedInsights: string[];
  currentScore: number;
  projectedScoreAfterPr: number;
  onJumpToPr: (targetHint?: string) => void;
}

function getEffortBadgeClass(effort: FixPriorityItem["effort"]): string {
  switch (effort) {
    case "1-Click PR":
      return "border-emerald-500/35 bg-emerald-500/12 text-emerald-300";
    case "Quick Win":
      return "border-sky-500/35 bg-sky-500/12 text-sky-300";
    case "Content":
      return "border-amber-500/35 bg-amber-500/12 text-amber-300";
  }
}

function getPrTargetHint(id: string): string | undefined {
  switch (id) {
    case "fix-llms-txt":
      return "public/llms.txt";
    case "fix-robots-ai":
      return "public/robots.txt";
    case "fix-software-schema":
      return "src/components/SoftwareSchema.tsx";
    case "fix-compare-page":
      return "compare";
    case "fix-social-citations":
    case "fix-ssr-html":
      return "roadmap";
    default:
      return undefined;
  }
}

export function FixPriorityQueue({
  queue,
  learnedInsights,
  currentScore,
  projectedScoreAfterPr,
  onJumpToPr,
}: FixPriorityQueueProps) {
  const sortedQueue = [...queue].sort((a, b) => {
    if (a.status !== b.status) return a.status === "todo" ? -1 : 1;
    return b.impactPoints - a.impactPoints;
  });

  const todoPrItems = sortedQueue.filter(
    (item) => item.status === "todo" && item.effort === "1-Click PR"
  );
  const totalPrLift = Math.max(0, projectedScoreAfterPr - currentScore);

  return (
    <div className="surface-card rounded-2xl p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Prioritized Visibility Fix Queue
            </h3>
            {totalPrLift > 0 && (
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
                +{totalPrLift} pts via 1-Click PR
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Ranked by projected AI citation impact so your engineering team ships the highest-leverage fixes first.
          </p>
        </div>

        {todoPrItems.length > 0 && (
          <button
            type="button"
            onClick={() => onJumpToPr(getPrTargetHint(todoPrItems[0].id))}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/35 transition hover:bg-emerald-500/25 sm:self-auto"
          >
            <GitPullRequest className="h-3.5 w-3.5" />
            Fix {todoPrItems.length} in PR Studio
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Priority Items */}
      <div className="mt-5 space-y-2.5">
        {sortedQueue.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              No priority fixes flagged for this snapshot. Core technical GEO signals are active.
            </span>
          </div>
        ) : (
          sortedQueue.map((item) => {
            const isDone = item.status === "done";
            const targetHint = getPrTargetHint(item.id);
            return (
              <div
                key={item.id}
                className={`group flex flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                  isDone
                    ? "border-white/[0.05] bg-[#060911]/45 opacity-75"
                    : "border-white/[0.08] bg-[#111A2E]/70 hover:border-white/[0.15]"
                }`}
              >
                <div className="flex items-start gap-3">
                  {isDone ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-medium ${
                          isDone ? "text-slate-400 line-through" : "text-white"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          isDone
                            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                            : "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        +{item.impactPoints} pts
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getEffortBadgeClass(
                          item.effort
                        )}`}
                      >
                        {item.effort}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
                          isDone
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-white/[0.06] text-slate-400"
                        }`}
                      >
                        {isDone ? "done" : "todo"}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </div>

                {!isDone && (
                  <button
                    type="button"
                    onClick={() => onJumpToPr(targetHint)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-white/[0.1] bg-[#0C1220] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 sm:self-center"
                  >
                    <GitPullRequest className="h-3.5 w-3.5 text-emerald-400" />
                    Fix in PR Studio
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Daily Benchmark Insights Strip */}
      {learnedInsights.length > 0 && (
        <div className="mt-5 rounded-xl border border-emerald-500/20 bg-[#060911]/85 p-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Daily Benchmark Insights
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {learnedInsights.map((insight, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3 text-xs leading-relaxed text-slate-300"
              >
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{insight}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
