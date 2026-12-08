"use client";

import { useEffect, useRef, useState } from "react";
import { X, Download, Copy, Check, Share2 } from "lucide-react";
import { type ScanResult } from "@/types/scan";

interface ViralScorecardModalProps {
  scan: ScanResult;
  open: boolean;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ViralScorecardModal({
  scan,
  open,
  onClose,
}: ViralScorecardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [postTab, setPostTab] = useState<"x" | "reddit">("x");
  const [copiedPost, setCopiedPost] = useState(false);

  const citedCount = scan.promptAudit.filter((p) => p.cited).length;
  const totalPrompts = scan.promptAudit.length;
  const topCompetitor =
    scan.promptAudit.find((p) => p.competitorStole)?.competitorStole ||
    scan.competitors[0] ||
    "competitors";

  const xPostText = `Just ran an AI Search visibility audit on ${scan.domain} with CiteShip:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
- Cited in ${citedCount}/${totalPrompts} buyer-intent prompts
- Reddit mentions: ${scan.socialFootprint.redditMentions} | YouTube mentions: ${scan.socialFootprint.youtubeMentions}
- Technical GEO readiness: ${scan.technicalReadiness.passedCount}/4

${
  citedCount < totalPrompts
    ? `Right now ${topCompetitor} is stealing our AI recommendations. Shipping our llms.txt + JSON-LD PR today.`
    : `Solid AI citation footprint across ChatGPT and Perplexity!`
}

Check if AI Search knows your app exists (free, zero signup):`;

  const redditPostText = `I audited how ChatGPT & Perplexity see ${scan.brandName} (${scan.domain}) - here is what I found:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
- Buyer-Intent Prompts Cited: ${citedCount} out of ${totalPrompts}
- Biggest competitor taking our spot: ${topCompetitor}
- Technical checks passed: ${scan.technicalReadiness.passedCount}/4 (llms.txt: ${
    scan.technicalReadiness.hasLlmsTxt ? "Yes" : "Missing"
  }, SoftwareApplication JSON-LD: ${
    scan.technicalReadiness.hasSoftwareSchema ? "Yes" : "Missing"
  }, SSR HTML: ${scan.technicalReadiness.ssrHtmlPassed ? "Pass" : "Fail"})
- Social citations found: ${scan.socialFootprint.redditMentions} Reddit mentions, ${
    scan.socialFootprint.youtubeMentions
  } YouTube mentions

Sharing the scorecard in case other founders are tracking GEO / AI Search visibility. Happy to share the llms.txt + schema PR setup we are shipping next.`;

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#0B0F19");
    bgGrad.addColorStop(1, "#111A2E");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle emerald glow top-left
    const glow = ctx.createRadialGradient(220, 120, 20, 220, 120, 460);
    glow.addColorStop(0, "rgba(16, 185, 129, 0.22)");
    glow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer frame
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 24);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header brand
    ctx.fillStyle = "#10B981";
    ctx.font = "700 26px Inter, system-ui, sans-serif";
    ctx.fillText("CiteShip", 64, 88);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 20px Inter, system-ui, sans-serif";
    ctx.fillText("AI SEARCH VISIBILITY SCORECARD", 190, 88);

    // Domain pill
    drawRoundedRect(ctx, 64, 118, 420, 48, 12);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText(scan.domain.slice(0, 30), 84, 150);

    // Brand niche
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 22px Inter, system-ui, sans-serif";
    ctx.fillText(
      `${scan.brandName}  |  ${scan.niche.slice(0, 44)}`,
      64,
      212
    );

    // Score circle on right
    const cx = 975;
    const cy = 240;
    const r = 112;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 18;
    ctx.stroke();

    const accentColor =
      scan.visibilityScore >= 80
        ? "#10B981"
        : scan.visibilityScore >= 60
        ? "#38BDF8"
        : scan.visibilityScore >= 30
        ? "#F59E0B"
        : "#F43F5E";

    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + (scan.visibilityScore / 100) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 68px Inter, system-ui, sans-serif";
    ctx.fillText(String(scan.visibilityScore), cx, cy + 16);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 20px Inter, system-ui, sans-serif";
    ctx.fillText("OUT OF 100", cx, cy + 50);

    // Status badge below gauge
    drawRoundedRect(ctx, cx - 110, cy + 132, 220, 40, 20);
    ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = accentColor;
    ctx.font = "700 18px Inter, system-ui, sans-serif";
    ctx.fillText(scan.statusBadge.toUpperCase(), cx, cy + 158);
    ctx.textAlign = "left";

