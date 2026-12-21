"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Film,
  X,
} from "lucide-react";
import { type ScanResult } from "@/types/scan";

export interface TeardownVideoStudioProps {
  scan: ScanResult;
  prospectName: string;
  teardownUrl: string;
}

interface SceneDef {
  id: string;
  label: string;
  code: string;
  start: number;
  end: number;
}

interface ShareSegment {
  name: string;
  percentage: number;
  isBrand: boolean;
  color: string;
}

interface DerivedSceneData {
  scan: ScanResult;
  prospectName: string;
  teardownUrl: string;
  cleanUrl: string;
  stolenPrompt: string;
  compA: string;
  compB: string;
  compASlug: string;
  prLift: number;
  taglineSnippet: string;
  shareSegments: ShareSegment[];
}

const CANVAS_W = 1280;
const CANVAS_H = 720;
const FPS = 30;
const DURATION_SEC = 24.0;
const VIDEO_BITRATE_BPS = 5_000_000;

const FONT_SANS = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const SCENES: SceneDef[] = [
  { id: "hook", label: "Hook", code: "AI SEARCH AUDIT", start: 0.0, end: 4.8 },
  { id: "competitors", label: "Competitors", code: "COMPETITOR CAPTURE", start: 4.8, end: 9.8 },
  { id: "gaps", label: "Gaps", code: "TECHNICAL SCORE", start: 9.8, end: 14.8 },
  { id: "pr", label: "PR Diff", code: "THE 1-CLICK FIX", start: 14.8, end: 19.6 },
  { id: "cta", label: "CTA", code: "SHIP IN 7 DAYS", start: 19.6, end: 24.0 },
];

