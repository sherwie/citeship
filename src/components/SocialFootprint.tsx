"use client";

import { MessageSquare, Youtube, ExternalLink, Radio } from "lucide-react";
import { type SocialFootprint } from "@/types/scan";

interface SocialFootprintProps {
  footprint: SocialFootprint;
  brandName: string;
}

export function SocialFootprintCard({
  footprint,
  brandName,
}: SocialFootprintProps) {
  const samples = [
    ...footprint.redditSamples,
    ...footprint.youtubeSamples,
  ].slice(0, 4);

  return (
    <div className="surface-card flex flex-col rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-semibold text-white">
            Social Citation Footprint
          </h3>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            footprint.mode === "live"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-white/10 bg-[#111A2E] text-slate-300"
          }`}
        >
          {footprint.mode === "live" ? "Live Index" : "Index Snapshot"}
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        AI engines weight independent Reddit threads and YouTube walkthroughs heavily when deciding which SaaS tools to cite.
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-orange-400">
            <MessageSquare className="h-4 w-4" />
            Reddit Mentions
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-white">
            {footprint.redditMentions.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Threads referencing {brandName}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#060911]/75 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-rose-400">
            <Youtube className="h-4 w-4" />
            YouTube Mentions
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-white">
            {footprint.youtubeMentions.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Product reviews and demos
          </p>
        </div>
      </div>

      {samples.length > 0 ? (
        <div className="mt-4 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Indexed Community Threads &amp; Videos
          </p>
          {samples.map((sample, idx) => (
            <a
              key={`${sample.source}-${idx}`}
              href={sample.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#060911]/60 px-3 py-2 text-xs text-slate-300 transition hover:border-white/[0.15] hover:bg-[#111A2E]/70 hover:text-white"
            >
              <span className="truncate">
                <span
                  className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    sample.source === "reddit"
                      ? "bg-orange-500/15 text-orange-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {sample.meta || sample.source}
                </span>
                {sample.title}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            </a>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#060911]/55 p-3.5 text-xs text-slate-400">
          No recent public discussions were indexed for {brandName}. Building authentic product walkthroughs and comparison threads boosts off-site citation trust.
        </div>
      )}

      <p className="mt-auto pt-4 text-[11px] text-slate-500">
        Pairing strong off-site proof with structured on-site GEO files maximizes AI recommendation rates.
      </p>
    </div>
  );
}