    // 3 Metric cards on left
    const cards = [
      {
        label: "BUYER PROMPTS CITED",
        value: `${citedCount} / ${totalPrompts}`,
        sub: `Top rival: ${topCompetitor.slice(0, 18)}`,
      },
      {
        label: "SOCIAL FOOTPRINT",
        value: `${scan.socialFootprint.redditMentions} Reddit`,
        sub: `${scan.socialFootprint.youtubeMentions} YouTube mentions`,
      },
      {
        label: "TECHNICAL GEO",
        value: `${scan.technicalReadiness.passedCount} / 4 Passed`,
        sub: scan.technicalReadiness.hasLlmsTxt ? "llms.txt present" : "llms.txt missing",
      },
    ];

    cards.forEach((card, idx) => {
      const cardX = 64 + idx * 244;
      const cardY = 262;
      drawRoundedRect(ctx, cardX, cardY, 228, 152, 16);
      ctx.fillStyle = "rgba(17, 24, 39, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#94A3B8";
      ctx.font = "700 13px Inter, system-ui, sans-serif";
      ctx.fillText(card.label, cardX + 20, cardY + 34);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 32px Inter, system-ui, sans-serif";
      ctx.fillText(card.value, cardX + 20, cardY + 86);

      ctx.fillStyle = "#10B981";
      ctx.font = "500 15px Inter, system-ui, sans-serif";
      ctx.fillText(card.sub, cardX + 20, cardY + 124);
    });

    // Technical check strip at bottom
    const checks = [
      { label: "llms.txt", ok: scan.technicalReadiness.hasLlmsTxt },
      { label: "JSON-LD Schema", ok: scan.technicalReadiness.hasSoftwareSchema },
      { label: "AI Crawlers Open", ok: scan.technicalReadiness.robotsAllowsAiCrawlers },
      { label: "SSR HTML", ok: scan.technicalReadiness.ssrHtmlPassed },
    ];

    checks.forEach((chk, idx) => {
      const x = 64 + idx * 270;
      const y = 468;
      drawRoundedRect(ctx, x, y, 252, 54, 12);
      ctx.fillStyle = chk.ok
        ? "rgba(16, 185, 129, 0.12)"
        : "rgba(244, 63, 94, 0.12)";
      ctx.fill();
      ctx.strokeStyle = chk.ok
        ? "rgba(16, 185, 129, 0.4)"
        : "rgba(244, 63, 94, 0.4)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = chk.ok ? "#34D399" : "#FB7185";
      ctx.font = "700 18px Inter, system-ui, sans-serif";
      ctx.fillText(`${chk.ok ? "PASS" : "MISS"}  ${chk.label}`, x + 18, y + 34);
    });

    // Footer
    ctx.fillStyle = "#64748B";
    ctx.font = "500 16px Inter, system-ui, sans-serif";
    ctx.fillText(
      "Audited with CiteShip | Does AI Search even know your app exists?",
      64,
      574
    );
  }, [open, scan, citedCount, totalPrompts, topCompetitor]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `citeship-scorecard-${scan.domain}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleCopyPost = async () => {
    const text = postTab === "x" ? xPostText : redditPostText;
    await navigator.clipboard.writeText(text);
    setCopiedPost(true);
    setTimeout(() => setCopiedPost(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0F1629] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-emerald-400" />
            <h3 className="text-lg font-semibold text-white">
              Viral AI Visibility Scorecard (1200x630 PNG)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Canvas Preview */}
        <div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-[#0B0F19]">
          <canvas
            ref={canvasRef}
            className="h-auto w-full"
            style={{ aspectRatio: "1200 / 630" }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Rendered locally at crisp 1200x630 OpenGraph dimensions for X, LinkedIn, and Reddit.
          </p>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Download className="h-4 w-4" />
            Download 1200x630 PNG
          </button>
        </div>

        {/* Copyable Launch Post */}
        <div className="mt-6 rounded-xl border border-white/10 bg-[#0B0F19]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#111827] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPostTab("x")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  postTab === "x"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                X / Twitter Post
              </button>
              <button
                type="button"
                onClick={() => setPostTab("reddit")}
                className={`rounded-md px-3 py-1 font-medium transition ${
                  postTab === "reddit"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Reddit Launch Post
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyPost}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              {copiedPost ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Post Text
                </>
              )}
            </button>
          </div>

          <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#111827]/70 p-3 font-sans text-xs leading-relaxed text-slate-200">
            {postTab === "x" ? xPostText : redditPostText}
          </pre>
        </div>
      </div>
    </div>
  );
}
