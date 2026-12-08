import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeDomainInput } from "@/lib/utils";
import { runFullSiteScan } from "@/lib/scanner";
import { getSupabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

const scanRequestSchema = z.object({
  url: z.string().min(3, "Please enter a valid domain or URL."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = scanRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload." },
        { status: 400 }
      );
    }

    let normalized: { domain: string; url: string };
    try {
      normalized = normalizeDomainInput(parsed.data.url);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid domain." },
        { status: 400 }
      );
    }

    const result = await runFullSiteScan(normalized.domain, normalized.url);

    // Optional Supabase logging when credentials are configured
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { error: insertError } = await supabase.from("scans").insert({
          id: result.id,
          domain: result.domain,
          url: result.url,
          brand_name: result.brandName,
          niche: result.niche,
          visibility_score: result.visibilityScore,
          status_label: result.statusBadge,
          competitors: result.competitors,
          technical_readiness: result.technicalReadiness,
          social_footprint: result.socialFootprint,
          prompt_results: result.promptAudit,
          data_sources: result.dataSources,
        });
        if (!insertError) {
          result.dataSources.supabaseLogged = true;
        }
      } catch {
        // Non-blocking: never fail a scan due to analytics DB logging
      }
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[POST /api/scan] error:", err);
    return NextResponse.json(
      { error: "Failed to complete AI visibility scan. Please try again." },
      { status: 500 }
    );
  }
}
