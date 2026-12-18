import { NextResponse } from "next/server";
import { runDailyLearningCycle } from "@/lib/learning";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return true;

  const authHeader = request.headers.get("authorization") || "";
  return authHeader === `Bearer ${cronSecret}`;
}

async function handleLearnCron(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await runDailyLearningCycle();
    return NextResponse.json(summary, { status: 200 });
  } catch (err) {
    console.error("[/api/cron/learn] error:", err);
    return NextResponse.json(
      { error: "Failed to run daily learning cycle." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleLearnCron(request);
}

export async function POST(request: Request) {
  return handleLearnCron(request);
}
