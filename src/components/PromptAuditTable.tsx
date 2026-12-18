"use client";

import { Fragment, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Search,
  ExternalLink,
  AlertOctagon,
  ChevronDown,
  ChevronRight,
  GitPullRequest,
} from "lucide-react";
import { type PromptAuditItem } from "@/types/scan";

interface PromptAuditTableProps {
  items: PromptAuditItem[];
  onJumpToPr?: (targetHint?: string) => void;
}

type FilterTab = "all" | "missing" | "cited";

export function PromptAuditTable({ items, onJumpToPr }: PromptAuditTableProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const citedCount = items.filter((i) => i.cited).length;
  const missingCount = items.length - citedCount;

  const filtered = items.filter((item) => {
    if (filter === "cited") return item.cited;
    if (filter === "missing") return !item.cited;
    return true;
  });

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="surface-card rounded-2xl p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Search className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Buyer-Intent Prompt Audit
            </h3>
            <span className="rounded-full border border-white/[0.08] bg-[#111A2E] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-300">
              {citedCount}/{items.length} Cited
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Click any prompt row to inspect the full AI answer snippet, cited sources, and recommended action.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="inline-flex self-start rounded-xl border border-white/[0.08] bg-[#060911] p-1 text-xs">
          {(
            [
              { id: "all", label: `All (${items.length})` },
              { id: "missing", label: `Missing (${missingCount})` },
              { id: "cited", label: `Cited (${citedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                filter === tab.id
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="mt-5 overflow-x-auto rounded-xl border border-white/[0.08]">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-white/[0.08] bg-[#060911]/95 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Buyer-Intent Prompt</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Competitor Stole Spot</th>
              <th className="px-4 py-3 font-medium">Top Cited Sources</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] bg-[#060911]/45">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-xs text-slate-400"
                >
                  No prompts match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const isExpanded = expandedId === item.id;
                return (
                  <Fragment key={item.id}>
                    <tr
                      onClick={() => toggleRow(item.id)}
                      aria-expanded={isExpanded}
                      className={`cursor-pointer transition ${
                        isExpanded
                          ? "bg-[#111A2E]/75"
                          : "hover:bg-white/[0.025]"
                      }`}
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 text-slate-500">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-emerald-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-100">
                              {item.prompt}
                            </p>
                            <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                              {item.snippet}
                            </p>
                            <span className="mt-1.5 inline-block rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-400">
                              {item.intent}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        {item.cited ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Cited
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300">
                            <XCircle className="h-3.5 w-3.5" />
                            Missing
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        {item.competitorStole ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                            <AlertOctagon className="h-3.5 w-3.5" />
                            {item.competitorStole}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">
                            You own this slot
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col gap-1">
                          {item.topSources.slice(0, 2).map((src, idx) => (
                            <a
                              key={idx}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex max-w-[220px] items-center gap-1 truncate text-xs text-slate-300 transition hover:text-emerald-300"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                              <span className="truncate">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-[#0C1220]">
                        <td
                          colSpan={4}
                          className="border-t border-white/[0.06] px-6 py-4"
                        >
                          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                            <div className="space-y-2 lg:col-span-7">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                AI Answer Snippet
                              </p>
                              <p className="rounded-xl border border-white/[0.06] bg-[#060911]/80 p-3.5 text-xs leading-relaxed text-slate-200">
                                {item.snippet}
                              </p>

                              <div className="pt-1">
                                {!item.cited ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onJumpToPr) {
                                        onJumpToPr("compare");
                                      } else {
                                        document
                                          .getElementById("pr-studio")
                                          ?.scrollIntoView({ behavior: "smooth" });
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                                  >
                                    <GitPullRequest className="h-3.5 w-3.5" />
                                    Generate Comparison Page in PR
                                  </button>
                                ) : item.topSources[0] ? (
                                  <a
                                    href={item.topSources[0].url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                                  >
                                    View Live Source
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                ) : null}
                              </div>
                            </div>

                            <div className="space-y-2 lg:col-span-5">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                All Cited Sources ({item.topSources.length})
                              </p>
                              <div className="space-y-1.5">
                                {item.topSources.map((src, idx) => (
                                  <a
                                    key={idx}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#060911]/70 px-3 py-2 text-xs text-slate-300 transition hover:border-emerald-500/30 hover:text-emerald-200"
                                  >
                                    <span className="truncate">{src.title}</span>
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