const CANDIDATE_MIME_TYPES = [
  "video/mp4;codecs=avc1.42E01F",
  "video/mp4;codecs=avc1.64001f",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

const SHARE_RIVAL_COLORS = ["#F59E0B", "#F43F5E", "#94A3B8", "#64748B"];

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function segment(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

function easeOutCubic(x: number): number {
  const c = clamp01(x);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(x: number): number {
  const c = clamp01(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutQuart(x: number): number {
  const c = clamp01(x);
  return 1 - Math.pow(1 - c, 4);
}

function sceneOpacity(t: number, start: number, end: number, fadeIn = 0.42, fadeOut = 0.36): number {
  const enter = fadeIn > 0 ? easeOutCubic(segment(t, start, start + fadeIn)) : 1;
  const exit = fadeOut > 0 ? 1 - easeInOutCubic(segment(t, end - fadeOut, end)) : 1;
  return enter * exit;
}

function slugify(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "top-competitor";
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.min(DURATION_SEC, sec));
  const whole = Math.floor(clamped);
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

function getScoreAccent(score: number): { stroke: string; softBg: string; border: string; text: string } {
  if (score >= 80) {
    return {
      stroke: "#10B981",
      softBg: "rgba(16, 185, 129, 0.14)",
      border: "rgba(16, 185, 129, 0.45)",
      text: "#34D399",
    };
  }
  if (score >= 60) {
    return {
      stroke: "#38BDF8",
      softBg: "rgba(56, 189, 248, 0.14)",
      border: "rgba(56, 189, 248, 0.45)",
      text: "#7DD3FC",
    };
  }
  if (score >= 30) {
    return {
      stroke: "#F59E0B",
      softBg: "rgba(245, 158, 11, 0.14)",
      border: "rgba(245, 158, 11, 0.45)",
      text: "#FCD34D",
    };
  }
  return {
    stroke: "#F43F5E",
    softBg: "rgba(244, 63, 94, 0.14)",
    border: "rgba(244, 63, 94, 0.45)",
    text: "#FDA4AF",
  };
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(" ");
        lines.push(truncateText(ctx, remaining, maxWidth));
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(truncateText(ctx, current, maxWidth));
  return lines.slice(0, maxLines);
}

function drawCiteMergeMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const r = size * 0.28;
  ctx.save();
  roundedRect(ctx, x, y, size, size, r);
  ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(16, 185, 129, 0.55)";
  ctx.lineWidth = Math.max(1.4, size * 0.045);
  ctx.stroke();

  const cx = x + size / 2;
  const cy = y + size / 2;
  const hr = size * 0.28;
  ctx.strokeStyle = "#34D399";
  ctx.lineWidth = Math.max(2, size * 0.065);
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    const px = cx + Math.cos(angle) * hr;
    const py = cy + Math.sin(angle) * hr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Inner subtle merge dot
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, size * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  opts: {
    font?: string;
    padX?: number;
    height?: number;
    bg: string;
    border: string;
    color: string;
    dotColor?: string;
    radius?: number;
  }
): number {
  const font = opts.font || `700 13px ${FONT_SANS}`;
  const padX = opts.padX ?? 14;
  const height = opts.height ?? 30;
  const radius = opts.radius ?? height / 2;

  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const dotSpace = opts.dotColor ? 16 : 0;
  const totalW = textW + padX * 2 + dotSpace;

  roundedRect(ctx, x, y, totalW, height, radius);
  ctx.fillStyle = opts.bg;
  ctx.fill();
  ctx.strokeStyle = opts.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (opts.dotColor) {
    ctx.fillStyle = opts.dotColor;
    ctx.beginPath();
    ctx.arc(x + padX + 4, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = opts.color;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x + padX + dotSpace, y + height / 2 + 0.5);
  ctx.restore();
  return totalW;
}

function drawBackdrop(ctx: CanvasRenderingContext2D, t: number, sceneIndex: number) {
  // Base obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bg.addColorStop(0, "#05080F");
  bg.addColorStop(0.5, "#060911");
  bg.addColorStop(1, "#0B1120");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle drifting architectural grid
  const driftX = (t * 8) % 48;
  const driftY = (t * 4) % 48;
  ctx.save();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.04)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -48 + driftX; x <= CANVAS_W + 48; x += 48) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_H);
  }
  for (let y = -48 + driftY; y <= CANVAS_H + 48; y += 48) {
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_W, y);
  }
  ctx.stroke();

  // Subtle radial spotlights that glide gently between scenes
  const spotTargets = [
    { x: 640, y: 260, r: 580, a: 0.16 },
    { x: 340, y: 250, r: 520, a: 0.13 },
    { x: 290, y: 370, r: 480, a: 0.14 },
    { x: 860, y: 420, r: 560, a: 0.16 },
    { x: 640, y: 350, r: 640, a: 0.2 },
  ];
  const target = spotTargets[Math.min(sceneIndex, spotTargets.length - 1)];
  const wobbleX = Math.sin(t * 0.45) * 42;
  const wobbleY = Math.cos(t * 0.35) * 26;

  const emGlow = ctx.createRadialGradient(
    target.x + wobbleX,
    target.y + wobbleY,
    20,
    target.x + wobbleX,
    target.y + wobbleY,
    target.r
  );
  emGlow.addColorStop(0, `rgba(16, 185, 129, ${target.a})`);
  emGlow.addColorStop(0.45, "rgba(16, 185, 129, 0.045)");
  emGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = emGlow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle cool secondary rim glow (top-right)
  const rimGlow = ctx.createRadialGradient(1120, 110, 10, 1120, 110, 460);
  rimGlow.addColorStop(0, "rgba(56, 189, 248, 0.065)");
  rimGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = rimGlow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle floating dust nodes for depth
  for (let i = 0; i < 16; i += 1) {
    const px = ((i * 173 + t * (10 + (i % 4) * 3)) % (CANVAS_W + 40)) - 20;
    const py = ((i * 97 + Math.sin(t * 0.6 + i) * 24) % (CANVAS_H - 40)) + 20;
    const alpha = 0.08 + 0.08 * Math.sin(t * 1.4 + i * 1.7);
    ctx.fillStyle = i % 3 === 0 ? `rgba(52, 211, 153, ${alpha})` : `rgba(226, 232, 240, ${alpha * 0.7})`;
    ctx.beginPath();
    ctx.arc(px, py, i % 4 === 0 ? 2.1 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer frame vignette border
  roundedRect(ctx, 20, 20, CANVAS_W - 40, CANVAS_H - 40, 24);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.075)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Slim global timeline bar inside bottom edge
  const barX = 48;
  const barY = CANVAS_H - 36;
  const barW = CANVAS_W - 96;
  roundedRect(ctx, barX, barY, barW, 3, 1.5);
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fill();

  const progW = Math.max(0, Math.min(barW, (t / DURATION_SEC) * barW));
  if (progW > 1) {
    const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pGrad.addColorStop(0, "#10B981");
    pGrad.addColorStop(1, "#34D399");
    roundedRect(ctx, barX, barY, progW, 3, 1.5);
    ctx.fillStyle = pGrad;
    ctx.fill();
  }

  ctx.restore();
}

function drawTopBar(
  ctx: CanvasRenderingContext2D,
  sceneIndex: number,
  domain: string,
  alpha: number
) {
  const scene = SCENES[sceneIndex];
  ctx.save();
  ctx.globalAlpha *= alpha;

  drawCiteMergeMark(ctx, 56, 46, 30);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("CiteMerge", 96, 61);

  ctx.fillStyle = "#475569";
  ctx.font = `500 14px ${FONT_MONO}`;
  ctx.fillText("|", 196, 61);

  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillText(truncateText(ctx, domain, 280), 214, 61);

  const label = `0${sceneIndex + 1} / 05   ${scene.code}`;
  ctx.font = `700 12px ${FONT_MONO}`;
  const labelW = ctx.measureText(label).width;
  drawPill(ctx, CANVAS_W - 56 - labelW - 42, 46, label, {
    font: `700 12px ${FONT_MONO}`,
    padX: 13,
    height: 30,
    bg: "rgba(12, 18, 32, 0.85)",
    border: "rgba(255, 255, 255, 0.1)",
    color: "#CBD5E1",
    dotColor: "#10B981",
  });

  ctx.restore();
}

function drawScene1Hook(ctx: CanvasRenderingContext2D, data: DerivedSceneData, t: number) {
  const op = sceneOpacity(t, 0.0, 4.8, 0.4, 0.38);
  if (op <= 0.002) return;

  const eyebrowP = easeOutCubic(segment(t, 0.08, 0.65));
  const headP = easeOutQuart(segment(t, 0.25, 0.95));
  const boxP = easeOutQuart(segment(t, 0.55, 1.2));
  const tagP = easeOutCubic(segment(t, 1.0, 1.6));

  ctx.save();
  ctx.globalAlpha = op;

  // Center eyebrow pill
  const eyebrowText = "CITEMERGE | LIVE AI VISIBILITY TEARDOWN";
  ctx.font = `700 13px ${FONT_MONO}`;
  const eyebrowW = ctx.measureText(eyebrowText).width + 46;
  const pulse = 0.55 + 0.45 * Math.sin(t * 5.2);
  ctx.save();
  ctx.globalAlpha *= eyebrowP;
  drawPill(ctx, (CANVAS_W - eyebrowW) / 2, 134 + (1 - eyebrowP) * 14, eyebrowText, {
    font: `700 13px ${FONT_MONO}`,
    padX: 16,
    height: 36,
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.4)",
    color: "#6EE7B7",
    dotColor: `rgba(52, 211, 153, ${pulse.toFixed(2)})`,
  });
  ctx.restore();

  // Headline
  ctx.save();
  ctx.globalAlpha *= headP;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 56px ${FONT_SANS}`;
  ctx.fillText("We asked ChatGPT & Perplexity:", CANVAS_W / 2, 238 + (1 - headP) * 24);
  ctx.restore();

  // Frosted AI search input box
  const boxW = 960;
  const boxH = 184;
  const boxX = (CANVAS_W - boxW) / 2;
  const boxY = 304 + (1 - boxP) * 26;

  ctx.save();
  ctx.globalAlpha *= boxP;

  // Soft outer emerald halo
  ctx.shadowColor = "rgba(16, 185, 129, 0.25)";
  ctx.shadowBlur = 42;
  roundedRect(ctx, boxX, boxY, boxW, boxH, 24);
  const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
  boxGrad.addColorStop(0, "rgba(17, 26, 46, 0.86)");
  boxGrad.addColorStop(1, "rgba(9, 14, 26, 0.92)");
  ctx.fillStyle = boxGrad;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Border highlight
  roundedRect(ctx, boxX, boxY, boxW, boxH, 24);
  ctx.strokeStyle = "rgba(16, 185, 129, 0.42)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Top bar inside prompt box: model badges
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const m1 = drawPill(ctx, boxX + 28, boxY + 22, "ChatGPT", {
    font: `600 12px ${FONT_SANS}`,
    padX: 11,
    height: 24,
    bg: "rgba(255, 255, 255, 0.06)",
    border: "rgba(255, 255, 255, 0.12)",
    color: "#E2E8F0",
    dotColor: "#10B981",
  });
  const m2 = drawPill(ctx, boxX + 28 + m1 + 10, boxY + 22, "Perplexity", {
    font: `600 12px ${FONT_SANS}`,
    padX: 11,
    height: 24,
    bg: "rgba(255, 255, 255, 0.06)",
    border: "rgba(255, 255, 255, 0.12)",
    color: "#E2E8F0",
    dotColor: "#38BDF8",
  });
  drawPill(ctx, boxX + 28 + m1 + m2 + 20, boxY + 22, "Buyer-Intent Query", {
    font: `600 12px ${FONT_MONO}`,
    padX: 11,
    height: 24,
    bg: "rgba(16, 185, 129, 0.1)",
    border: "rgba(16, 185, 129, 0.28)",
    color: "#6EE7B7",
  });

  // Divider inside prompt box
  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + 24, boxY + 60);
  ctx.lineTo(boxX + boxW - 24, boxY + 60);
  ctx.stroke();

  // Typewriter prompt text
  const typeProgress = clamp01((t - 0.85) / 2.55);
  const fullPrompt = `"${data.stolenPrompt}"`;
  const charCount = Math.floor(typeProgress * fullPrompt.length);
  const typedText = fullPrompt.slice(0, charCount);

  ctx.font = `600 31px ${FONT_SANS}`;
  const textMaxW = boxW - 148;
  const fullWrapped = wrapText(ctx, fullPrompt, textMaxW, 2);
  // Slice typed characters across wrapped lines cleanly so words do not jump
  const visibleLines: string[] = [];
  let remaining = charCount;
  for (let i = 0; i < fullWrapped.length; i += 1) {
    if (remaining <= 0) break;
    const line = fullWrapped[i];
    if (remaining >= line.length) {
      visibleLines.push(line);
      remaining -= line.length + 1;
    } else {
      visibleLines.push(line.slice(0, remaining));
      remaining = 0;
    }
  }
  if (visibleLines.length === 0) visibleLines.push("");

  const startY = fullWrapped.length > 1 ? boxY + 98 : boxY + 120;
  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  visibleLines.forEach((line, idx) => {
    ctx.fillText(line, boxX + 34, startY + idx * 44);
  });

  // Blinking emerald cursor
  const showCursor = typeProgress < 1 || Math.floor(t * 2.8) % 2 === 0;
  if (showCursor) {
    const lastIdx = visibleLines.length - 1;
    const lastLine = visibleLines[lastIdx];
    const cursorX = boxX + 34 + ctx.measureText(lastLine).width + 5;
    const cursorY = startY + lastIdx * 44 - 16;
    roundedRect(ctx, cursorX, cursorY, 4, 32, 2);
    ctx.fillStyle = "#10B981";
    ctx.fill();
  }

  // Right send button
  const btnReady = typeProgress >= 0.99;
  const btnPulse = btnReady ? 0.85 + 0.15 * Math.sin(t * 6) : 0.6;
  const btnX = boxX + boxW - 76;
  const btnY = boxY + 96;
  roundedRect(ctx, btnX, btnY, 48, 48, 14);
  ctx.fillStyle = btnReady ? `rgba(16, 185, 129, ${btnPulse.toFixed(2)})` : "rgba(255, 255, 255, 0.08)";
  ctx.fill();

  // Up-right arrow icon inside button
  ctx.strokeStyle = btnReady ? "#052E16" : "#94A3B8";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(btnX + 24, btnY + 32);
  ctx.lineTo(btnX + 24, btnY + 17);
  ctx.moveTo(btnX + 17, btnY + 24);
  ctx.lineTo(btnX + 24, btnY + 17);
  ctx.lineTo(btnX + 31, btnY + 24);
  ctx.stroke();

  // Subtle status text when done typing
  if (typeProgress >= 1) {
    const doneAlpha = easeOutCubic(segment(t, 3.4, 3.8));
    ctx.globalAlpha *= doneAlpha;
    ctx.textAlign = "center";
    ctx.fillStyle = "#34D399";
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillText(
      typedText.length > 0 ? "Analyzing citations across top AI answer engines..." : "",
      CANVAS_W / 2,
      boxY + boxH + 34
    );
  }
  ctx.restore();

  // Bottom domain target tag
  ctx.save();
  ctx.globalAlpha *= tagP;
  const targetLabel = `Target: ${data.scan.domain}`;
  ctx.font = `600 16px ${FONT_MONO}`;
  const targetW = ctx.measureText(targetLabel).width + 52;
  drawPill(ctx, (CANVAS_W - targetW) / 2, 576 + (1 - tagP) * 14, targetLabel, {
    font: `600 16px ${FONT_MONO}`,
    padX: 18,
    height: 42,
    bg: "rgba(12, 18, 32, 0.9)",
    border: "rgba(255, 255, 255, 0.14)",
    color: "#E2E8F0",
    dotColor: "#34D399",
  });
  ctx.restore();

  ctx.restore();
}

function drawScene2Competitors(ctx: CanvasRenderingContext2D, data: DerivedSceneData, t: number) {
  const op = sceneOpacity(t, 4.8, 9.8, 0.42, 0.36);
  if (op <= 0.002) return;

  const headP = easeOutQuart(segment(t, 4.95, 5.55));
  const cardP = easeOutQuart(segment(t, 5.2, 5.85));
  const barP = easeInOutCubic(segment(t, 6.75, 8.65));
  const citedCount = data.scan.promptAudit.filter((p) => p.cited).length;
  const totalPrompts = data.scan.promptAudit.length;
  const isFullyCited = totalPrompts > 0 && citedCount === totalPrompts;

  ctx.save();
  ctx.globalAlpha = op;
  drawTopBar(ctx, 1, data.scan.domain, op);

  // Header
  ctx.save();
  ctx.globalAlpha *= headP;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `800 42px ${FONT_SANS}`;
  const heading = truncateText(
    ctx,
    isFullyCited
      ? `How AI engines ranked ${data.scan.brandName} vs rivals`
      : `Who AI engines recommended instead of ${data.scan.brandName}`,
    CANVAS_W - 112
  );
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(heading, 56, 126 + (1 - headP) * 18);

  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillStyle = "#94A3B8";
  const sub = truncateText(ctx, `Prompt: "${data.stolenPrompt}"`, CANVAS_W - 112);
  ctx.fillText(sub, 56, 168 + (1 - headP) * 18);
  ctx.restore();

  // Main AI Answer Card
  const cardX = 56;
  const cardY = 204 + (1 - cardP) * 26;
  const cardW = CANVAS_W - 112;
  const cardH = 310;

  ctx.save();
  ctx.globalAlpha *= cardP;
  roundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fillStyle = "rgba(11, 17, 32, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Card Chrome Header
  ctx.fillStyle = "#64748B";
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("AI ANSWER SYNTHESIS  |  RANKED CITATIONS", cardX + 28, cardY + 30);

  drawPill(ctx, cardX + cardW - 228, cardY + 17, "ChatGPT", {
    font: `600 12px ${FONT_SANS}`,
    padX: 11,
    height: 26,
    bg: "rgba(16, 185, 129, 0.1)",
    border: "rgba(16, 185, 129, 0.3)",
    color: "#6EE7B7",
  });
  drawPill(ctx, cardX + cardW - 126, cardY + 17, "Perplexity", {
    font: `600 12px ${FONT_SANS}`,
    padX: 11,
    height: 26,
    bg: "rgba(56, 189, 248, 0.1)",
    border: "rgba(56, 189, 248, 0.3)",
    color: "#7DD3FC",
  });

  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + 24, cardY + 56);
  ctx.lineTo(cardX + cardW - 24, cardY + 56);
  ctx.stroke();

  const rows = [
    {
      delay: 5.45,
      rank: "#1",
      title: `#1 ${data.compA}`,
      meta: "Cited directly as primary recommendation in AI answers",
      pill: "RECOMMENDED",
      isMissing: false,
    },
    {
      delay: 5.85,
      rank: "#2",
      title: `#2 ${data.compB}`,
      meta: "Surfaced as top alternative with comparison evidence",
      pill: "RECOMMENDED",
      isMissing: false,
    },
    isFullyCited
      ? {
          delay: 6.3,
          rank: "OK",
          title: `CITED: ${data.scan.brandName}`,
          meta: "Cited across audited prompts; fortify /vs/ pages to lock in share",
          pill: "CITED IN ANSWER",
          isMissing: false,
        }
      : {
          delay: 6.3,
          rank: "!",
          title: `MISSING: ${data.scan.brandName}`,
          meta: "Omitted from buyer shortlist despite active category fit",
          pill: "SKIPPED IN ANSWER",
          isMissing: true,
        },
  ];

  rows.forEach((row, idx) => {
    const rp = easeOutQuart(segment(t, row.delay, row.delay + 0.52));
    if (rp <= 0.002) return;
    const ry = cardY + 74 + idx * 74;
    const rx = cardX + 26 + (1 - rp) * 32;
    const rw = cardW - 52;
    const rh = 60;

    ctx.save();
    ctx.globalAlpha *= rp;

    roundedRect(ctx, rx, ry, rw, rh, 14);
    if (row.isMissing) {
      const alertPulse = 0.11 + 0.05 * Math.sin(t * 6.5);
      ctx.fillStyle = `rgba(244, 63, 94, ${alertPulse.toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(17, 26, 46, 0.85)";
      ctx.fill();
      ctx.strokeStyle = "rgba(16, 185, 129, 0.25)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Left badge circle
    roundedRect(ctx, rx + 14, ry + 12, 36, 36, 10);
    ctx.fillStyle = row.isMissing ? "rgba(244, 63, 94, 0.22)" : "rgba(16, 185, 129, 0.16)";
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = row.isMissing ? "#FB7185" : "#34D399";
    ctx.font = `800 15px ${FONT_MONO}`;
    ctx.fillText(row.rank, rx + 32, ry + 30.5);

    // Title & meta
    ctx.textAlign = "left";
    ctx.fillStyle = row.isMissing ? "#FFE4E6" : "#FFFFFF";
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, row.title, rw - 320), rx + 66, ry + 23);

    ctx.fillStyle = row.isMissing ? "#FDA4AF" : "#94A3B8";
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, row.meta, rw - 320), rx + 66, ry + 44);

    // Right status pill
    ctx.font = `700 12px ${FONT_MONO}`;
    const pillW = ctx.measureText(row.pill).width + 44;
    drawPill(ctx, rx + rw - pillW - 14, ry + 15, row.pill, {
      font: `700 12px ${FONT_MONO}`,
      padX: 13,
      height: 30,
      bg: row.isMissing ? "rgba(244, 63, 94, 0.2)" : "rgba(16, 185, 129, 0.16)",
      border: row.isMissing ? "rgba(244, 63, 94, 0.55)" : "rgba(16, 185, 129, 0.45)",
      color: row.isMissing ? "#FDA4AF" : "#6EE7B7",
      dotColor: row.isMissing ? "#F43F5E" : "#10B981",
    });

    ctx.restore();
  });

  ctx.restore();

  // Animated Share of Voice Panel at Bottom
  const sovP = easeOutCubic(segment(t, 6.5, 7.1));
  const sovX = 56;
  const sovY = 538 + (1 - sovP) * 18;
  const sovW = CANVAS_W - 112;
  const sovH = 122;

  ctx.save();
  ctx.globalAlpha *= sovP;
  roundedRect(ctx, sovX, sovY, sovW, sovH, 18);
  ctx.fillStyle = "rgba(11, 17, 32, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#CBD5E1";
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillText("SHARE OF VOICE", sovX + 28, sovY + 30);

  ctx.textAlign = "right";
  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 14px ${FONT_MONO}`;
  const ownerBrandLabel =
    data.scan.brandName.length > 44
      ? data.scan.brandName.slice(0, 41).trimEnd() + "..."
      : data.scan.brandName;
  ctx.fillText(
    truncateText(
      ctx,
      `${citedCount} / ${totalPrompts} prompts owned by ${ownerBrandLabel}`,
      sovW - 240
    ),
    sovX + sovW - 28,
    sovY + 30
  );

  // Horizontal stacked bar
  const barX = sovX + 28;
  const barY = sovY + 52;
  const barW = sovW - 56;
  const barH = 20;

  roundedRect(ctx, barX, barY, barW, barH, 10);
  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  ctx.fill();

  const totalPct = data.shareSegments.reduce((s, e) => s + e.percentage, 0);
  const scale = totalPct > 100 ? 100 / totalPct : 1;

  ctx.save();
  roundedRect(ctx, barX, barY, barW, barH, 10);
  ctx.clip();

  const revealedW = barW * barP;
  ctx.beginPath();
  ctx.rect(barX, barY, revealedW, barH);
  ctx.clip();

  let cursorX = barX;
  data.shareSegments.forEach((seg) => {
    const segW = Math.round(((seg.percentage * scale) / 100) * barW);
    if (segW <= 0) return;
    ctx.fillStyle = seg.color;
    ctx.fillRect(cursorX, barY, segW, barH);
    if (cursorX > barX) {
      ctx.fillStyle = "#060911";
      ctx.fillRect(cursorX, barY, 2, barH);
    }
    cursorX += segW;
  });
  ctx.restore();

  // Legend row
  let lx = barX;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  data.shareSegments.forEach((seg) => {
    const animatedPct = Math.round(seg.percentage * barP);
    const label = `${seg.name.slice(0, 18)}  ${animatedPct}%`;
    ctx.fillStyle = seg.color;
    ctx.beginPath();
    ctx.arc(lx + 6, sovY + 95, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = seg.isBrand ? "#6EE7B7" : "#E2E8F0";
    ctx.font = seg.isBrand ? `700 14px ${FONT_SANS}` : `600 14px ${FONT_SANS}`;
    ctx.fillText(label, lx + 18, sovY + 95);
    lx += Math.max(150, ctx.measureText(label).width + 52);
  });

  ctx.restore();
  ctx.restore();
}

function drawScene3Diagnostic(ctx: CanvasRenderingContext2D, data: DerivedSceneData, t: number) {
  const op = sceneOpacity(t, 9.8, 14.8, 0.42, 0.36);
  if (op <= 0.002) return;

  const headP = easeOutQuart(segment(t, 9.95, 10.55));
  const gaugeCardP = easeOutQuart(segment(t, 10.15, 10.8));
  const sweepP = easeOutQuart(segment(t, 10.4, 12.1));
  const accent = getScoreAccent(data.scan.visibilityScore);

  ctx.save();
  ctx.globalAlpha = op;
  drawTopBar(ctx, 2, data.scan.domain, op);

  // Header
  ctx.save();
  ctx.globalAlpha *= headP;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 42px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `Root cause diagnostic for ${data.scan.brandName}`, CANVAS_W - 112),
    56,
    126 + (1 - headP) * 18
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(
    "4 technical signals checked live across crawlability, structured data, and SSR output.",
    56,
    168 + (1 - headP) * 18
  );
  ctx.restore();

  // Left card: Circular Score Gauge
  const leftX = 56;
  const leftY = 208 + (1 - gaugeCardP) * 24;
  const leftW = 420;
  const leftH = 446;

  ctx.save();
  ctx.globalAlpha *= gaugeCardP;
  roundedRect(ctx, leftX, leftY, leftW, leftH, 22);
  ctx.fillStyle = "rgba(11, 17, 32, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#94A3B8";
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText("AI VISIBILITY SCORE", leftX + leftW / 2, leftY + 42);

  const cx = leftX + leftW / 2;
  const cy = leftY + 196;
  const r = 112;

  // Background track
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 20;
  ctx.stroke();

  // Animated score arc
  const displayScore = Math.round(data.scan.visibilityScore * sweepP);
  const arcSpan = ((data.scan.visibilityScore * sweepP) / 100) * Math.PI * 2;
  if (arcSpan > 0.008) {
    ctx.save();
    ctx.shadowColor = accent.stroke;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + arcSpan);
    ctx.strokeStyle = accent.stroke;
    ctx.lineWidth = 20;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 72px ${FONT_SANS}`;
  ctx.fillText(String(displayScore), cx, cy - 6);

  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillText("/ 100", cx, cy + 46);

  // Status badge pill
  const statusText = data.scan.statusBadge.toUpperCase();
  ctx.font = `700 14px ${FONT_MONO}`;
  const statusW = ctx.measureText(statusText).width + 52;
  drawPill(ctx, cx - statusW / 2, leftY + 340, statusText, {
    font: `700 14px ${FONT_MONO}`,
    padX: 16,
    height: 36,
    bg: accent.softBg,
    border: accent.border,
    color: accent.text,
    dotColor: accent.stroke,
  });

  ctx.fillStyle = "#64748B";
  ctx.font = `600 14px ${FONT_SANS}`;
  ctx.fillText(
    `${data.scan.technicalReadiness.passedCount} / ${data.scan.technicalReadiness.totalChecks} technical checks passed`,
    cx,
    leftY + 404
  );
  ctx.restore();

  // Right column: 4 staggered check cards + community footprint card
  const checks = [
    {
      label: "public/llms.txt",
      ok: data.scan.technicalReadiness.hasLlmsTxt,
      sub: data.scan.technicalReadiness.hasLlmsTxt
        ? "Machine-readable brand summary detected"
        : "Missing LLM index for ChatGPT & Perplexity",
    },
    {
      label: "SoftwareApplication JSON-LD",
      ok: data.scan.technicalReadiness.hasSoftwareSchema,
      sub: data.scan.technicalReadiness.hasSoftwareSchema
        ? "Structured product schema verified"
        : "Missing rich entity graph for AI engines",
    },
    {
      label: "AI Crawlers Open",
      ok: data.scan.technicalReadiness.robotsAllowsAiCrawlers,
      sub: data.scan.technicalReadiness.robotsAllowsAiCrawlers
        ? "GPTBot, PerplexityBot, ClaudeBot allowed"
        : "robots.txt blocks or omits AI bots",
    },
    {
      label: "SSR HTML",
      ok: data.scan.technicalReadiness.ssrHtmlPassed,
      sub: data.scan.technicalReadiness.ssrHtmlPassed
        ? "Server-rendered text ready for retrieval"
        : "Low crawlable HTML on initial response",
    },
  ];

  const rightX = 508;
  const rightW = CANVAS_W - rightX - 56;

  checks.forEach((chk, idx) => {
    const start = 10.45 + idx * 0.34;
    const cp = easeOutQuart(segment(t, start, start + 0.55));
    if (cp <= 0.002) return;

    const cyCard = 208 + idx * 88;
    const cxCard = rightX + (1 - cp) * 32;

    ctx.save();
    ctx.globalAlpha *= cp;
    roundedRect(ctx, cxCard, cyCard, rightW, 74, 16);
    ctx.fillStyle = "rgba(11, 17, 32, 0.88)";
    ctx.fill();
    ctx.strokeStyle = chk.ok ? "rgba(16, 185, 129, 0.34)" : "rgba(244, 63, 94, 0.38)";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Accent strip left
    roundedRect(ctx, cxCard + 12, cyCard + 18, 5, 38, 2.5);
    ctx.fillStyle = chk.ok ? "#10B981" : "#F43F5E";
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(chk.label, cxCard + 32, cyCard + 28);

    ctx.fillStyle = "#94A3B8";
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillText(truncateText(ctx, chk.sub, rightW - 180), cxCard + 32, cyCard + 52);

    const status = chk.ok ? "PASS" : "GAP";
    ctx.font = `700 13px ${FONT_MONO}`;
    const pillW = ctx.measureText(status).width + 44;
    drawPill(ctx, cxCard + rightW - pillW - 18, cyCard + 21, status, {
      font: `700 13px ${FONT_MONO}`,
      padX: 13,
      height: 32,
      bg: chk.ok ? "rgba(16, 185, 129, 0.16)" : "rgba(244, 63, 94, 0.16)",
      border: chk.ok ? "rgba(16, 185, 129, 0.45)" : "rgba(244, 63, 94, 0.48)",
      color: chk.ok ? "#6EE7B7" : "#FDA4AF",
      dotColor: chk.ok ? "#10B981" : "#F43F5E",
    });

    ctx.restore();
  });

  // Community Footprint card
  const socP = easeOutQuart(segment(t, 11.95, 12.55));
  if (socP > 0.002) {
    const sy = 568 + (1 - socP) * 16;
    ctx.save();
    ctx.globalAlpha *= socP;
    roundedRect(ctx, rightX, sy, rightW, 86, 16);
    ctx.fillStyle = "rgba(17, 26, 46, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#94A3B8";
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillText("COMMUNITY CITATION FOOTPRINT", rightX + 24, sy + 27);

    const mentionText = `${data.scan.socialFootprint.redditMentions} Reddit | ${data.scan.socialFootprint.youtubeMentions} YouTube`;
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `800 28px ${FONT_SANS}`;
    ctx.fillText(mentionText, rightX + 24, sy + 58);

    const noteLabel =
      data.scan.socialFootprint.redditMentions + data.scan.socialFootprint.youtubeMentions < 15
        ? "THIN TRUST SIGNAL"
        : "ACTIVE MENTIONS";
    const isThin =
      data.scan.socialFootprint.redditMentions + data.scan.socialFootprint.youtubeMentions < 15;
    ctx.font = `700 12px ${FONT_MONO}`;
    const nw = ctx.measureText(noteLabel).width + 32;
    drawPill(ctx, rightX + rightW - nw - 20, sy + 28, noteLabel, {
      font: `700 12px ${FONT_MONO}`,
      padX: 16,
      height: 30,
      bg: isThin ? "rgba(245, 158, 11, 0.14)" : "rgba(16, 185, 129, 0.14)",
      border: isThin ? "rgba(245, 158, 11, 0.4)" : "rgba(16, 185, 129, 0.4)",
      color: isThin ? "#FCD34D" : "#6EE7B7",
    });

    ctx.restore();
  }

  ctx.restore();
}

function drawScene4PrDiff(ctx: CanvasRenderingContext2D, data: DerivedSceneData, t: number) {
  const op = sceneOpacity(t, 14.8, 19.6, 0.42, 0.36);
  if (op <= 0.002) return;

  const headP = easeOutQuart(segment(t, 14.95, 15.5));
  const winP = easeOutQuart(segment(t, 15.2, 15.8));
  const badgeP = easeOutQuart(segment(t, 17.5, 18.2));

  ctx.save();
  ctx.globalAlpha = op;
  drawTopBar(ctx, 3, data.scan.domain, op);

  // Header
  ctx.save();
  ctx.globalAlpha *= headP;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 40px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, `We drafted the exact GitHub PR fix for ${data.scan.brandName}`, CANVAS_W - 112),
    56,
    124 + (1 - headP) * 18
  );
  ctx.fillStyle = "#94A3B8";
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillText(
    "Clean, ready-to-merge GEO patch tailored to your real domain, schema, and competitors.",
    56,
    164 + (1 - headP) * 18
  );
  ctx.restore();

  // GitHub Diff Window
  const winX = 56;
  const winY = 200 + (1 - winP) * 26;
  const winW = CANVAS_W - 112;
  const winH = 388;

  ctx.save();
  ctx.globalAlpha *= winP;
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 40;
  roundedRect(ctx, winX, winY, winW, winH, 20);
  ctx.fillStyle = "#080D18";
  ctx.fill();
  ctx.shadowBlur = 0;

  roundedRect(ctx, winX, winY, winW, winH, 20);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Top chrome bar
  roundedRect(ctx, winX, winY, winW, 52, 20);
  ctx.fillStyle = "rgba(17, 26, 46, 0.92)";
  ctx.fill();
  // Square off bottom corners of header
  ctx.fillRect(winX + 1, winY + 32, winW - 2, 20);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(winX, winY + 52);
  ctx.lineTo(winX + winW, winY + 52);
  ctx.stroke();

  // Traffic light dots
  const dotColors = ["#FB7185", "#FBBF24", "#34D399"];
  dotColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(winX + 26 + i * 20, winY + 26, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Branch chip
  const branchW = drawPill(ctx, winX + 98, winY + 12, "branch: citemerge/geo-pack", {
    font: `600 13px ${FONT_MONO}`,
    padX: 12,
    height: 28,
    bg: "rgba(16, 185, 129, 0.13)",
    border: "rgba(16, 185, 129, 0.4)",
    color: "#6EE7B7",
    radius: 8,
  });

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#64748B";
  ctx.font = `500 13px ${FONT_MONO}`;
  ctx.fillText("GEO Visibility PR  |  5 files added", winX + 114 + branchW, winY + 26);

  ctx.textAlign = "right";
  ctx.fillStyle = "#34D399";
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText("+5 files  -0", winX + winW - 24, winY + 26);

  // Diff lines (5-file Commercial Answer Architecture pack)
  const lines: Array<{ kind: "file" | "add"; text: string; num?: string }> = [
    { kind: "file", text: "diff --git a/public/llms.txt b/public/llms.txt" },
    { kind: "add", num: "01", text: `+ # ${data.scan.brandName}` },
    { kind: "add", num: "02", text: `+ > ${data.taglineSnippet}` },
    { kind: "file", text: "diff --git a/src/components/SoftwareSchema.tsx b/src/components/SoftwareSchema.tsx" },
    { kind: "add", num: "04", text: '+ "@context": "https://schema.org",' },
    { kind: "add", num: "05", text: '+ "@type": "SoftwareApplication",' },
    { kind: "file", text: "diff --git a/public/robots.txt b/public/robots.txt" },
    { kind: "add", num: "01", text: "+ User-agent: GPTBot / PerplexityBot / ClaudeBot" },
    { kind: "add", num: "02", text: "+ Allow: /" },
    { kind: "file", text: `diff --git a/src/app/vs/${data.compASlug}/page.tsx b/src/app/vs/${data.compASlug}/page.tsx` },
    { kind: "add", num: "01", text: `+ /vs/${data.compASlug} (Executive Verdict + Spec Matrix)` },
    { kind: "file", text: "diff --git a/docs/citemerge-citation-roadmap.md b/docs/citemerge-citation-roadmap.md" },
    { kind: "add", num: "01", text: "+ # Citation Roadmap & n=20 Post-Merge Verification" },
  ];

  const rowH = 24;
  const startY = winY + 58;

  lines.forEach((line, idx) => {
    const lineStart = 15.5 + idx * 0.16;
    const lp = easeOutCubic(segment(t, lineStart, lineStart + 0.28));
    if (lp <= 0.002) return;

    const ry = startY + idx * rowH;
    ctx.save();
    ctx.globalAlpha *= lp;

    if (line.kind === "file") {
      ctx.fillStyle = "rgba(30, 41, 59, 0.52)";
      ctx.fillRect(winX + 1, ry, winW - 2, rowH - 2);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#94A3B8";
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.fillText(truncateText(ctx, line.text, winW - 56), winX + 24, ry + rowH / 2 - 1);
    } else {
      ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
      ctx.fillRect(winX + 1, ry, winW - 2, rowH - 2);

      // Left green bar accent
      ctx.fillStyle = "rgba(16, 185, 129, 0.7)";
      ctx.fillRect(winX + 1, ry, 4, rowH - 2);

      // Line number
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(52, 211, 153, 0.55)";
      ctx.font = `500 12px ${FONT_MONO}`;
      ctx.fillText(line.num || "", winX + 44, ry + rowH / 2 - 1);

      // Code text
      ctx.textAlign = "left";
      ctx.fillStyle = "#A7F3D0";
      ctx.font = `600 13.5px ${FONT_MONO}`;
      ctx.fillText(truncateText(ctx, line.text, winW - 92), winX + 62, ry + rowH / 2 - 1);
    }
    ctx.restore();
  });

  ctx.restore();

  // Floating Projected Score Badge
  if (badgeP > 0.002) {
    const label =
      data.prLift === 0
        ? `Projected Score: ${data.scan.projectedScoreAfterPr} / 100 (Defend Lead)`
        : `Projected Score: ${data.scan.visibilityScore} -> ${data.scan.projectedScoreAfterPr} (+${data.prLift} pts)`;
    ctx.save();
    ctx.globalAlpha *= badgeP;
    ctx.font = `800 22px ${FONT_SANS}`;
    const bw = ctx.measureText(label).width + 76;
    const bh = 62;
    const bx = CANVAS_W - 56 - bw;
    const by = 598 + (1 - badgeP) * 28;

    ctx.shadowColor = "rgba(16, 185, 129, 0.42)";
    ctx.shadowBlur = 32;
    roundedRect(ctx, bx, by, bw, bh, 18);
    const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    bGrad.addColorStop(0, "#059669");
    bGrad.addColorStop(1, "#10B981");
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    roundedRect(ctx, bx, by, bw, bh, 18);
    ctx.strokeStyle = "rgba(209, 250, 229, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Upward trend arrow dot
    ctx.fillStyle = "#ECFDF5";
    ctx.beginPath();
    ctx.arc(bx + 28, by + bh / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#022C22";
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillText(label, bx + 48, by + bh / 2 + 1);
    ctx.restore();
  }

  // Bottom-left helper pill
  const leftNoteP = easeOutCubic(segment(t, 17.6, 18.2));
  if (leftNoteP > 0.002) {
    ctx.save();
    ctx.globalAlpha *= leftNoteP;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#94A3B8";
    ctx.font = `600 15px ${FONT_MONO}`;
    ctx.fillText("Ready to open directly against your repo in 1 click.", 56, 629);
    ctx.restore();
  }

  ctx.restore();
}

function drawScene5Cta(ctx: CanvasRenderingContext2D, data: DerivedSceneData, t: number) {
  const op = sceneOpacity(t, 19.6, 24.0, 0.45, 0.0);
  if (op <= 0.002) return;

  const localT = Math.max(0, t - 19.6);
  const logoP = easeOutQuart(segment(t, 19.75, 20.4));
  const headP = easeOutQuart(segment(t, 20.05, 20.75));
  const subP = easeOutCubic(segment(t, 20.35, 21.0));
  const urlP = easeOutQuart(segment(t, 20.6, 21.3));

  ctx.save();
  ctx.globalAlpha = op;

  // Concentric ambient keynote rings
  ctx.save();
  for (let i = 0; i < 3; i += 1) {
    const phase = (localT * 0.45 + i * 0.33) % 1;
    const rad = 110 + phase * 340;
    const alpha = (1 - phase) * 0.14;
    ctx.beginPath();
    ctx.arc(CANVAS_W / 2, CANVAS_H / 2 - 20, rad, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // Brand emblem + wordmark
  ctx.save();
  ctx.globalAlpha *= logoP;
  const markY = 166 + (1 - logoP) * 18;
  drawCiteMergeMark(ctx, CANVAS_W / 2 - 118, markY, 46);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 34px ${FONT_SANS}`;
  ctx.fillText("CiteMerge", CANVAS_W / 2 - 58, markY + 24);

  const shipText = "SHIP IN 7 DAYS";
  ctx.font = `700 12px ${FONT_MONO}`;
  const shipW = ctx.measureText(shipText).width + 44;
  drawPill(ctx, (CANVAS_W - shipW) / 2, markY + 62, shipText, {
    font: `700 12px ${FONT_MONO}`,
    padX: 14,
    height: 30,
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.42)",
    color: "#6EE7B7",
    dotColor: "#10B981",
  });
  ctx.restore();

  // Personalized headline
  const hasRealName = Boolean(data.prospectName && data.prospectName !== "[Name]");
  const headline = `${hasRealName ? data.prospectName + ", your" : "Your"} PR diff is ready for ${data.scan.brandName}.`;

  ctx.save();
  ctx.globalAlpha *= headP;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 50px ${FONT_SANS}`;
  const headLines = wrapText(ctx, headline, CANVAS_W - 180, 2);
  const headStartY = headLines.length > 1 ? 336 : 362;
  headLines.forEach((line, idx) => {
    ctx.fillText(line, CANVAS_W / 2, headStartY + idx * 60 + (1 - headP) * 20);
  });
  ctx.restore();

  // Subline
  ctx.save();
  ctx.globalAlpha *= subP;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#CBD5E1";
  ctx.font = `500 23px ${FONT_SANS}`;
  ctx.fillText(
    "Merge the sample fix free, or fix your top 10 buyer prompts in 7 days.",
    CANVAS_W / 2,
    headLines.length > 1 ? 454 + (1 - subP) * 14 : 434 + (1 - subP) * 14
  );
  ctx.restore();

  // URL pill
  ctx.save();
  ctx.globalAlpha *= urlP;
  const pillY = (headLines.length > 1 ? 506 : 494) + (1 - urlP) * 18;
  ctx.font = `700 20px ${FONT_MONO}`;
  const displayUrl = truncateText(ctx, data.cleanUrl, CANVAS_W - 220);
  const uw = ctx.measureText(displayUrl).width + 72;
  const ux = (CANVAS_W - uw) / 2;

  ctx.shadowColor = "rgba(16, 185, 129, 0.35)";
  ctx.shadowBlur = 28;
  roundedRect(ctx, ux, pillY, uw, 58, 29);
  ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
  ctx.fill();
  ctx.shadowBlur = 0;

  roundedRect(ctx, ux, pillY, uw, 58, 29);
  ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#34D399";
  ctx.beginPath();
  ctx.arc(ux + 28, pillY + 29, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ECFDF5";
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillText(displayUrl, ux + 46, pillY + 30);
  ctx.restore();

  // Footer micro-line
  ctx.save();
  ctx.globalAlpha *= subP;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#64748B";
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillText(
    "NO MANDATORY RETAINERS  |  READY-TO-MERGE GITHUB PR  |  POST-MERGE VERIFICATION SCAN",
    CANVAS_W / 2,
    618
  );
  ctx.restore();

  ctx.restore();
}

function getActiveSceneIndex(t: number): number {
  for (let i = 0; i < SCENES.length; i += 1) {
    if (t < SCENES[i].end || i === SCENES.length - 1) return i;
  }
  return SCENES.length - 1;
}

function renderVideoFrame(ctx: CanvasRenderingContext2D, data: DerivedSceneData, rawTime: number) {
  const t = Math.max(0, Math.min(DURATION_SEC, rawTime));
  const sceneIdx = getActiveSceneIndex(t);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawBackdrop(ctx, t, sceneIdx);

  if (t < 4.85) drawScene1Hook(ctx, data, t);
  if (t >= 4.75 && t < 9.85) drawScene2Competitors(ctx, data, t);
  if (t >= 9.75 && t < 14.85) drawScene3Diagnostic(ctx, data, t);
  if (t >= 14.75 && t < 19.65) drawScene4PrDiff(ctx, data, t);
  if (t >= 19.55) drawScene5Cta(ctx, data, t);
}

function pickRecorderMimeType(): { mimeType: string | null; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: null, ext: "webm" };
  }
  if (typeof MediaRecorder.isTypeSupported === "function") {
    for (const candidate of CANDIDATE_MIME_TYPES) {
      try {
        if (MediaRecorder.isTypeSupported(candidate)) {
          return {
            mimeType: candidate,
            ext: candidate.includes("mp4") ? "mp4" : "webm",
          };
        }
      } catch {
        // Ignore probe failures and keep checking fallbacks
      }
    }
  }
  return { mimeType: null, ext: "webm" };
}

export function TeardownVideoStudio({
  scan,
  prospectName,
  teardownUrl,
}: TeardownVideoStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const exportFinishTimerRef = useRef<number | null>(null);
  const activeExportUrlRef = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelExportRef = useRef(false);

  const currentTimeRef = useRef(0);
  const isPlayingRef = useRef(true);
  const isExportingRef = useRef(false);
  const lastUiSyncRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportedVideo, setExportedVideo] = useState<{
    url: string;
    fileName: string;
    sizeLabel: string;
    format: string;
  } | null>(null);
  const [showRecordedPreview, setShowRecordedPreview] = useState(false);
  const [supportedFormatLabel, setSupportedFormatLabel] = useState<string>("MP4 / WebM");

  const sceneData = useMemo<DerivedSceneData>(() => {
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

    const prLift = Math.max(0, scan.projectedScoreAfterPr - scan.visibilityScore);
    const cleanUrl = teardownUrl.replace(/^https?:\/\//, "");
    const rawTagline = (scan.tagline || `${scan.brandName} AI-ready summary`).replace(/\s+/g, " ").trim();
    const taglineSnippet = rawTagline.length > 68 ? rawTagline.slice(0, 65).trimEnd() + "..." : rawTagline;

    const rawShare = (scan.competitorShareOfVoice || []).slice(0, 4);
    let shareSegments: ShareSegment[];
    if (rawShare.length > 0) {
      let rivalIdx = 0;
      shareSegments = rawShare.map((entry) => {
        if (entry.isBrand) {
          return {
            name: entry.name,
            percentage: Math.max(0, entry.percentage),
            isBrand: true,
            color: "#10B981",
          };
        }
        const color = SHARE_RIVAL_COLORS[Math.min(rivalIdx, SHARE_RIVAL_COLORS.length - 1)];
        rivalIdx += 1;
        return {
          name: entry.name,
          percentage: Math.max(0, entry.percentage),
          isBrand: false,
          color,
        };
      });
    } else {
      const brandShare = Math.min(25, Math.round(scan.visibilityScore * 0.28));
      const rem = 100 - brandShare;
      const aShare = Math.round(rem * 0.56);
      const bShare = Math.max(0, rem - aShare);
      shareSegments = [
        { name: compA, percentage: aShare, isBrand: false, color: "#F59E0B" },
        { name: compB, percentage: bShare, isBrand: false, color: "#F43F5E" },
        { name: scan.brandName, percentage: brandShare, isBrand: true, color: "#10B981" },
      ];
    }

    return {
      scan,
      prospectName,
      teardownUrl,
      cleanUrl,
      stolenPrompt,
      compA,
      compB,
      compASlug: slugify(compA),
      prLift,
      taglineSnippet,
      shareSegments,
    };
  }, [scan, prospectName, teardownUrl]);

  const sceneDataRef = useRef<DerivedSceneData>(sceneData);
  useEffect(() => {
    sceneDataRef.current = sceneData;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (ctx && !isExportingRef.current) {
      renderVideoFrame(ctx, sceneData, currentTimeRef.current);
    }
  }, [sceneData]);

  useEffect(() => {
    const detected = pickRecorderMimeType();
    if (detected.mimeType) {
      setSupportedFormatLabel(detected.ext.toUpperCase());
    }
  }, []);

  const stopPreviewLoop = useCallback(() => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
  }, []);

  const stopExportLoop = useCallback(() => {
    if (exportRafRef.current !== null) {
      cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
  }, []);

  const stopMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const drawAt = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderVideoFrame(ctx, sceneDataRef.current, timeSec);
  }, []);

  // Preview playback loop (strictly isolated from exportRafRef)
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (!isPlaying || isExporting) {
      stopPreviewLoop();
      if (!isExportingRef.current) {
        drawAt(currentTimeRef.current);
      }
      return;
    }

    let lastNow = performance.now();
    const tick = (now: number) => {
      if (!isPlayingRef.current || isExportingRef.current) return;
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;
      const nextTime = Math.min(DURATION_SEC, currentTimeRef.current + dt);
      currentTimeRef.current = nextTime;
      drawAt(nextTime);

      if (now - lastUiSyncRef.current >= 50 || nextTime >= DURATION_SEC) {
        lastUiSyncRef.current = now;
        setCurrentTime(nextTime);
      }

      if (nextTime >= DURATION_SEC) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        previewRafRef.current = null;
        return;
      }

      previewRafRef.current = requestAnimationFrame(tick);
    };

    drawAt(currentTimeRef.current);
    previewRafRef.current = requestAnimationFrame(tick);

    return () => {
      stopPreviewLoop();
    };
  }, [isPlaying, isExporting, drawAt, stopPreviewLoop]);

  // Ensure unmount cleans up all animation frames, streams, timers, and blob URLs
  useEffect(() => {
    return () => {
      cancelExportRef.current = true;
      stopPreviewLoop();
      stopExportLoop();
      if (exportFinishTimerRef.current !== null) {
        window.clearTimeout(exportFinishTimerRef.current);
        exportFinishTimerRef.current = null;
      }
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore teardown errors
        }
      }
      recorderRef.current = null;
      stopMediaTracks();
      if (activeExportUrlRef.current) {
        URL.revokeObjectURL(activeExportUrlRef.current);
        activeExportUrlRef.current = null;
      }
    };
  }, [stopPreviewLoop, stopExportLoop, stopMediaTracks]);

  const handleTogglePlay = () => {
    if (isExporting) return;
    if (currentTimeRef.current >= DURATION_SEC - 0.05) {
      currentTimeRef.current = 0;
      setCurrentTime(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleReplay = () => {
    if (isExporting) return;
    currentTimeRef.current = 0;
    setCurrentTime(0);
    drawAt(0);
    setIsPlaying(true);
  };

  const handleScrub = (nextSec: number) => {
    if (isExporting) return;
    const clamped = Math.max(0, Math.min(DURATION_SEC, nextSec));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    drawAt(clamped);
  };

  const handleCancelExport = () => {
    cancelExportRef.current = true;
    stopExportLoop();
    if (exportFinishTimerRef.current !== null) {
      window.clearTimeout(exportFinishTimerRef.current);
      exportFinishTimerRef.current = null;
    }
    const activeRecorder = recorderRef.current;
    recorderRef.current = null;
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.stop();
      } catch {
        // Ignore stop errors during cancel
      }
    }
    stopMediaTracks();
    isExportingRef.current = false;
    setIsExporting(false);
    setExportProgress(0);
    setExportError("Video export cancelled.");
  };

  const handleExportVideo = () => {
    if (isExportingRef.current) return;
    setExportError(null);
    setExportSuccess(null);
    setShowRecordedPreview(false);

    if (activeExportUrlRef.current) {
      URL.revokeObjectURL(activeExportUrlRef.current);
      activeExportUrlRef.current = null;
    }
    setExportedVideo(null);

    const canvas = canvasRef.current;
    if (!canvas) {
      setExportError("Video canvas is not ready yet. Please try again.");
      return;
    }

    if (
      typeof MediaRecorder === "undefined" ||
      typeof canvas.captureStream !== "function"
    ) {
      setExportError(
        "Your browser does not support in-browser video recording (MediaRecorder + canvas.captureStream). Try the latest Chrome, Edge, Firefox, or Safari, or download the Static Scorecard PNG."
      );
      return;
    }

    stopPreviewLoop();
    stopExportLoop();
    isPlayingRef.current = false;
    setIsPlaying(false);
    cancelExportRef.current = false;

    const { mimeType, ext: guessedExt } = pickRecorderMimeType();
    let stream: MediaStream;
    try {
      stream = canvas.captureStream(FPS);
    } catch {
      setExportError(
        "Could not start canvas video capture in this browser. Try downloading the Static Scorecard PNG instead."
      );
      return;
    }

    let recorder: MediaRecorder;
    try {
      const options: MediaRecorderOptions = {
        videoBitsPerSecond: VIDEO_BITRATE_BPS,
      };
      if (mimeType) {
        options.mimeType = mimeType;
      }
      recorder = new MediaRecorder(stream, options);
    } catch {
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        setExportError(
          "Could not initialize HD MediaRecorder codec in this browser. Try Chrome or Edge for instant MP4/WebM export."
        );
        return;
      }
    }

    const chunks: BlobPart[] = [];
    streamRef.current = stream;
    recorderRef.current = recorder;
    isExportingRef.current = true;
    setIsExporting(true);
    setExportProgress(1);

    recorder.ondataavailable = (ev) => {
      if (recorderRef.current !== recorder) return;
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      if (recorderRef.current !== recorder) return;
      if (cancelExportRef.current) return;
      stopExportLoop();
      stopMediaTracks();
      recorderRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      setExportProgress(0);
      setExportError("Video encoding failed during export. Please retry or use Chrome/Edge.");
    };

    recorder.onstop = () => {
      if (recorderRef.current !== recorder) return;
      stopExportLoop();
      stopMediaTracks();
      recorderRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);

      if (cancelExportRef.current) {
        return;
      }

      const finalMime = recorder.mimeType || mimeType || `video/${guessedExt}`;
      const finalExt: "mp4" | "webm" = finalMime.includes("mp4") ? "mp4" : "webm";
      if (chunks.length === 0) {
        setExportError("No video frames were recorded. Keep this tab visible during export and try again.");
        return;
      }

      const blob = new Blob(chunks, { type: finalMime });
      const url = URL.createObjectURL(blob);
      activeExportUrlRef.current = url;

      const safeDomain =
        scan.domain.replace(/[^a-zA-Z0-9.-]+/g, "-").replace(/^-+|-+$/g, "") || "site";
      const fileName = `citemerge-teardown-${safeDomain}.${finalExt}`;
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);

      setExportedVideo({
        url,
        fileName,
        sizeLabel: `${sizeMb} MB`,
        format: finalExt.toUpperCase(),
      });

      // Attempt immediate download (works on Chrome/Firefox/Edge; Safari users also get the persistent Save button below)
      try {
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch {
        // Persistent Save link below handles manual click cleanly
      }

      setExportProgress(100);
      setExportSuccess(`Ready: ${fileName} (${sizeMb} MB, 1280x720 ${FPS}fps)`);
    };

    // Draw first frame before starting recorder so t=0 is crisp
    currentTimeRef.current = 0;
    setCurrentTime(0);
    drawAt(0);

    try {
      recorder.start(1000);
    } catch {
      try {
        recorder.start();
      } catch {
        stopMediaTracks();
        recorderRef.current = null;
        isExportingRef.current = false;
        setIsExporting(false);
        setExportError("MediaRecorder failed to start. Try keeping this tab active and retrying.");
        return;
      }
    }

    const startTime = performance.now();
    let lastPctUpdate = -1;

    const renderExportTick = (now: number) => {
      if (cancelExportRef.current || !isExportingRef.current) return;

      const elapsed = Math.min(DURATION_SEC, (now - startTime) / 1000);
      currentTimeRef.current = elapsed;
      drawAt(elapsed);

      const pct = Math.min(99, Math.max(1, Math.round((elapsed / DURATION_SEC) * 100)));
      if (pct !== lastPctUpdate) {
        lastPctUpdate = pct;
        setExportProgress(pct);
        setCurrentTime(elapsed);
      }

      if (elapsed >= DURATION_SEC) {
        // Hold final closing frame briefly so encoder flushes the CTA cleanly
        drawAt(DURATION_SEC);
        exportRafRef.current = null;
        exportFinishTimerRef.current = window.setTimeout(() => {
          exportFinishTimerRef.current = null;
          if (
            !cancelExportRef.current &&
            recorderRef.current &&
            recorderRef.current.state !== "inactive"
          ) {
            try {
              if (typeof recorderRef.current.requestData === "function") {
                recorderRef.current.requestData();
              }
            } catch {
              // Ignore optional requestData failure
            }
            recorderRef.current.stop();
          }
        }, 250);
        return;
      }

      exportRafRef.current = requestAnimationFrame(renderExportTick);
    };

    exportRafRef.current = requestAnimationFrame(renderExportTick);
  };

  const activeSceneIdx = getActiveSceneIndex(currentTime);
  const progressPct = (currentTime / DURATION_SEC) * 100;
  const fileExtHint =
    supportedFormatLabel === "MP4"
      ? "mp4"
      : supportedFormatLabel === "WEBM"
      ? "webm"
      : "mp4";

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#060911]/90 p-4">
      {/* Studio header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10">
            <Film className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">
              24s HD Teardown Video Studio
            </p>
            <p className="text-[11px] text-slate-400">
              1280x720 at {FPS}fps, rendered 100% locally in your browser. Zero external APIs.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
            {SCENES[activeSceneIdx].code}
          </span>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-300">
            1280x720 {supportedFormatLabel}
          </span>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="relative mx-auto w-fit max-w-[min(100%,680px)] overflow-hidden rounded-xl border border-white/[0.1] bg-[#060911] shadow-[0_16px_60px_rgba(0,0,0,0.55)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block h-auto max-h-[42vh] w-auto max-w-full"
          style={{ aspectRatio: "16 / 9" }}
        />
        {isExporting && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3 pt-8">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-200">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                Rendering HD Video: {exportProgress}%...
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                Keep this tab open
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Interactive Scrubber & Scene Markers */}
      <div className="mt-3.5 rounded-lg border border-white/[0.07] bg-[#0C1220]/90 p-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={isExporting}
              aria-label={isPlaying ? "Pause video preview" : "Play video preview"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#111A2E] text-white transition hover:border-emerald-500/40 hover:bg-[#16223B] disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              disabled={isExporting}
              aria-label="Replay video from start"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#111A2E] text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="min-w-[88px] shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums text-slate-300">
            {formatClock(currentTime)} / {formatClock(DURATION_SEC)}
          </span>

          <div className="relative flex flex-1 items-center">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={DURATION_SEC}
              step={0.05}
              value={currentTime}
              disabled={isExporting}
              aria-label="Video timeline scrubber"
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              className="absolute inset-0 h-5 w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        {/* 5 Clickable Scene Markers */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {SCENES.map((scene, idx) => {
            const active = idx === activeSceneIdx;
            return (
              <button
                key={scene.id}
                type="button"
                disabled={isExporting}
                onClick={() => handleScrub(scene.start + 0.85)}
                className={`flex flex-col items-center rounded-md border px-2 py-1.5 text-center transition disabled:opacity-50 ${
                  active
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
                    : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/[0.14] hover:text-slate-200"
                }`}
              >
                <span className="text-[11px] font-semibold leading-tight">
                  {scene.label}
                </span>
                <span className="mt-0.5 font-mono text-[9px] tabular-nums text-slate-500">
                  {formatClock(scene.start)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Export Row & Status */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] leading-relaxed text-slate-400">
          Sized for LinkedIn DMs &amp; cold email autoplay. Auto-downloads as{" "}
          <span className="font-mono text-slate-200">
            citemerge-teardown-{scan.domain}.{fileExtHint}
          </span>
          .
        </p>

        <div className="flex items-center gap-2">
          {isExporting && (
            <button
              type="button"
              onClick={handleCancelExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#111A2E] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-[#16223B]"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleExportVideo}
            disabled={isExporting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:cursor-wait disabled:opacity-80"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering HD Video: {exportProgress}%...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export HD Video (MP4 / WebM)
              </>
            )}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{exportError}</span>
        </div>
      )}

      {exportSuccess && exportedVideo && !isExporting && (
        <div className="mt-3 space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="font-medium">{exportSuccess}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRecordedPreview((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C1220] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:text-white"
              >
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                {showRecordedPreview ? "Hide Video File" : "Verify Video File"}
              </button>
              <a
                href={exportedVideo.url}
                download={exportedVideo.fileName}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                Save {exportedVideo.format} ({exportedVideo.sizeLabel})
              </a>
            </div>
          </div>

          {showRecordedPreview && (
            <video
              src={exportedVideo.url}
              controls
              playsInline
              className="w-full rounded-lg border border-white/10 bg-black"
              style={{ aspectRatio: "16 / 9" }}
            />
          )}
        </div>
      )}
    </div>
  );
}
