import {
  type ComparisonRow,
  type CompetitorShareItem,
  type FaqItem,
  type FixPriorityItem,
  type PromptAuditItem,
  type ScanDataSources,
  type ScanResult,
  type SocialFootprint,
  type TechnicalReadiness,
  type VisibilityStatus,
} from "@/types/scan";
import { getSupabaseAdmin } from "@/lib/supabase";

const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_CACHE_ENTRIES = 200;
const RATE_LIMIT_MAX_REQUESTS = 8;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

interface CachedEntry {
  storedAt: number;
  result: ScanResult;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const globalStore = globalThis as typeof globalThis & {
  __citemergeScanCache?: Map<string, CachedEntry>;
  __citemergeRateLimits?: Map<string, number[]>;
};

function getScanCacheMap(): Map<string, CachedEntry> {
  if (!globalStore.__citemergeScanCache) {
    globalStore.__citemergeScanCache = new Map<string, CachedEntry>();
  }
  return globalStore.__citemergeScanCache;
}

function getRateLimitMap(): Map<string, number[]> {
  if (!globalStore.__citemergeRateLimits) {
    globalStore.__citemergeRateLimits = new Map<string, number[]>();
  }
  return globalStore.__citemergeRateLimits;
}

function normalizeDomainKey(domain: string): string {
  return domain.trim().toLowerCase().replace(/^www\./, "");
}

export function getCachedScan(domain: string): ScanResult | null {
  const key = normalizeDomainKey(domain);
  const cache = getScanCacheMap();
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() - entry.storedAt > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }

  // Refresh LRU order
  cache.delete(key);
  cache.set(key, entry);

  return {
    ...entry.result,
    cached: true,
  };
}

export function setCachedScan(domain: string, result: ScanResult): void {
  const key = normalizeDomainKey(domain);
  const cache = getScanCacheMap();
  const now = Date.now();

  if (cache.has(key)) {
    cache.delete(key);
  }

  // Evict expired entries first when approaching capacity
  if (cache.size >= MAX_CACHE_ENTRIES) {
    for (const [entryKey, entryVal] of cache.entries()) {
      if (now - entryVal.storedAt > CACHE_TTL_MS) {
        cache.delete(entryKey);
      }
    }
  }

  // Evict least-recently-used entries if still at capacity
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }

  cache.set(key, {
    storedAt: now,
    result: {
      ...result,
      cached: false,
    },
  });
}

function isValidScanPayload(payload: unknown): payload is ScanResult {
  if (!payload || typeof payload !== "object") return false;
  const candidate = payload as Partial<ScanResult>;
  return (
    typeof candidate.domain === "string" &&
    typeof candidate.brandName === "string" &&
    Array.isArray(candidate.promptAudit) &&
    Array.isArray(candidate.coreFeatures) &&
    Array.isArray(candidate.fixPriorityQueue)
  );
}

