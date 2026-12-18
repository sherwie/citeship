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

const SHARE_BAR_PALETTE = ["#F59E0B", "#F43F5E", "#94A3B8", "#64748B"];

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
  const prLift = Math.max(0, scan.projectedScoreAfterPr - scan.visibilityScore);
  const topCompetitor =
    scan.promptAudit.find((p) => p.competitorStole)?.competitorStole ||
    scan.competitors[0] ||
    "competitors";

  const xPostText = `Just ran an AI Search visibility audit on ${scan.domain} with CiteShip:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
${prLift > 0 ? `- Projected Score After 1-Click PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} pts)\n` : ""}- Cited in ${citedCount}/${totalPrompts} buyer-intent prompts
- Community mentions: ${scan.socialFootprint.redditMentions} Reddit | ${scan.socialFootprint.youtubeMentions} YouTube
- Technical GEO readiness: ${scan.technicalReadiness.passedCount}/4

${
  citedCount < totalPrompts
    ? `Right now ${topCompetitor} is winning those AI recommendations. Shipping our llms.txt + JSON-LD PR today.`
    : `Strong AI citation footprint across ChatGPT and Perplexity.`
}

Audit your domain free at citeship.vercel.app`;

  const redditPostText = `I audited how ChatGPT & Perplexity rank ${scan.brandName} (${scan.domain}) - here are the numbers:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
${prLift > 0 ? `- Projected Score After 1-Click PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} pts)\n` : ""}- Buyer-Intent Prompts Cited: ${citedCount} out of ${totalPrompts}
- Top rival winning uncited prompts: ${topCompetitor}
- Technical checks passed: ${scan.technicalReadiness.passedCount}/4 (llms.txt: ${
    scan.technicalReadiness.hasLlmsTxt ? "Yes" : "Missing"
  }, SoftwareApplication JSON-LD: ${
    scan.technicalReadiness.hasSoftwareSchema ? "Yes" : "Missing"
  }, SSR HTML: ${scan.technicalReadiness.ssrHtmlPassed ? "Pass" : "Fail"})
- Social citations found: ${scan.socialFootprint.redditMentions} Reddit threads, ${
    scan.socialFootprint.youtubeMentions
  } YouTube videos

Sharing our scorecard in case other SaaS teams are tracking AI Search visibility. Happy to share the llms.txt + JSON-LD schema PR we generated on citeship.vercel.app.`;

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

    // 1. Dark obsidian gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#060911");
    bgGrad.addColorStop(0.55, "#0C1220");
    bgGrad.addColorStop(1, "#111A2E");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle architectural grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.028)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // 3. Soft emerald spotlight glows
    const topGlow = ctx.createRadialGradient(260, 80, 10, 260, 80, 480);
    topGlow.addColorStop(0, "rgba(16, 185, 129, 0.16)");
    topGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);

    const gaugeGlow = ctx.createRadialGradient(974, 214, 20, 974, 214, 280);
    gaugeGlow.addColorStop(0, "rgba(16, 185, 129, 0.14)");
    gaugeGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = gaugeGlow;
    ctx.fillRect(0, 0, W, H);

    // 4. Outer obsidian card frame
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 24);
    ctx.fillStyle = "rgba(12, 18, 32, 0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 5. Header row: CiteShip emblem + title + URL
    drawRoundedRect(ctx, 64, 52, 34, 34, 9);
    ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(81, 60);
    ctx.lineTo(89, 64.5);
    ctx.lineTo(89, 73.5);
    ctx.lineTo(81, 78);
    ctx.lineTo(73, 73.5);
    ctx.lineTo(73, 64.5);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText("CiteShip", 110, 77);

    ctx.fillStyle = "#64748B";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillText("AI SEARCH VISIBILITY SCORECARD", 232, 75);

    ctx.textAlign = "right";
    ctx.fillStyle = "#34D399";
    ctx.font = "600 16px monospace";
    ctx.fillText("citeship.vercel.app", W - 64, 75);
    ctx.textAlign = "left";

    // 6. Domain Pill + Brand/Niche
    const domainText = scan.domain.slice(0, 32);
    const pillWidth = Math.max(240, Math.min(460, domainText.length * 15 + 48));
    drawRoundedRect(ctx, 64, 104, pillWidth, 44, 12);
    ctx.fillStyle = "rgba(17, 26, 46, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 22px monospace";
    ctx.fillText(domainText, 84, 134);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 19px Inter, system-ui, sans-serif";
    ctx.fillText(
      `${scan.brandName}  |  ${scan.niche.slice(0, 44)}`,
      64,
      180
    );

    // 7. Competitor Share of Voice Panel (Left)
    drawRoundedRect(ctx, 64, 204, 716, 106, 14);
    ctx.fillStyle = "rgba(6, 9, 17, 0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#94A3B8";
    ctx.font = "700 12px Inter, system-ui, sans-serif";
    ctx.fillText("COMPETITOR SHARE OF VOICE", 84, 230);

    const shareEntries = (scan.competitorShareOfVoice || []).slice(0, 4);
    const sumPct = shareEntries.reduce((s, e) => s + e.percentage, 0);
    const scale = sumPct > 100 ? 100 / sumPct : 1;
    const barX = 84;
    const barY = 244;
    const barW = 676;
    const barH = 14;

    drawRoundedRect(ctx, barX, barY, barW, barH, 7);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, barX, barY, barW, barH, 7);
    ctx.clip();

    let cursorX = barX;
    let nonBrandColorIdx = 0;
    const entryColors = shareEntries.map((entry) => {
      if (entry.isBrand) return "#10B981";
      const color =
        SHARE_BAR_PALETTE[
          Math.min(nonBrandColorIdx, SHARE_BAR_PALETTE.length - 1)
        ];
      nonBrandColorIdx += 1;
      return color;
    });

    shareEntries.forEach((entry, i) => {
      const segW = Math.round(((entry.percentage * scale) / 100) * barW);
      if (segW <= 0) return;
      ctx.fillStyle = entryColors[i];
      ctx.fillRect(cursorX, barY, segW, barH);
      cursorX += segW;
    });
    ctx.restore();

    // Share of voice legend
    let legendX = 84;
    shareEntries.forEach((entry, i) => {
      const label = `${entry.name.slice(0, 14)} ${entry.percentage}%`;
      ctx.fillStyle = entryColors[i];
      ctx.beginPath();
      ctx.arc(legendX + 5, 286, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = entry.isBrand ? "#34D399" : "#CBD5E1";
      ctx.font = entry.isBrand
        ? "700 13px Inter, system-ui, sans-serif"
        : "500 13px Inter, system-ui, sans-serif";
      ctx.fillText(label, legendX + 16, 290);
      legendX += Math.max(120, label.length * 8.2 + 34);
    });

    // 8. Three KPI Cards (Left)
    const cards = [
      {
        label: "BUYER PROMPTS CITED",
        value: `${citedCount} / ${totalPrompts}`,
        sub: `Top rival: ${topCompetitor.slice(0, 16)}`,
      },
      {
        label: "SOCIAL FOOTPRINT",
        value: `${scan.socialFootprint.redditMentions} Reddit`,
        sub: `${scan.socialFootprint.youtubeMentions} YouTube videos`,
      },
      {
        label: "TECHNICAL GEO",
        value: `${scan.technicalReadiness.passedCount} / 4 Passed`,
        sub: scan.technicalReadiness.hasLlmsTxt
          ? "llms.txt active"
          : "llms.txt missing",
      },
    ];

    cards.forEach((card, idx) => {
      const cardX = 64 + idx * 244;
      const cardY = 328;
      drawRoundedRect(ctx, cardX, cardY, 228, 130, 14);
      ctx.fillStyle = "rgba(17, 26, 46, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#94A3B8";
      ctx.font = "700 12px Inter, system-ui, sans-serif";
      ctx.fillText(card.label, cardX + 18, cardY + 30);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 28px Inter, system-ui, sans-serif";
      ctx.fillText(card.value, cardX + 18, cardY + 76);

      ctx.fillStyle = "#34D399";
      ctx.font = "500 14px Inter, system-ui, sans-serif";
      ctx.fillText(card.sub, cardX + 18, cardY + 108);
    });

    // 9. Right Gauge + Status + Projected Post-PR Pill
    const cx = 974;
    const cy = 214;
    const r = 92;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 16;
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
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 58px Inter, system-ui, sans-serif";
    ctx.fillText(String(scan.visibilityScore), cx, cy + 14);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 16px Inter, system-ui, sans-serif";
    ctx.fillText("OUT OF 100", cx, cy + 44);

    // Status pill
    drawRoundedRect(ctx, cx - 115, 332, 230, 38, 19);
    ctx.fillStyle = "rgba(17, 26, 46, 0.9)";
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = accentColor;
    ctx.font = "700 15px Inter, system-ui, sans-serif";
    ctx.fillText(scan.statusBadge.toUpperCase(), cx, 356);

    // Projected post-PR score pill
    drawRoundedRect(ctx, cx - 140, 384, 280, 42, 12);
    ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#34D399";
    ctx.font = "700 15px Inter, system-ui, sans-serif";
    const projectedLabel =
      prLift > 0
        ? `AFTER PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} PTS)`
        : `PR-READY SCORE: ${scan.projectedScoreAfterPr}/100`;
    ctx.fillText(projectedLabel, cx, 410);
    ctx.textAlign = "left";

    // 10. Technical Check Strip at Bottom
    const checks = [
      { label: "llms.txt", ok: scan.technicalReadiness.hasLlmsTxt },
      { label: "JSON-LD Schema", ok: scan.technicalReadiness.hasSoftwareSchema },
      {
        label: "AI Crawlers Open",
        ok: scan.technicalReadiness.robotsAllowsAiCrawlers,
      },
      { label: "SSR HTML", ok: scan.technicalReadiness.ssrHtmlPassed },
    ];

    checks.forEach((chk, idx) => {
      const x = 64 + idx * 272;
      const y = 480;
      drawRoundedRect(ctx, x, y, 256, 50, 12);
      ctx.fillStyle = chk.ok
        ? "rgba(16, 185, 129, 0.11)"
        : "rgba(244, 63, 94, 0.11)";
      ctx.fill();
      ctx.strokeStyle = chk.ok
        ? "rgba(16, 185, 129, 0.38)"
        : "rgba(244, 63, 94, 0.38)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = chk.ok ? "#34D399" : "#FB7185";
      ctx.font = "700 16px Inter, system-ui, sans-serif";
      ctx.fillText(`${chk.ok ? "PASS" : "MISS"}  ${chk.label}`, x + 18, y + 31);
    });

    // 11. Footer
    ctx.fillStyle = "#64748B";
    ctx.font = "500 15px Inter, system-ui, sans-serif";
    ctx.fillText(
      "Stop losing high-intent buyers to AI answers.",
      64,
      572
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillText("citeship.vercel.app", W - 64, 572);
    ctx.textAlign = "left";
  }, [open, scan, citedCount, totalPrompts, prLift, topCompetitor]);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="surface-card max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-emerald-400" />
            <h3 className="text-lg font-semibold text-white">
              AI Visibility Scorecard (1200x630 PNG)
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
        <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.1] bg-[#060911]">
          <canvas
            ref={canvasRef}
            className="h-auto w-full"
            style={{ aspectRatio: "1200 / 630" }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Rendered locally at 1200x630 OpenGraph dimensions for X, LinkedIn, and Reddit.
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
        <div className="mt-6 rounded-xl border border-white/[0.08] bg-[#060911]/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0C1220] p-0.5 text-xs">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111A2E] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-[#16223B]"
            >
              {copiedPost ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Post Text
                </>
              )}
            </button>
          </div>

          <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3.5 font-sans text-xs leading-relaxed text-slate-200">
            {postTab === "x" ? xPostText : redditPostText}
          </pre>
        </div>
      </div>
    </div>
  );
}
