"use client";

import { useEffect, useMemo, useState } from "react";
import {
  GitPullRequest,
  Copy,
  Check,
  FileCode2,
  ExternalLink,
  Loader2,
  KeyRound,
  GitBranch,
  AlertCircle,
} from "lucide-react";
import {
  type FrameworkTarget,
  type GeneratePrResponse,
  type ScanResult,
} from "@/types/scan";
import { buildGeoPackFiles } from "@/lib/geo-templates";

interface PrStudioProps {
  scan: ScanResult | null;
}

export function PrStudio({ scan }: PrStudioProps) {
  const [framework, setFramework] = useState<FrameworkTarget>("nextjs");
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // Editable project metadata (auto-synced when a new scan completes)
  const [domain, setDomain] = useState(scan?.domain || "yourapp.com");
  const [brandName, setBrandName] = useState(scan?.brandName || "YourApp");
  const [niche, setNiche] = useState(scan?.niche || "Modern B2B SaaS platform");
  const [tagline, setTagline] = useState(
    scan?.tagline || "Ship faster workflows with automated insights."
  );
  const [competitorsText, setCompetitorsText] = useState(
    scan?.competitors.join(", ") || "Calendly, Linear, Notion"
  );

  // GitHub PR Form state
  const [repo, setRepo] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [baseBranch, setBaseBranch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [prError, setPrError] = useState<string | null>(null);
  const [prResult, setPrResult] = useState<GeneratePrResponse | null>(null);

  useEffect(() => {
    if (!scan) return;
    setDomain(scan.domain);
    setBrandName(scan.brandName);
    setNiche(scan.niche);
    setTagline(scan.tagline);
    setCompetitorsText(scan.competitors.join(", "));
  }, [scan]);

  const competitorsList = useMemo(
    () =>
      competitorsText
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
    [competitorsText]
  );

  const generatedFiles = useMemo(
    () =>
      buildGeoPackFiles(
        {
          domain,
          brandName,
          niche,
          tagline,
          competitors: competitorsList,
          prompts: scan?.promptAudit.map((p) => p.prompt),
        },
        framework
      ),
    [domain, brandName, niche, tagline, competitorsList, scan, framework]
  );

  const activeFile = generatedFiles[activeFileIndex] || generatedFiles[0];

  const handleCopyFile = async (idx: number) => {
    const file = generatedFiles[idx];
    if (!file) return;
    await navigator.clipboard.writeText(file.content);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const handleOpenPr = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrError(null);
    setPrResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/generate-pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo,
          githubToken: githubToken.trim() || undefined,
          baseBranch: baseBranch.trim() || undefined,
          framework,
          domain,
          brandName,
          niche,
          tagline,
          competitors: competitorsList,
          prompts: scan?.promptAudit.map((p) => p.prompt),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPrError(data.error || "Failed to open GitHub Pull Request.");
        return;
      }
      setPrResult(data as GeneratePrResponse);
    } catch {
      setPrError("Network error while contacting /api/generate-pr.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="pr-studio" className="scroll-mt-20">
      <div className="rounded-2xl border border-white/[0.08] bg-[#111827]/80 p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <GitPullRequest className="h-3.5 w-3.5" />
              1-Click GitHub PR Engine
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white">
              Ship Your AI Visibility Pack Directly to GitHub
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Preview or copy every generated file below, or open a live Pull Request on a fresh{" "}
              <code className="font-mono text-xs text-emerald-300">citeship/geo-pack-*</code>{" "}
              branch in one click.
            </p>
          </div>

          {/* Framework Toggle */}
          <div className="inline-flex self-start rounded-xl border border-white/10 bg-[#0B0F19] p-1 text-xs">
            <button
              type="button"
              onClick={() => setFramework("nextjs")}
              className={`rounded-lg px-3.5 py-2 font-medium transition ${
                framework === "nextjs"
                  ? "bg-emerald-500 text-slate-950 font-semibold"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Next.js App Router
            </button>
            <button
              type="button"
              onClick={() => setFramework("vite")}
              className={`rounded-lg px-3.5 py-2 font-medium transition ${
                framework === "vite"
                  ? "bg-emerald-500 text-slate-950 font-semibold"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Lovable / Vite
            </button>
          </div>
        </div>

        {/* Main 2-column layout: Code Preview + Open PR Form */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Live Code Preview Panel */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0B0F19] lg:col-span-7">
            <div className="flex flex-wrap items-center gap-1 border-b border-white/[0.08] bg-[#0F1629] px-3 py-2">
              {generatedFiles.map((file, idx) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setActiveFileIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] transition ${
                    activeFileIndex === idx
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  {file.path.split("/").pop()}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <p className="truncate font-mono text-slate-200">{activeFile.path}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {activeFile.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyFile(activeFileIndex)}
                className="ml-3 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                {copiedIdx === activeFileIndex ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy File
                  </>
                )}
              </button>
            </div>

            <pre className="max-h-[420px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeFile.content}</code>
            </pre>
          </div>

          {/* Open Live PR Form */}
          <form
            onSubmit={handleOpenPr}
            className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B0F19]/90 p-5 lg:col-span-5"
          >
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-white">
                Open Live Pull Request via Octokit
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400">
                    Domain
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400">
                  Top Competitors (comma-separated)
                </label>
                <input
                  type="text"
                  value={competitorsText}
                  onChange={(e) => setCompetitorsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="border-t border-white/[0.07] pt-3">
                <label className="block text-[11px] font-medium text-slate-300">
                  GitHub Repository (<code className="font-mono text-emerald-300">owner/repo</code>)
                </label>
                <input
                  type="text"
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  placeholder="your-org/your-saas-repo"
                  required
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <KeyRound className="h-3 w-3 text-emerald-400" />
                  GitHub PAT (Contents + Pull Requests write)
                </label>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_... or github_pat_... (optional if GITHUB_TOKEN is set)"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <GitBranch className="h-3 w-3" />
                  Base Branch (optional, auto-detects default)
                </label>
                <input
                  type="text"
                  value={baseBranch}
                  onChange={(e) => setBaseBranch(e.target.value)}
                  placeholder="main"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {prError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{prError}</span>
                </div>
              )}

              {prResult && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                  <p className="font-semibold text-emerald-300">
                    Pull Request #{prResult.prNumber} opened!
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-300">
                    Branch: {prResult.branchName} &rarr; {prResult.baseBranch}
                  </p>
                  <a
                    href={prResult.prUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 font-semibold text-emerald-300 underline hover:text-emerald-200"
                  >
                    View Live PR on GitHub
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_25px_rgba(16,185,129,0.25)] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Branch &amp; Opening PR...
                  </>
                ) : (
                  <>
                    <GitPullRequest className="h-4 w-4" />
                    Open 1-Click GitHub PR (4 Files)
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
