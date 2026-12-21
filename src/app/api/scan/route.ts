import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeDomainInput } from "@/lib/utils";
import { runFullSiteScan } from "@/lib/scanner";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  checkRateLimit,
  getCachedScan,
  getClientIp,
  getSupabaseCachedScan,
  setCachedScan,
} from "@/lib/cache-ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const scanRequestSchema = z.object({
  url: z.string().min(3, "Please enter a valid domain or URL."),
  forceRefresh: z.boolean().optional().default(false),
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

    // 1. Check 12-hour in-memory + Supabase cache unless forceRefresh is true
    if (!parsed.data.forceRefresh) {
      const memoryHit = getCachedScan(normalized.domain);
      if (memoryHit) {
        return NextResponse.json(
          { ...memoryHit, cached: true },
          { status: 200 }
        );
      }

      const dbHit = await getSupabaseCachedScan(normalized.domain);
      if (dbHit) {
        return NextResponse.json(
          { ...dbHit, cached: true },
          { status: 200 }
        );
      }
    }

    // 2. Enforce sliding-window IP rate limit on uncached fresh scans (8/hr)
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(clientIp);
    if (!rateLimit.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
      return NextResponse.json(
        {
          error: `Hourly fresh-scan limit reached (max 8 uncached scans per hour). Please retry in ${waitMinutes} minute(s).`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
            "X-RateLimit-Remaining": "0",
          },
        }
      );
    }

    // 3. Run live site scan
    const result = await runFullSiteScan(normalized.domain, normalized.url);
    result.cached = false;

    // 4. Optional Supabase logging when credentials are configured
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const baseRow = {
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
        };

        const { error: insertWithPayloadError } = await supabase
          .from("scans")
          .insert({ ...baseRow, scan_payload: result });

        if (!insertWithPayloadError) {
          result.dataSources.supabaseLogged = true;
        } else {
          console.error(
            "[POST /api/scan] Supabase insert with scan_payload failed:",
            insertWithPayloadError.code,
            insertWithPayloadError.message
          );
          // Fallback for schemas that have not added scan_payload yet
          const { error: fallbackInsertError } = await supabase
            .from("scans")
            .insert(baseRow);
          if (!fallbackInsertError) {
            result.dataSources.supabaseLogged = true;
          } else {
            console.error(
              "[POST /api/scan] Supabase fallback insert failed:",
              fallbackInsertError.code,
              fallbackInsertError.message
            );
          }
        }
      } catch (dbErr) {
        console.error("[POST /api/scan] Supabase exception:", dbErr);
        // Non-blocking: never fail a scan due to analytics DB logging
      }
    }

    // 5. Save in 12-hour LRU cache
    setCachedScan(normalized.domain, result);

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "X-RateLimit-Remaining": String(rateLimit.remaining),
      },
    });
  } catch (err) {
    console.error("[POST /api/scan] error:", err);
    return NextResponse.json(
      { error: "Failed to complete AI visibility scan. Please try again." },
      { status: 500 }
    );
  }
}
