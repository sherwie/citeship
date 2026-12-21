"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Download,
  Copy,
  Check,
  Share2,
  Link2,
  Mail,
  Video,
  User,
  Image as ImageIcon,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { type ScanResult } from "@/types/scan";
import { TeardownVideoStudio } from "@/components/TeardownVideoStudio";

interface ViralScorecardModalProps {
  scan: ScanResult;
  open: boolean;
  onClose: () => void;
}

type KitTab = "touch1" | "touch2" | "linkedin" | "x" | "reddit";
type MediaMode = "video" | "scorecard";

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

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const suffix = "...";
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = text.slice(0, mid) + suffix;
    if (ctx.measureText(candidate).width <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return text.slice(0, Math.max(0, low)).trimEnd() + suffix;
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const SHARE_BAR_PALETTE = ["#F59E0B", "#F43F5E", "#94A3B8", "#64748B"];

export function ViralScorecardModal({
  scan,
  open,
  onClose,
}: ViralScorecardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mediaMode, setMediaMode] = useState<MediaMode>("video");
  const [postTab, setPostTab] = useState<KitTab>("touch1");
  const [prospectFirstName, setProspectFirstName] = useState("");
  const [origin, setOrigin] = useState("https://citemerge.com");
  const [copiedPost, setCopiedPost] = useState(false);
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    setProspectFirstName("");
  }, [scan.id]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const displayHost = origin.replace(/^https?:\/\//, "").replace(/\/$/, "") || "citemerge.com";
  const teardownUrl = `${origin.replace(/\/$/, "")}/?domain=${encodeURIComponent(scan.domain)}`;

  const citedCount = scan.promptAudit.filter((p) => p.cited).length;
  const totalPrompts = scan.promptAudit.length;
  const prLift = Math.max(0, scan.projectedScoreAfterPr - scan.visibilityScore);

  const firstMissingPrompt = scan.promptAudit.find((p) => !p.cited);
  const stolenPrompt =
    firstMissingPrompt?.prompt ||
    scan.promptAudit[0]?.prompt ||
    `best ${scan.niche.toLowerCase()} platforms`;

  const compA =
    scan.promptAudit.find((p) => p.competitorStole?.trim())?.competitorStole?.trim() ||
    scan.competitors[0]?.trim() ||
    "your top competitor";

  const compB =
    scan.competitors.find(
      (c) => c.trim() && c.trim().toLowerCase() !== compA.toLowerCase()
    )?.trim() ||
    scan.promptAudit.find(
      (p) =>
        p.competitorStole?.trim() &&
        p.competitorStole.trim().toLowerCase() !== compA.toLowerCase()
    )?.competitorStole?.trim() ||
    "category leaders";

  const todoCount = scan.fixPriorityQueue.filter((item) => item.status === "todo").length;
  const gapCount = todoCount > 0 ? todoCount : 3;
  const prospectName = prospectFirstName.trim() || "[Name]";

  const rawCompASlug = compA
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const compASlug =
    compA.toLowerCase() === "your top competitor" || !rawCompASlug
      ? "competitor"
      : rawCompASlug;

  const sanitizeNoLinkText = (value: string) =>
    value
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/\bmailto:\S+/gi, "")
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "")
      .replace(/https?:\/\/\S+/gi, "")
      .replace(/\bwww\.\S+/gi, "")
      .replace(/\b(?:[a-zA-Z0-9-]+\.)*([a-zA-Z0-9-]+)\.[a-z]{2,10}\b/gi, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();

  const touch1ProspectName = sanitizeNoLinkText(prospectFirstName) || "[Name]";
  const touch1Brand = sanitizeNoLinkText(scan.brandName) || "your brand";
  const touch1CompA = sanitizeNoLinkText(compA) || "your top competitor";
  const touch1CompB = sanitizeNoLinkText(compB) || "category leaders";
  const touch1Prompt = sanitizeNoLinkText(stolenPrompt) || "your core category";
  const isFullyCited = totalPrompts > 0 && citedCount === totalPrompts;

  const subjectLine = isFullyCited
    ? `Quick AI visibility upgrade for ${touch1Brand}`
    : `ChatGPT + Perplexity skipped ${touch1Brand}`;
  const touch2SubjectLine = `Re: ${subjectLine}`;

  const gapWord = gapCount === 1 ? "gap" : "gaps";
  const upgradeWord = gapCount === 1 ? "upgrade" : "upgrades";
  const redditThreadLabel = `${scan.socialFootprint.redditMentions} ${
    scan.socialFootprint.redditMentions === 1 ? "Reddit thread" : "Reddit threads"
  }`;
  const youtubeVideoLabel = `${scan.socialFootprint.youtubeMentions} ${
    scan.socialFootprint.youtubeMentions === 1 ? "YouTube video" : "YouTube videos"
  }`;

  const touch1EmailText = isFullyCited
    ? [
        `Hey ${touch1ProspectName},`,
        `I audited AI search visibility today. Your team is already showing up for "${touch1Prompt}", and I spotted ${gapCount} technical/comparison ${upgradeWord} to lock in category share against ${touch1CompA}.`,
        `I drafted a ready-to-merge GitHub PR (competitor comparison page + schema) plus a 24-second video breakdown. Mind if I send it over?`,
      ].join("\n\n")
    : [
        `Hey ${touch1ProspectName},`,
        `I audited AI search visibility for "${touch1Prompt}" today. ChatGPT and Perplexity recommended ${touch1CompA} and ${touch1CompB}, and skipped ${touch1Brand}.`,
        `I ran a quick technical GEO scan, found ${gapCount} concrete ${gapWord}, and drafted a ready-to-merge GitHub PR (competitor comparison page + schema) plus a 24-second video breakdown. Mind if I send it over?`,
      ].join("\n\n");

  const touch2EmailText = [
    `Hey ${prospectName},`,
    `Here is the 24-second AI visibility teardown video (attached) and the live interactive breakdown + sample GitHub PR diff for ${scan.brandName}: ${teardownUrl}`,
    `An engineer can merge the sample /vs/ comparison page and schema patch in 10 minutes for free.`,
    `If you want us to fix your top 10 buyer prompts and ship the full PR pack in 7 days, just reply "sprint" and I will send the scope.`,
  ].join("\n\n");

  const linkedInDmText = isFullyCited
    ? [
        `Hey ${prospectName}, I asked ChatGPT and Perplexity "${stolenPrompt}" today. ${scan.brandName} is already cited, and I spotted ${gapCount} technical/comparison ${upgradeWord} to defend and grow share against ${compA}.`,
        `I drafted a ready-to-merge /vs/${compASlug} comparison page, schema update, and citation roadmap.`,
        `Here is the 24-second teardown video (attached) plus the live interactive breakdown and sample GitHub PR diff: ${teardownUrl}`,
        `An engineer can merge the sample patch in 10 minutes for free. Want the full top-10 prompt PR pack shipped in 7 days? Reply "sprint" and I will send the scope.`,
      ].join("\n\n")
    : [
        `Hey ${prospectName}, I asked ChatGPT and Perplexity "${stolenPrompt}" today. They recommended ${compA} and ${compB}, and skipped ${scan.brandName}.`,
        `I ran a quick technical GEO scan and found ${gapCount} concrete ${gapWord} (/vs/${compASlug} comparison page, schema, and citation gaps).`,
        `Here is the 24-second teardown video (attached) plus the live interactive breakdown and sample GitHub PR diff: ${teardownUrl}`,
        `An engineer can merge the sample patch in 10 minutes for free. Want the full top-10 prompt PR pack shipped in 7 days? Reply "sprint" and I will send the scope.`,
      ].join("\n\n");

  const xPostText = `Just ran an AI Search visibility teardown on ${scan.domain} with CiteMerge:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
${prLift > 0 ? `- Projected Score After 1-Click PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} pts)\n` : ""}- Cited in ${citedCount}/${totalPrompts} buyer-intent prompts
- Community mentions: ${scan.socialFootprint.redditMentions} Reddit | ${scan.socialFootprint.youtubeMentions} YouTube
- Technical GEO readiness: ${scan.technicalReadiness.passedCount}/${scan.technicalReadiness.totalChecks}

${
  citedCount < totalPrompts
    ? `Right now ${compA} is winning those AI recommendations. Drafted the /vs/${compASlug} comparison + JSON-LD PR diff to close the gap.`
    : `Strong AI citation footprint across ChatGPT and Perplexity.`
}

Run a free teardown: ${teardownUrl}`;

  const redditPostText = `I audited how ChatGPT and Perplexity rank ${scan.brandName} (${scan.domain}) - here are the numbers:

- AI Visibility Score: ${scan.visibilityScore}/100 (${scan.statusBadge})
${prLift > 0 ? `- Projected Score After 1-Click PR: ${scan.projectedScoreAfterPr}/100 (+${prLift} pts)\n` : ""}- Buyer-Intent Prompts Cited: ${citedCount} out of ${totalPrompts}
${
  isFullyCited
    ? `- Key category competitors benchmarked: ${compA}, ${compB}`
    : `- Top rivals winning uncited prompts: ${compA}, ${compB}`
}
- Technical checks passed: ${scan.technicalReadiness.passedCount}/${scan.technicalReadiness.totalChecks} (llms.txt: ${
    scan.technicalReadiness.hasLlmsTxt ? "Yes" : "Missing"
  }, SoftwareApplication JSON-LD: ${
    scan.technicalReadiness.hasSoftwareSchema ? "Yes" : "Missing"
  }, SSR HTML: ${scan.technicalReadiness.ssrHtmlPassed ? "Pass" : "Fail"})
- Social citations found: ${redditThreadLabel}, ${youtubeVideoLabel}

Sharing the live teardown and sample GitHub PR diff from CiteMerge here: ${teardownUrl}`;

  useEffect(() => {
    if (!open || mediaMode !== "scorecard") return;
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

    // 5. Header row: CiteMerge emblem + title + URL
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
    ctx.fillText("CiteMerge", 110, 77);

    ctx.fillStyle = "#64748B";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillText("AI SEARCH VISIBILITY SCORECARD", 252, 75);

    ctx.textAlign = "right";
    ctx.fillStyle = "#34D399";
    ctx.font = "600 16px monospace";
    ctx.fillText(fitCanvasText(ctx, displayHost, 540), W - 64, 75);
    ctx.textAlign = "left";

    // 6. Domain Pill + Brand/Niche
    const pillMaxW = 716;
    ctx.font = "700 22px monospace";
    const domainText = fitCanvasText(ctx, scan.domain, pillMaxW - 40);
    const pillWidth = Math.max(
      240,
      Math.min(pillMaxW, ctx.measureText(domainText).width + 40)
    );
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
      fitCanvasText(ctx, `${scan.brandName}  |  ${scan.niche}`, 716),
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

    // Share of voice legend (bounded inside barW)
    const legendSlotW =
      shareEntries.length > 0 ? barW / shareEntries.length : barW;
    shareEntries.forEach((entry, i) => {
      const itemX = barX + i * legendSlotW;
      ctx.font = entry.isBrand
        ? "700 13px Inter, system-ui, sans-serif"
        : "500 13px Inter, system-ui, sans-serif";
      const label = fitCanvasText(
        ctx,
        `${entry.name} ${entry.percentage}%`,
        Math.max(40, legendSlotW - 26)
      );
      ctx.fillStyle = entryColors[i];
      ctx.beginPath();
      ctx.arc(itemX + 5, 286, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = entry.isBrand ? "#34D399" : "#CBD5E1";
      ctx.fillText(label, itemX + 16, 290);
    });

    // 8. Three KPI Cards (Left)
    const cards = [
      {
        label: "BUYER PROMPTS CITED",
        value: `${citedCount} / ${totalPrompts}`,
        sub: `Top rival: ${compA}`,
      },
      {
        label: "SOCIAL FOOTPRINT",
        value: `${scan.socialFootprint.redditMentions} Reddit`,
        sub: youtubeVideoLabel,
      },
      {
        label: "TECHNICAL GEO",
        value: `${scan.technicalReadiness.passedCount} / ${scan.technicalReadiness.totalChecks} Passed`,
        sub: scan.technicalReadiness.hasLlmsTxt
          ? "llms.txt active"
          : "llms.txt missing",
      },
    ];

    cards.forEach((card, idx) => {
      const cardX = 64 + idx * 244;
      const cardY = 328;
      const kpiTextMaxW = 192;
      drawRoundedRect(ctx, cardX, cardY, 228, 130, 14);
      ctx.fillStyle = "rgba(17, 26, 46, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#94A3B8";
      ctx.font = "700 12px Inter, system-ui, sans-serif";
      ctx.fillText(fitCanvasText(ctx, card.label, kpiTextMaxW), cardX + 18, cardY + 30);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 28px Inter, system-ui, sans-serif";
      ctx.fillText(fitCanvasText(ctx, card.value, kpiTextMaxW), cardX + 18, cardY + 76);

      ctx.fillStyle = "#34D399";
      ctx.font = "500 14px Inter, system-ui, sans-serif";
      ctx.fillText(fitCanvasText(ctx, card.sub, kpiTextMaxW), cardX + 18, cardY + 108);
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
    ctx.fillText(fitCanvasText(ctx, scan.statusBadge.toUpperCase(), 202), cx, 356);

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
    ctx.fillText(fitCanvasText(ctx, projectedLabel, 256), cx, 410);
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
      "Stop losing B2B pipeline inside ChatGPT and Perplexity.",
      64,
      572
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 15px Inter, system-ui, sans-serif";
    ctx.fillText(fitCanvasText(ctx, displayHost, 520), W - 64, 572);
    ctx.textAlign = "left";
  }, [open, mediaMode, scan, citedCount, totalPrompts, prLift, compA, displayHost, youtubeVideoLabel]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `citemerge-scorecard-${scan.domain}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyProspectLink = async () => {
    const ok = await copyTextSafely(teardownUrl);
    if (!ok) return;
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopySubject = async (text: string) => {
    const ok = await copyTextSafely(text);
    if (!ok) return;
    setCopiedSubject(true);
    setTimeout(() => setCopiedSubject(false), 2000);
  };

  const getActiveText = () => {
    if (postTab === "touch1") return touch1EmailText;
    if (postTab === "touch2") return touch2EmailText;
    if (postTab === "linkedin") return linkedInDmText;
    if (postTab === "x") return xPostText;
    return redditPostText;
  };

  const handleCopyPost = async () => {
    const ok = await copyTextSafely(getActiveText());
    if (!ok) return;
    setCopiedPost(true);
    setTimeout(() => setCopiedPost(false), 2000);
  };

  const copyButtonLabel =
    postTab === "touch1"
      ? "Copy Touch 1 Email"
      : postTab === "touch2"
      ? "Copy Touch 2 Email"
      : postTab === "linkedin"
      ? "Copy LinkedIn DM"
      : "Copy Post Text";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="viral-scorecard-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="surface-card max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl shadow-2xl">
        {/* Sticky Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.08] bg-[#0C1220]/95 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-emerald-400" />
            <h3
              id="viral-scorecard-modal-title"
              className="text-lg font-semibold text-white"
            >
              Outbound Teardown Kit &amp; Scorecard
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

        <div className="px-6 pb-6">
          {/* Top Bar: Direct Prospect Teardown URL + Prospect First Name */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-emerald-500/25 bg-[#060911]/85 p-3.5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-8">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <Link2 className="h-3.5 w-3.5" />
              Prospect Teardown URL
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={teardownUrl}
                aria-label="Prospect teardown URL"
                className="min-w-0 flex-1 rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2 font-mono text-xs text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyProspectLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prospect Link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="prospect-first-name"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300"
            >
              <User className="h-3.5 w-3.5 text-emerald-400" />
              Prospect First Name
            </label>
            <input
              id="prospect-first-name"
              type="text"
              value={prospectFirstName}
              onChange={(e) => setProspectFirstName(e.target.value)}
              placeholder="e.g. Sarah"
              className="mt-1.5 w-full rounded-lg border border-white/[0.1] bg-[#0C1220] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Top-Level Media Switch */}
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0C1220]/90 p-1.5">
          <button
            type="button"
            onClick={() => setMediaMode("video")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              mediaMode === "video"
                ? "bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.28)]"
                : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Video className="h-4 w-4" />
            HD Teardown Video (24s)
          </button>
          <button
            type="button"
            onClick={() => setMediaMode("scorecard")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              mediaMode === "scorecard"
                ? "bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.28)]"
                : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            Static Scorecard (1200x630 PNG)
          </button>
        </div>

        {/* Media Stage: Keep Video Studio mounted to preserve active renders & Blob URLs */}
        <div className="mt-4">
          <div className={mediaMode === "video" ? "block" : "hidden"}>
            <TeardownVideoStudio
              scan={scan}
              prospectName={prospectName}
              teardownUrl={teardownUrl}
            />
          </div>
          <div
            className={
              mediaMode === "scorecard"
                ? "grid grid-cols-1 gap-4 rounded-xl border border-white/[0.08] bg-[#060911]/85 p-4 md:grid-cols-12 md:items-center"
                : "hidden"
            }
          >
            <div className="overflow-hidden rounded-lg border border-white/[0.1] bg-[#060911] md:col-span-8">
              <canvas
                ref={canvasRef}
                className="block h-auto w-full"
                style={{ aspectRatio: "1200 / 630" }}
              />
            </div>
            <div className="flex flex-col justify-between gap-4 md:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">
                    1200x630 Scorecard Preview
                  </p>
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    PNG
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  Rendered locally at 1200x630 OpenGraph dimensions. Drop it straight into your Touch 2 follow-up, LinkedIn DM, X post, or video thumbnail.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Download className="h-4 w-4" />
                Download 1200x630 PNG
              </button>
            </div>
          </div>
        </div>

        {/* Copyable Outbound Script Panel */}
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#060911]/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap rounded-lg border border-white/[0.08] bg-[#0C1220] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setPostTab("touch1");
                  setCopiedPost(false);
                  setCopiedSubject(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  postTab === "touch1"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Mail className="h-3 w-3" />
                Touch 1 (No Links)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostTab("touch2");
                  setCopiedPost(false);
                  setCopiedSubject(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  postTab === "touch2"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Video className="h-3 w-3" />
                Touch 2 (Video + PR)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostTab("linkedin");
                  setCopiedPost(false);
                  setCopiedSubject(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                  postTab === "linkedin"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <MessageSquare className="h-3 w-3" />
                LinkedIn DM
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostTab("x");
                  setCopiedPost(false);
                  setCopiedSubject(false);
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  postTab === "x"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                X / Twitter
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostTab("reddit");
                  setCopiedPost(false);
                  setCopiedSubject(false);
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  postTab === "reddit"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Reddit
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyPost}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.12] px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              {copiedPost ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {copyButtonLabel}
                </>
              )}
            </button>
          </div>

          {postTab === "touch1" && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Inbox-Safe: Zero Links in Touch 1
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Plain-Text Cold Email | Send First
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2">
                <div className="min-w-0 text-xs">
                  <span className="mr-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Subject
                  </span>
                  <span className="font-medium text-white">{subjectLine}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopySubject(subjectLine)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.1] bg-[#111A2E] px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-[#16223B]"
                >
                  {copiedSubject ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3.5 font-sans text-xs leading-6 text-slate-200">
                {touch1EmailText}
              </pre>
            </div>
          )}

          {postTab === "touch2" && (
            <div className="mt-3 space-y-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                After Reply or 3-Day Follow-Up | Attach 24s HD Video + Live Link
              </p>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0C1220] px-3 py-2">
                <div className="min-w-0 text-xs">
                  <span className="mr-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Subject
                  </span>
                  <span className="font-medium text-white">{touch2SubjectLine}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopySubject(touch2SubjectLine)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.1] bg-[#111A2E] px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-[#16223B]"
                >
                  {copiedSubject ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3.5 font-sans text-xs leading-6 text-slate-200">
                {touch2EmailText}
              </pre>
            </div>
          )}

          {postTab === "linkedin" && (
            <div className="mt-3 space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                LinkedIn DM | Link + Attached 24s MP4 Video Supported
              </p>
              <pre className="whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3.5 font-sans text-xs leading-6 text-slate-200">
                {linkedInDmText}
              </pre>
            </div>
          )}

          {(postTab === "x" || postTab === "reddit") && (
            <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0C1220]/90 p-3.5 font-sans text-xs leading-relaxed text-slate-200">
              {postTab === "x" ? xPostText : redditPostText}
            </pre>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
