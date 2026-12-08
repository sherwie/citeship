"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, Search, ExternalLink, AlertOctagon } from "lucide-react";
import { type PromptAuditItem } from "@/types/scan";

interface PromptAuditTableProps {
  items: PromptAuditItem[];
  tavilyMode: "live" | "fallback";
}

type FilterTab = "all" | "missing" | "cited";

export function PromptAuditTable({ items, tavilyMode }: PromptAuditTableProps) {
  const [filter, setFilter] = useState<FilterTab>("all");

  const citedCount = items.filter((i) => i.cited).length;
  const missingCount = items.length - citedCount;

  const filtered = items.filter((item) => {
    if (filter === "cited") return item.cited;
    if (filter === "missing") return !item.cited;
    return true;
  });

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#111827]/80 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Search className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">
              Live Buyer-Intent Prompt Audit
            </h3>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                tavilyMode === "live"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-white/[0.04] text-slate-400"
              }`}
            >
              {tavilyMode === "live" ? "Tavily Live" : "Demo Preview"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            High-intent queries buyers ask ChatGPT, Perplexity, and Gemini before picking a tool.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="inline-flex self-start rounded-xl border border-white/10 bg-[#0B0F19] p-1 text-xs">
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
      <div className="mt-5 overflow-x-auto rounded-xl border border-white/[0.07]">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-white/[0.07] bg-[#0B0F19]/90 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Buyer-Intent Prompt</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Competitor Stole Spot</th>
              <th className="px-4 py-3 font-medium">Top Cited Sources</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] bg-[#0B0F19]/40">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-400">
                  No prompts match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-slate-100">{item.prompt}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {item.snippet}
                    </p>
                    <span className="mt-1.5 inline-block rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-400">
                      {item.intent}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 align-top whitespace-nowrap">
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

                  <td className="px-4 py-3.5 align-top whitespace-nowrap">
                    {item.competitorStole ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                        <AlertOctagon className="h-3.5 w-3.5" />
                        {item.competitorStole}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">You own this slot</span>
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
                          className="inline-flex max-w-[220px] items-center gap-1 truncate text-xs text-slate-300 transition hover:text-emerald-300"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