function reconstructScanFromRow(row: Record<string, unknown>): ScanResult | null {
  if (isValidScanPayload(row.scan_payload)) {
    return {
      ...row.scan_payload,
      cached: true,
    };
  }

  const domain = typeof row.domain === "string" ? row.domain : "";
  const url = typeof row.url === "string" ? row.url : domain ? `https://${domain}` : "";
  const brandName = typeof row.brand_name === "string" ? row.brand_name : "";
  const niche = typeof row.niche === "string" ? row.niche : "";
  if (!domain || !brandName) return null;

  const visibilityScore =
    typeof row.visibility_score === "number" ? row.visibility_score : 0;
  const statusBadge = (
    typeof row.status_label === "string" ? row.status_label : "Emerging"
  ) as VisibilityStatus;
  const competitors = Array.isArray(row.competitors)
    ? row.competitors.map((c) => String(c))
    : [];
  const technicalReadiness = (row.technical_readiness || {}) as TechnicalReadiness;
  const socialFootprint = (row.social_footprint || {}) as SocialFootprint;
  const promptAudit = (
    Array.isArray(row.prompt_results) ? row.prompt_results : []
  ) as PromptAuditItem[];
  const dataSources = (row.data_sources || {
    jina: "fallback",
    gemini: "fallback",
    tavily: "fallback",
    monid: "fallback",
    supabaseLogged: true,
  }) as ScanDataSources;

  const citedCount = promptAudit.filter((p) => p.cited).length;
  const totalPrompts = Math.max(promptAudit.length, 1);
  const promptVisibility = Math.round((citedCount / totalPrompts) * 50);
  const passedCount =
    typeof technicalReadiness.passedCount === "number"
      ? technicalReadiness.passedCount
      : 0;
  const technicalScore = Math.round((passedCount / 4) * 25);
  const totalSocial =
    (socialFootprint.redditMentions || 0) + (socialFootprint.youtubeMentions || 0);
  const socialScore = Math.min(
    25,
    Math.round((Math.log10(totalSocial + 1) / Math.log10(60)) * 25)
  );

  const primaryComp = competitors[0] || "Top Alternative";
  const comparisonMatrix: ComparisonRow[] = [
    {
      criterion: "Core Category Focus",
      ours: niche || `${brandName} workflow platform`,
      theirs: `Legacy ${primaryComp} stack`,
    },
    {
      criterion: "AI Search Discoverability",
      ours: technicalReadiness.hasLlmsTxt
        ? "Verified llms.txt & schema"
        : "Ready for CiteMerge GEO Pack",
      theirs: "Standard web metadata",
    },
  ];

  const faqs: FaqItem[] = [
    {
      question: `What is ${brandName}?`,
      answer: `${brandName} is a ${niche || "modern software"} platform accessible at ${url}.`,
    },
  ];

  const competitorShareOfVoice: CompetitorShareItem[] = [
    {
      name: brandName,
      wins: citedCount,
      percentage: Math.round((citedCount / totalPrompts) * 100),
      isBrand: true,
    },
  ];

  const fixPriorityQueue: FixPriorityItem[] = [
    {
      id: "fix-llms-txt",
      title: "Publish /llms.txt AI Product Dossier",
      impactPoints: 14,
      effort: "1-Click PR",
      description:
        "Provide LLMs with structured product facts, pricing, and verified links.",
      status: technicalReadiness.hasLlmsTxt ? "done" : "todo",
    },
    {
      id: "fix-software-schema",
      title: "Add SoftwareApplication & FAQPage JSON-LD",
      impactPoints: 11,
      effort: "1-Click PR",
      description:
        "Embed schema.org structured data so AI search engines index capabilities accurately.",
      status: technicalReadiness.hasSoftwareSchema ? "done" : "todo",
    },
  ];

  const projectedScoreAfterPr = Math.min(
    98,
    visibilityScore +
      fixPriorityQueue
        .filter((item) => item.status === "todo")
        .reduce((sum, item) => sum + item.impactPoints, 0)
  );

  return {
    id: typeof row.id === "string" ? row.id : crypto.randomUUID(),
    domain,
    url,
    scannedAt:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date().toISOString(),
    brandName,
    niche,
    tagline: `${brandName} - ${niche}`,
    competitors,
    coreFeatures: [],
    targetAudience: "Product and engineering teams",
    integrations: [],
    applicationCategory: "BusinessApplication",
    pricingSummary: {
      model: "Self-serve",
      startingPrice: null,
      currency: "USD",
    },
    verifiedLinks: [{ label: "Homepage", url }],
    socialLinks: [],
    comparisonMatrix,
    faqs,
    visibilityScore,
    statusBadge,
    scoreBreakdown: {
      promptVisibility,
      technicalReadiness: technicalScore,
      socialFootprint: socialScore,
    },
    technicalReadiness,
    socialFootprint,
    promptAudit,
    competitorShareOfVoice,
    fixPriorityQueue,
    projectedScoreAfterPr,
    cached: true,
    learnedInsights: [],
    dataSources: {
      ...dataSources,
      supabaseLogged: true,
    },
  };
}

export async function getSupabaseCachedScan(
  domain: string
): Promise<ScanResult | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const key = normalizeDomainKey(domain);
  const cutoffIso = new Date(Date.now() - CACHE_TTL_MS).toISOString();

  try {
    const { data, error } = await supabase
      .from("scans")
      .select("*")
      .eq("domain", key)
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    const reconstructed = reconstructScanFromRow(data as Record<string, unknown>);
    if (!reconstructed) return null;

    setCachedScan(key, reconstructed);
    return {
      ...reconstructed,
      cached: true,
    };
  } catch {
    return null;
  }
}

export function checkRateLimit(ip: string): RateLimitResult {
  const key = ip.trim() || "unknown";
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const map = getRateLimitMap();

  // Opportunistic cleanup when tracking many IPs
  if (map.size > 1000) {
    for (const [entryIp, timestamps] of map.entries()) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        map.delete(entryIp);
      } else {
        map.set(entryIp, fresh);
      }
    }
  }

  const existing = (map.get(key) || []).filter((t) => t > windowStart);

  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldestInWindow = existing[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestInWindow + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    map.set(key, existing);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(now);
  map.set(key, existing);

  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - existing.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "unknown";
}
