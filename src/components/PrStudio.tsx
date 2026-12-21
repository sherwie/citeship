"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GitPullRequest,
  Copy,
  Check,
  FileCode2,
  FileText,
  ExternalLink,
  Loader2,
  KeyRound,
  GitBranch,
  AlertCircle,
  Terminal,
  Sparkles,
  SlidersHorizontal,
  FolderTree,
  FileDiff,
} from "lucide-react";
import {
  type FrameworkTarget,
  type GeneratePrResponse,
  type ScanResult,
} from "@/types/scan";
import {
  buildGeoPackFiles,
  buildOneLineApplyCommand,
  buildSamplePrDiff,
} from "@/lib/geo-templates";

interface PrStudioProps {
  scan: ScanResult | null;
  selectedFileRequest?: { hint: string; nonce: number } | null;
  onRunSampleScan?: (domain: string) => void;
  scanningSample?: boolean;
}

function getFileDirectory(filePath: string): string {
  const parts = filePath.split("/");
  if (parts.length <= 1) return "/";
  return parts.slice(0, -1).join("/") + "/";
}

function getFileName(filePath: string): string {
  return filePath.split("/").pop() || filePath;
}

function getFileBadge(language: "markdown" | "text" | "tsx"): string {
  switch (language) {
    case "markdown":
      return "MD";
    case "tsx":
      return "TSX";
    default:
      return "TXT";
  }
}

function getDiffLineClass(line: string): string {
  if (line.startsWith("diff --git")) {
    return "border-t border-white/[0.08] bg-white/[0.06] font-bold text-white first:border-t-0";
  }
  if (
    line.startsWith("new file mode") ||
    line.startsWith("index ") ||
    line.startsWith("--- ") ||
    line.startsWith("+++ ")
  ) {
    return "bg-white/[0.03] font-medium text-slate-400";
  }
  if (line.startsWith("@@")) {
    return "bg-sky-500/10 font-medium text-sky-300";
  }
  if (line.startsWith("+")) {
    return "bg-emerald-500/10 text-emerald-300";
  }
  if (line.startsWith("-")) {
    return "bg-rose-500/10 text-rose-300";
  }
  return "text-slate-300";
}

