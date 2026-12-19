"use client";

import { ArrowUpRight, CalendarCheck, Search } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060911]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="#top" className="group flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-[#0C1220] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_0_24px_rgba(16,185,129,0.16)] transition group-hover:border-emerald-400/50">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-emerald-400"
            >
              <path
                d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M12 8V16M8 12H16"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-white">
            Cite<span className="text-emerald-400">Merge</span>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 text-[13px] font-medium text-slate-400 md:flex"
        >
          <a href="#scanner" className="transition hover:text-white">
            Teardown
          </a>
          <a href="#how-it-works" className="transition hover:text-white">
            How It Works
          </a>
          <a href="#pr-studio" className="transition hover:text-white">
            PR Diff Studio
          </a>
          <a href="#pricing" className="transition hover:text-white">
            Sprints
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#scanner"
            className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-[#111A2E] hover:text-white sm:inline-flex"
          >
            <Search className="h-3.5 w-3.5 text-slate-400" />
            Run Teardown
          </a>
          <a
            href="#pricing"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400"
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Book Sprint
            <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </header>
  );
}