export function PrStudio({
  scan,
  selectedFileRequest,
  onRunSampleScan,
  scanningSample = false,
}: PrStudioProps) {
  const [framework, setFramework] = useState<FrameworkTarget>("nextjs");
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState<"file" | "diff">("file");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedDiff, setCopiedDiff] = useState(false);
  const [copiedApply, setCopiedApply] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  // Editable project metadata (auto-synced when a scan completes)
  const [domain, setDomain] = useState(scan?.domain ?? "");
  const [brandName, setBrandName] = useState(scan?.brandName ?? "");
  const [niche, setNiche] = useState(scan?.niche ?? "");
  const [tagline, setTagline] = useState(scan?.tagline ?? "");
  const [competitorsText, setCompetitorsText] = useState(
    scan?.competitors.join(", ") ?? ""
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
    setPrError(null);
    setPrResult(null);
  }, [scan]);

  const competitorsList = useMemo(
    () =>
      competitorsText
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
    [competitorsText]
  );

  const previewDomain = domain.trim() || "acme.dev";
  const previewBrand = brandName.trim() || "Acme";
  const previewNiche = niche.trim() || "Developer workflow platform";
  const previewTagline =
    tagline.trim() ||
    "Automated developer infrastructure for modern product teams.";

  const missingPrompts = useMemo(
    () =>
      scan?.promptAudit
        .filter((p) => !p.cited)
        .map((p) => ({
          prompt: p.prompt,
          competitorStole: p.competitorStole,
          topSources: p.topSources,
        })),
    [scan]
  );

  const generatedFiles = useMemo(() => {
    const previewCompetitors =
      competitorsList.length > 0 ? competitorsList : ["Linear", "Jira"];
    return buildGeoPackFiles(
      {
        domain: previewDomain,
        brandName: previewBrand,
        niche: previewNiche,
        tagline: previewTagline,
        competitors: previewCompetitors,
        prompts: scan?.promptAudit.map((p) => p.prompt),
        coreFeatures: scan?.coreFeatures,
        targetAudience: scan?.targetAudience,
        integrations: scan?.integrations,
        applicationCategory: scan?.applicationCategory,
        pricingSummary: scan?.pricingSummary,
        verifiedLinks: scan?.verifiedLinks,
        socialLinks: scan?.socialLinks,
        comparisonMatrix: scan?.comparisonMatrix,
        faqs: scan?.faqs,
        missingPrompts,
      },
      framework
    );
  }, [
    previewDomain,
    previewBrand,
    previewNiche,
    previewTagline,
    competitorsList,
    scan,
    missingPrompts,
    framework,
  ]);

  const generatedFilesRef = useRef(generatedFiles);
  const lastHandledNonceRef = useRef<number | null>(null);

  useEffect(() => {
    generatedFilesRef.current = generatedFiles;
  }, [generatedFiles]);

  useEffect(() => {
    if (!selectedFileRequest) return;
    if (lastHandledNonceRef.current === selectedFileRequest.nonce) return;
    lastHandledNonceRef.current = selectedFileRequest.nonce;

    const hint = selectedFileRequest.hint;
    const files = generatedFilesRef.current;

    if (hint === "diff") {
      setPreviewMode("diff");
      return;
    }
    if (hint === "compare") {
      const compareIdx = files.findIndex(
        (file) =>
          file.path.includes("/vs/") ||
          /\/Vs[A-Za-z0-9_]*\.tsx$/i.test(file.path)
      );
      if (compareIdx !== -1) {
        setActiveFileIndex(compareIdx);
        setPreviewMode("file");
      }
      return;
    }
    if (hint === "roadmap") {
      const roadmapIdx = files.findIndex((file) =>
        file.path.toLowerCase().includes("roadmap")
      );
      if (roadmapIdx !== -1) {
        setActiveFileIndex(roadmapIdx);
        setPreviewMode("file");
      }
      return;
    }
    const matchedIdx = files.findIndex((file) => file.path === hint);
    if (matchedIdx !== -1) {
      setActiveFileIndex(matchedIdx);
      setPreviewMode("file");
    }
  }, [selectedFileRequest]);

  const safeIndex = Math.min(activeFileIndex, Math.max(generatedFiles.length - 1, 0));
  const activeFile = generatedFiles[safeIndex] || generatedFiles[0];
  const activeLines = useMemo(
    () => activeFile.content.split("\n"),
    [activeFile.content]
  );

  const samplePrDiff = useMemo(
    () => buildSamplePrDiff(generatedFiles),
    [generatedFiles]
  );
  const diffLines = useMemo(() => {
    const trimmed = samplePrDiff.endsWith("\n")
      ? samplePrDiff.slice(0, -1)
      : samplePrDiff;
    return trimmed ? trimmed.split("\n") : [];
  }, [samplePrDiff]);

  const oneLineApplyCommand = useMemo(
    () => buildOneLineApplyCommand(generatedFiles),
    [generatedFiles]
  );

  const handleCopyFile = async (idx: number) => {
    const file = generatedFiles[idx];
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Clipboard API unavailable or permission denied
    }
  };

  const handleCopyDiff = async () => {
    try {
      await navigator.clipboard.writeText(samplePrDiff);
      setCopiedDiff(true);
      setTimeout(() => setCopiedDiff(false), 1800);
    } catch {
      // Clipboard API unavailable or permission denied
    }
  };

  const handleCopyLocalApply = async () => {
    try {
      await navigator.clipboard.writeText(oneLineApplyCommand);
      setCopiedApply(true);
      setTimeout(() => setCopiedApply(false), 2000);
    } catch {
      // Clipboard API unavailable or permission denied
    }
  };

  const handleOpenPr = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrError(null);
    setPrResult(null);

    if (!domain.trim() || !brandName.trim() || !niche.trim() || !tagline.trim()) {
      setPrError(
        "Please complete Brand Name, Domain, Niche, and Tagline before opening a Pull Request."
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/generate-pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo: repo.trim(),
          githubToken: githubToken.trim() || undefined,
          baseBranch: baseBranch.trim() || undefined,
          framework,
          domain: domain.trim(),
          brandName: brandName.trim(),
          niche: niche.trim(),
          tagline: tagline.trim(),
          competitors: competitorsList,
          prompts: scan?.promptAudit.map((p) => p.prompt),
          coreFeatures: scan?.coreFeatures?.filter(Boolean),
          targetAudience: scan?.targetAudience?.trim() || undefined,
          integrations: scan?.integrations?.filter(Boolean),
          applicationCategory: scan?.applicationCategory?.trim() || undefined,
          pricingSummary: scan?.pricingSummary,
          verifiedLinks: scan?.verifiedLinks,
          socialLinks: scan?.socialLinks?.filter(Boolean),
          comparisonMatrix: scan?.comparisonMatrix,
          faqs: scan?.faqs,
          missingPrompts,
        }),
      });

      const data = (await res.json().catch(() => null)) as
        | (GeneratePrResponse & { error?: string })
        | { error?: string }
        | null;
      if (!res.ok) {
        setPrError(
          data?.error ||
            (res.status >= 500
              ? `Server error (${res.status}) while opening Pull Request. Please try again.`
              : "Failed to open GitHub Pull Request.")
        );
        return;
      }
      if (!data || !("prUrl" in data)) {
        setPrError("Unexpected response while creating the Pull Request.");
        return;
      }
      setPrResult(data as GeneratePrResponse);
    } catch {
      setPrError("Network error while creating the Pull Request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const showEmptyInvite = !scan && !manualMode;

  return (
    <section id="pr-studio" className="scroll-mt-24">
      <div className="surface-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <GitPullRequest className="h-3.5 w-3.5" />
              1-Click GitHub PR Studio
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white">
              Ship Your AI Visibility Pack Directly to GitHub
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Inspect every generated file or unified PR diff, apply all {generatedFiles.length} locally in one terminal command, or open a merge-ready Pull Request on{" "}
              <code className="font-mono text-xs text-emerald-300">
                citemerge/geo-pack-*
              </code>
              .
            </p>
          </div>

          {!showEmptyInvite && (
            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
              {!scan && (
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className="rounded-lg border border-white/[0.08] bg-[#060911] px-3 py-2 text-xs font-medium text-slate-400 transition hover:text-white"
                >
                  Back
                </button>
              )}
              <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#060911] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setFramework("nextjs")}
                  className={`rounded-lg px-3.5 py-2 font-medium transition ${
                    framework === "nextjs"
                      ? "bg-emerald-500 font-semibold text-slate-950"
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
                      ? "bg-emerald-500 font-semibold text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Lovable / Vite
                </button>
              </div>
            </div>
          )}
        </div>

        {showEmptyInvite ? (
          <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#060911]/80 p-6 sm:p-8">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Ready to generate your custom {generatedFiles.length}-file GEO Pack
                </div>
                <h3 className="text-xl font-semibold tracking-tight text-white">
                  Run an audit first, or load a live example in one click.
                </h3>
                <p className="text-sm leading-relaxed text-slate-400">
                  CiteMerge tailors your{" "}
                  <code className="font-mono text-xs text-emerald-300">
                    public/llms.txt
                  </code>
                  , AI crawler rules,{" "}
                  <code className="font-mono text-xs text-emerald-300">
                    SoftwareApplication
                  </code>{" "}
                  JSON-LD, commercial{" "}
                  <code className="font-mono text-xs text-emerald-300">
                    /vs/
                  </code>{" "}
                  comparison page, and citation roadmap directly from your live product copy, pricing, integrations, and FAQs.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={scanningSample}
                    onClick={() => onRunSampleScan?.("cal.com")}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {scanningSample ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Scanning cal.com...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Try with cal.com
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualMode(true);
                      setPreviewMode("diff");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.12] px-4 py-2.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/20"
                  >
                    <FileDiff className="h-4 w-4 text-emerald-400" />
                    Preview Sample PR Diff
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualMode(true);
                      setPreviewMode("file");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#111A2E] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-white/20 hover:bg-[#16223B]"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
                    Customize manually
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#0C1220] p-4 lg:col-span-5">
                <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3 text-xs font-medium text-slate-300">
                  <FolderTree className="h-4 w-4 text-emerald-400" />
                  Included in Every CiteMerge PR
                </div>
                <ul className="mt-3 space-y-2.5 font-mono text-xs">
                  {[
                    {
                      path: "public/llms.txt",
                      note: "Structured product dossier",
                    },
                    {
                      path: "public/robots.txt",
                      note: "GPTBot, PerplexityBot, ClaudeBot allowlist",
                    },
                    {
                      path: "src/components/SoftwareSchema.tsx",
                      note: "SoftwareApplication + FAQPage JSON-LD",
                    },
                    {
                      path: "src/app/vs/[rival]/page.tsx",
                      note: "Commercial /vs/ comparison page + FAQPage",
                    },
                    {
                      path: "docs/citemerge-citation-roadmap.md",
                      note: "Citation hit-list & n=20 checklist",
                    },
                  ].map((item) => (
                    <li
                      key={item.path}
                      className="flex flex-col gap-0.5 rounded-lg border border-white/[0.05] bg-[#060911]/80 px-3 py-2"
                    >
                      <span className="break-all text-emerald-300">
                        {item.path}
                      </span>
                      <span className="font-sans text-[11px] text-slate-400">
                        {item.note}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* GitHub-style File Browser + Code Pane */}
              <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#060911] lg:col-span-7">
                {/* Repo Window Chrome */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0C1220] px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <FolderTree className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="font-mono text-slate-300">
                      citemerge/geo-pack
                    </span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {generatedFiles.length} files
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {previewMode === "diff"
                      ? `${diffLines.length} diff lines`
                      : `${activeLines.length} lines`}
                  </span>
                </div>

                {/* Split Explorer + Code View */}
                <div className="grid flex-1 grid-cols-1 md:grid-cols-12">
                  {/* File Tree Sidebar */}
                  <div className="border-b border-white/[0.08] bg-[#090E1A] p-2.5 md:col-span-4 md:border-b-0 md:border-r">
                    <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Changed Files
                    </p>
                    <div className="space-y-1">
                      {generatedFiles.map((file, idx) => {
                        const active = previewMode === "file" && safeIndex === idx;
                        return (
                          <button
                            key={file.path}
                            type="button"
                            onClick={() => {
                              setActiveFileIndex(idx);
                              setPreviewMode("file");
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                              active
                                ? "bg-emerald-500/[0.12] text-emerald-200 ring-1 ring-emerald-500/30"
                                : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              {file.language === "tsx" ? (
                                <FileCode2
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    active ? "text-emerald-400" : "text-sky-400/80"
                                  }`}
                                />
                              ) : (
                                <FileText
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    active ? "text-emerald-400" : "text-slate-400"
                                  }`}
                                />
                              )}
                              <span className="block min-w-0">
                                <span className="block truncate font-mono text-[11px] font-medium">
                                  {getFileName(file.path)}
                                </span>
                                <span className="block truncate font-mono text-[10px] text-slate-500">
                                  {getFileDirectory(file.path)}
                                </span>
                              </span>
                            </span>
                            <span className="shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                              {getFileBadge(file.language)}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setPreviewMode("diff")}
                        className={`mt-2 flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                          previewMode === "diff"
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                            : "border-emerald-500/20 bg-emerald-500/[0.05] text-emerald-300/90 hover:border-emerald-500/35 hover:bg-emerald-500/10"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FileDiff className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span className="block min-w-0">
                            <span className="block truncate font-mono text-[11px] font-semibold">
                              PR Diff
                            </span>
                            <span className="block truncate font-mono text-[10px] text-slate-400">
                              Unified {generatedFiles.length}-file patch
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                          DIFF
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Code Viewer with File Tabs + PR Diff Tab */}
                  <div className="flex min-w-0 flex-col md:col-span-8">
                    {/* Prominent Tab Bar in Code Preview Header */}
                    <div
                      role="tablist"
                      aria-label="Generated files and PR diff"
                      className="flex flex-wrap items-center gap-1 border-b border-white/[0.08] bg-[#090E1A]/90 px-2.5 pt-2"
                    >
                      {generatedFiles.map((file, idx) => {
                        const isActive = previewMode === "file" && safeIndex === idx;
                        return (
                          <button
                            key={file.path}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => {
                              setActiveFileIndex(idx);
                              setPreviewMode("file");
                            }}
                            className={`shrink-0 rounded-t-lg border border-b-0 px-2.5 py-1.5 font-mono text-[11px] transition ${
                              isActive
                                ? "border-white/[0.12] bg-[#0C1220] font-semibold text-white"
                                : "border-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
                            }`}
                          >
                            {getFileName(file.path)}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewMode === "diff"}
                        onClick={() => setPreviewMode("diff")}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                          previewMode === "diff"
                            ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                            : "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-300 hover:bg-emerald-500/[0.12]"
                        }`}
                      >
                        <FileDiff className="h-3 w-3 text-emerald-400" />
                        PR Diff
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0C1220]/70 px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-slate-200">
                          {previewMode === "diff"
                            ? "citemerge-geo-pack.diff"
                            : activeFile.path}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {previewMode === "diff"
                            ? `Sample unified GitHub Pull Request diff across all ${generatedFiles.length} files.`
                            : activeFile.description}
                        </p>
                      </div>
                      {previewMode === "diff" ? (
                        <button
                          type="button"
                          onClick={handleCopyDiff}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.12] px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                        >
                          {copiedDiff ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Copied Diff
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy PR Diff
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCopyFile(safeIndex)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111A2E] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-[#16223B]"
                        >
                          {copiedIdx === safeIndex ? (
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
                      )}
                    </div>

                    <div className="max-h-[400px] flex-1 overflow-auto bg-[#060911] py-3 font-mono text-[12px] leading-relaxed">
                      {previewMode === "diff" ? (
                        <div className="min-w-max">
                          {diffLines.map((line, lineIdx) => (
                            <div
                              key={lineIdx}
                              className={`flex px-3 ${getDiffLineClass(line)}`}
                            >
                              <span
                                aria-hidden="true"
                                className="w-9 shrink-0 select-none pr-3 text-right text-[11px] tabular-nums text-slate-600"
                              >
                                {lineIdx + 1}
                              </span>
                              <span className="whitespace-pre">{line || " "}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="min-w-max">
                          {activeLines.map((line, lineIdx) => (
                            <div
                              key={lineIdx}
                              className="flex px-3 hover:bg-white/[0.025]"
                            >
                              <span
                                aria-hidden="true"
                                className="w-9 shrink-0 select-none pr-3 text-right text-[11px] tabular-nums text-slate-600"
                              >
                                {lineIdx + 1}
                              </span>
                              <span className="whitespace-pre text-slate-200">
                                {line || " "}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1-Line Local Apply Bar */}
                <div className="border-t border-white/[0.08] bg-[#0C1220] p-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                        1-Line Local Apply
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          No PAT Required
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Run inside your project root to write all {generatedFiles.length} generated files in 2 seconds.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLocalApply}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.12] px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      {copiedApply ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Command Copied
                        </>
                      ) : (
                        <>
                          <Terminal className="h-3.5 w-3.5" />
                          Copy 1-Line Apply Command
                        </>
                      )}
                    </button>
                  </div>
                  <div className="mt-2.5 overflow-hidden rounded-lg border border-white/[0.06] bg-[#060911] px-3 py-2 font-mono text-[11px] text-slate-400">
                    <p className="truncate">{oneLineApplyCommand}</p>
                  </div>
                </div>
              </div>

              {/* Clean 1-Click GitHub PR Form */}
              <form
                onSubmit={handleOpenPr}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#060911]/90 p-5 lg:col-span-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      Open 1-Click Pull Request
                    </h3>
                    <span className="rounded-md border border-white/[0.07] bg-[#111A2E] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                      Atomic PR
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400">
                        Brand Name
                      </label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="Cal.com"
                        required
                        className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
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
                        placeholder="cal.com"
                        required
                        className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Category / Niche
                    </label>
                    <input
                      type="text"
                      value={niche}
                      onChange={(e) => setNiche(e.target.value)}
                      placeholder="Open-source scheduling infrastructure"
                      required
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Positioning Tagline
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="Scheduling infrastructure for everyone."
                      required
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Top Competitors (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={competitorsText}
                      onChange={(e) => setCompetitorsText(e.target.value)}
                      placeholder="Calendly, SavvyCal, HubSpot Meetings"
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div className="border-t border-white/[0.07] pt-3">
                    <label className="block text-[11px] font-medium text-slate-300">
                      GitHub Repository (
                      <code className="font-mono text-emerald-300">
                        owner/repo
                      </code>
                      )
                    </label>
                    <input
                      type="text"
                      value={repo}
                      onChange={(e) => setRepo(e.target.value)}
                      placeholder="your-org/your-saas-repo"
                      required
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                      <KeyRound className="h-3 w-3 text-emerald-400" />
                      GitHub Personal Access Token
                    </label>
                    <input
                      type="password"
                      autoComplete="off"
                      value={githubToken}
                      onChange={(e) => setGithubToken(e.target.value)}
                      placeholder="ghp_... or github_pat_..."
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">
                      Requires Contents and Pull Requests write permissions. Never stored on our servers.
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <GitBranch className="h-3 w-3" />
                      Base Branch (auto-detects default if blank)
                    </label>
                    <input
                      type="text"
                      value={baseBranch}
                      onChange={(e) => setBaseBranch(e.target.value)}
                      placeholder="main"
                      className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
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
                        Pull Request #{prResult.prNumber} opened
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        {prResult.branchName} &rarr; {prResult.baseBranch}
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
                        Open 1-Click GitHub PR ({generatedFiles.length} Files)
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
