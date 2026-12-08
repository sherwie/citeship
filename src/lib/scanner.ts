import crypto from "crypto";
import {
  type BotAccessStatus,
  type PromptAuditItem,
  type ScanResult,
  type SocialFootprint,
  type SocialMentionSample,
  type TechnicalReadiness,
  type VisibilityStatus,
} from "@/types/scan";
import { deriveBrandNameFromDomain, safeJsonParse } from "@/lib/utils";

const FETCH_TIMEOUT_MS = 8000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: "follow",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextSafe(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; text: string }> {
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "GET",
        headers: {
          "User-Agent": "CiteShipBot/1.0 (+https://citeship.app)",
          ...headers,
        },
        cache: "no-store",
      },
      timeoutMs
    );
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch {
    return { ok: false, status: 0, text: "" };
  }
}

function parseRobotsForBot(robotsTxt: string, botName: string): BotAccessStatus {
  if (!robotsTxt.trim()) return "unspecified";

  const lines = robotsTxt.split(/\r?\n/);
  const target = botName.toLowerCase();

  let currentAgents: string[] = [];
  let specificStatus: BotAccessStatus | null = null;
  let wildcardStatus: BotAccessStatus | null = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      currentAgents = [];
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      currentAgents.push(value.toLowerCase());
      continue;
    }

    if (directive === "disallow" || directive === "allow") {
      const isSpecific = currentAgents.includes(target);
      const isWildcard = currentAgents.includes("*");
      if (!isSpecific && !isWildcard) continue;

      const blocksRoot = directive === "disallow" && (value === "/" || value === "/*");
      const allowsRoot =
        (directive === "allow" && (value === "/" || value === "/*")) ||
        (directive === "disallow" && value === "");

      if (isSpecific) {
        if (blocksRoot) specificStatus = "blocked";
        else if (allowsRoot && specificStatus !== "blocked") specificStatus = "allowed";
      } else if (isWildcard) {
        if (blocksRoot) wildcardStatus = "blocked";
        else if (allowsRoot && wildcardStatus !== "blocked") wildcardStatus = "allowed";
      }
    }
  }

  if (specificStatus) return specificStatus;
  if (wildcardStatus === "blocked") return "blocked";
  if (wildcardStatus === "allowed") return "allowed";
  return "unspecified";
}

function analyzeRawHtml(html: string): {
  hasSoftwareSchema: boolean;
  detectedSchemaTypes: string[];
  ssrHtmlPassed: boolean;
  ssrTextLength: number;
  title: string;
  metaDescription: string;
} {
  if (!html) {
    return {
      hasSoftwareSchema: false,
      detectedSchemaTypes: [],
      ssrHtmlPassed: false,
      ssrTextLength: 0,
      title: "",
      metaDescription: "",
    };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || "";

  const metaDescMatch =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) ||
    html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
  const metaDescription = metaDescMatch?.[1]?.trim() || "";

  const detectedTypes = new Set<string>();
  const ldJsonRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const collectTypes = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(collectTypes);
      return;
    }
    const record = node as Record<string, unknown>;
    const rawType = record["@type"];
    if (typeof rawType === "string") {
      detectedTypes.add(rawType);
    } else if (Array.isArray(rawType)) {
      rawType.forEach((t) => {
        if (typeof t === "string") detectedTypes.add(t);
      });
    }
    if (record["@graph"]) {
      collectTypes(record["@graph"]);
    }
  };

  while ((match = ldJsonRegex.exec(html)) !== null) {
    const parsed = safeJsonParse<unknown>(match[1]);
    if (parsed) collectTypes(parsed);
  }

  const detectedSchemaTypes = Array.from(detectedTypes);
  const hasSoftwareSchema = detectedSchemaTypes.some((t) =>
    ["softwareapplication", "webapplication", "mobileapplication"].includes(t.toLowerCase())
  );

  // Strip scripts, styles, SVGs, comments, and tags to estimate SSR visible text
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const ssrTextLength = stripped.length;
  const ssrHtmlPassed = ssrTextLength >= 250;

  return {
    hasSoftwareSchema,
    detectedSchemaTypes,
    ssrHtmlPassed,
    ssrTextLength,
    title,
    metaDescription,
  };
}

interface ExtractedBrandProfile {
  brand_name: string;
  niche: string;
  tagline: string;
  competitors: string[];
  prompts: Array<{
    prompt: string;
    intent: PromptAuditItem["intent"];
  }>;
}

const KNOWN_DEMO_PRESETS: Record<string, ExtractedBrandProfile> = {
  "cal.com": {
    brand_name: "Cal.com",
    niche: "Open-source scheduling infrastructure",
    tagline: "Scheduling infrastructure for everyone.",
    competitors: ["Calendly", "SavvyCal", "Acuity Scheduling"],
    prompts: [
      { prompt: "best open source Calendly alternative for SaaS teams", intent: "alternative" },
      { prompt: "embeddable scheduling API for developers", intent: "problem-solution" },
      { prompt: "Cal.com vs Calendly for enterprise routing", intent: "comparison" },
      { prompt: "top self-hosted meeting scheduling tools 2026", intent: "best-of" },
      { prompt: "best round-robin booking software for sales teams", intent: "best-of" },
      { prompt: "white-label appointment scheduling SDK for React", intent: "problem-solution" },
      { prompt: "cheapest team scheduling software with webhooks", intent: "best-of" },
      { prompt: "Calendly alternatives with custom domain support", intent: "alternative" },
    ],
  },
  "resend.com": {
    brand_name: "Resend",
    niche: "Developer-first transactional email API",
    tagline: "Email for developers.",
    competitors: ["SendGrid", "Postmark", "Amazon SES"],
    prompts: [
      { prompt: "best transactional email API for Next.js apps", intent: "best-of" },
      { prompt: "SendGrid alternative with React email templates", intent: "alternative" },
      { prompt: "Resend vs Postmark email deliverability", intent: "comparison" },
      { prompt: "easiest email API for SaaS onboarding emails", intent: "problem-solution" },
      { prompt: "top developer email platforms 2026", intent: "best-of" },
      { prompt: "how to send React Email templates in production", intent: "problem-solution" },
      { prompt: "modern Mailgun alternatives for indie hackers", intent: "alternative" },
      { prompt: "best email API with generous free tier", intent: "best-of" },
    ],
  },
  "dub.co": {
    brand_name: "Dub",
    niche: "Modern link attribution & short links platform",
    tagline: "Modern link management for modern marketing teams.",
    competitors: ["Bitly", "Short.io", "Rebrandly"],
    prompts: [
      { prompt: "best open source Bitly alternative for SaaS", intent: "alternative" },
      { prompt: "link management platform with conversion tracking", intent: "problem-solution" },
      { prompt: "Dub.co vs Bitly for custom branded short links", intent: "comparison" },
      { prompt: "best affiliate and partner attribution software for startups", intent: "best-of" },
      { prompt: "custom domain URL shortener API for developers", intent: "problem-solution" },
      { prompt: "top marketing link analytics tools 2026", intent: "best-of" },
      { prompt: "Rebrandly alternative with Stripe revenue attribution", intent: "alternative" },
      { prompt: "best short link tool for product launches", intent: "best-of" },
    ],
  },
};

function buildFallbackProfile(
  domain: string,
  title: string,
  metaDescription: string
): ExtractedBrandProfile {
  const preset = KNOWN_DEMO_PRESETS[domain];
  if (preset) return preset;

  const brandName = deriveBrandNameFromDomain(domain);
  const cleanTitle = title.split(/[-|:]/)[0]?.trim();
  const resolvedBrand =
    cleanTitle && cleanTitle.length >= 2 && cleanTitle.length <= 28 ? cleanTitle : brandName;
  const niche = metaDescription
    ? metaDescription.slice(0, 90).replace(/\.$/, "")
    : `B2B SaaS software (${domain})`;
  const tagline = metaDescription || `${resolvedBrand} helps teams work faster online.`;
  const competitors = ["HubSpot", "Notion", "Linear"];

  return {
    brand_name: resolvedBrand,
    niche,
    tagline,
    competitors,
    prompts: [
      { prompt: `best ${niche.toLowerCase().slice(0, 48)} tools in 2026`, intent: "best-of" },
      { prompt: `top alternatives to ${competitors[0]} for startups`, intent: "alternative" },
      { prompt: `${resolvedBrand} vs ${competitors[0]} comparison`, intent: "comparison" },
      { prompt: `recommended software for ${niche.toLowerCase().slice(0, 44)}`, intent: "problem-solution" },
      { prompt: `most affordable ${niche.toLowerCase().slice(0, 44)} platform`, intent: "best-of" },
      { prompt: `best ${competitors[1]} alternative for modern teams`, intent: "alternative" },
      { prompt: `which tool is best for ${resolvedBrand.toLowerCase()} workflows`, intent: "problem-solution" },
      { prompt: `${resolvedBrand} review and pricing vs competitors`, intent: "comparison" },
    ],
  };
}

async function extractProfileWithGemini(
  domain: string,
  siteCopy: string,
  title: string,
  metaDescription: string
): Promise<{ profile: ExtractedBrandProfile; mode: "live" | "fallback" }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      profile: buildFallbackProfile(domain, title, metaDescription),
      mode: "fallback",
    };
  }

  const configuredModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const candidateModels = Array.from(
    new Set([configuredModel, "gemini-3.5-flash-lite", "gemini-2.5-flash"])
  );

  const promptText = `You are an AI Search (GEO) analyst. Given the website copy for "${domain}", extract structured brand intelligence as STRICT JSON with NO markdown fences.

Website title: ${title || "Unknown"}
Meta description: ${metaDescription || "Unknown"}
Website copy excerpt:
${siteCopy.slice(0, 6000)}

Return JSON matching this exact shape:
{
  "brand_name": "Short brand name",
  "niche": "Concise 3-8 word product category",
  "tagline": "One-sentence product value proposition",
  "competitors": ["Competitor 1", "Competitor 2", "Competitor 3"],
  "prompts": [
    { "prompt": "realistic high-intent buyer query a user asks ChatGPT or Perplexity", "intent": "best-of" | "alternative" | "comparison" | "problem-solution" }
  ]
}

Rules:
- Provide exactly 3 realistic direct competitors.
- Provide exactly 8 high-intent buyer prompts (mix of non-branded category queries, competitor alternatives, and comparisons).
- Keep prompts natural, under 12 words each.`;

  for (const model of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        },
        12000
      );

      if (!res.ok) {
        if (res.status === 404) continue;
        throw new Error(`Gemini HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const parsed = safeJsonParse<Partial<ExtractedBrandProfile>>(rawText);

      if (
        parsed &&
        parsed.brand_name &&
        parsed.niche &&
        Array.isArray(parsed.competitors) &&
        parsed.competitors.length >= 1 &&
        Array.isArray(parsed.prompts) &&
        parsed.prompts.length >= 4
      ) {
        const normalizedPrompts = parsed.prompts
          .slice(0, 10)
          .map((item) => {
            const intentValue = item?.intent;
            const validIntent: PromptAuditItem["intent"] =
              intentValue === "comparison" ||
              intentValue === "best-of" ||
              intentValue === "alternative" ||
              intentValue === "problem-solution"
                ? intentValue
                : "best-of";
            return {
              prompt: String(item?.prompt || "").trim(),
              intent: validIntent,
            };
          })
          .filter((p) => p.prompt.length > 4);

        if (normalizedPrompts.length >= 4) {
          return {
            mode: "live",
            profile: {
              brand_name: String(parsed.brand_name).trim(),
              niche: String(parsed.niche).trim(),
              tagline: String(parsed.tagline || metaDescription || parsed.niche).trim(),
              competitors: parsed.competitors.slice(0, 3).map((c) => String(c).trim()),
              prompts: normalizedPrompts,
            },
          };
        }
      }
    } catch {
      // Try next candidate model or fall back below
    }
  }

  return {
    profile: buildFallbackProfile(domain, title, metaDescription),
    mode: "fallback",
  };
}

async function checkPromptsWithTavily(
  domain: string,
  profile: ExtractedBrandProfile
): Promise<{ items: PromptAuditItem[]; mode: "live" | "fallback" }> {
  const apiKey = process.env.TAVILY_API_KEY;
  const brandLower = profile.brand_name.toLowerCase();
  const domainLower = domain.toLowerCase();

  if (!apiKey) {
    // Deterministic demo fallback so users can explore the full UI on $0 before adding keys
    const seed = crypto.createHash("sha256").update(domainLower).digest()[0] ?? 42;
    const items: PromptAuditItem[] = profile.prompts.map((p, idx) => {
      const isBranded = p.prompt.toLowerCase().includes(brandLower);
      const cited = isBranded || (seed + idx * 7) % 3 === 0;
      const competitor = profile.competitors[idx % profile.competitors.length] || "Competitor";

      return {
        id: `prompt-${idx + 1}`,
        prompt: p.prompt,
        intent: p.intent,
        cited,
        competitorStole: cited ? null : competitor,
        snippet: cited
          ? `AI search results referenced ${profile.brand_name} (${domain}) among top solutions for "${p.prompt}".`
          : `AI search recommended ${competitor} instead of ${profile.brand_name}. Add TAVILY_API_KEY for live web citation checks.`,
        topSources: cited
          ? [
              { title: `${profile.brand_name} Official`, url: `https://${domain}` },
              { title: `Best ${profile.niche} Guide`, url: `https://news.ycombinator.com` },
            ]
          : [
              {
                title: `${competitor} vs Alternatives (2026)`,
                url: `https://www.g2.com`,
              },
              {
                title: `r/SaaS discussion on ${profile.niche}`,
                url: `https://www.reddit.com/r/SaaS`,
              },
            ],
      };
    });

    return { items, mode: "fallback" };
  }

  const results = await Promise.allSettled(
    profile.prompts.map(async (p, idx): Promise<PromptAuditItem> => {
      const res = await fetchWithTimeout(
        "https://api.tavily.com/search",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: apiKey,
            query: p.prompt,
            search_depth: "basic",
            include_answer: true,
            max_results: 5,
          }),
        },
        10000
      );

      if (!res.ok) {
        throw new Error(`Tavily HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        answer?: string;
        results?: Array<{
          title?: string;
          url?: string;
          content?: string;
        }>;
      };

      const answerText = data.answer || "";
      const searchResults = data.results || [];
      const combinedText = [
        answerText,
        ...searchResults.map((r) => `${r.title || ""} ${r.url || ""} ${r.content || ""}`),
      ]
        .join(" ")
        .toLowerCase();

      const cited =
        combinedText.includes(domainLower) ||
        (brandLower.length >= 3 && combinedText.includes(brandLower));

      let competitorStole: string | null = null;
      if (!cited) {
        for (const comp of profile.competitors) {
          if (combinedText.includes(comp.toLowerCase())) {
            competitorStole = comp;
            break;
          }
        }
        if (!competitorStole && searchResults[0]?.url) {
          try {
            competitorStole = new URL(searchResults[0].url).hostname.replace(/^www\./, "");
          } catch {
            competitorStole = profile.competitors[0] || "Top Competitor";
          }
        }
      }

      return {
        id: `prompt-${idx + 1}`,
        prompt: p.prompt,
        intent: p.intent,
        cited,
        competitorStole,
        snippet:
          answerText.slice(0, 220) ||
          searchResults[0]?.content?.slice(0, 220) ||
          "No summary returned from search index.",
        topSources: searchResults.slice(0, 3).map((r) => ({
          title: r.title || r.url || "Source",
          url: r.url || `https://${domain}`,
        })),
      };
    })
  );

  let anyLive = false;
  const items: PromptAuditItem[] = results.map((settled, idx) => {
    if (settled.status === "fulfilled") {
      anyLive = true;
      return settled.value;
    }
    const fallbackPrompt = profile.prompts[idx];
    return {
      id: `prompt-${idx + 1}`,
      prompt: fallbackPrompt.prompt,
      intent: fallbackPrompt.intent,
      cited: false,
      competitorStole: profile.competitors[0] || "Unknown",
      snippet: "Search request timed out for this prompt.",
      topSources: [],
    };
  });

  return { items, mode: anyLive ? "live" : "fallback" };
}

function parseMonidResponse(
  payload: unknown,
  source: "reddit" | "youtube"
): { count: number; samples: SocialMentionSample[] } {
  if (!payload || typeof payload !== "object") {
    return { count: 0, samples: [] };
  }

  const obj = payload as Record<string, unknown>;
  const listCandidate =
    (Array.isArray(obj.results) && obj.results) ||
    (Array.isArray(obj.data) && obj.data) ||
    (Array.isArray(obj.items) && obj.items) ||
    (Array.isArray(obj.posts) && obj.posts) ||
    (Array.isArray(obj.videos) && obj.videos) ||
    [];

  const explicitCount =
    typeof obj.total === "number"
      ? obj.total
      : typeof obj.count === "number"
      ? obj.count
      : typeof obj.totalResults === "number"
      ? obj.totalResults
      : listCandidate.length;

  const samples: SocialMentionSample[] = listCandidate.slice(0, 3).map((entry) => {
    const rec = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const title = String(rec.title || rec.name || rec.text || "Community mention").slice(0, 110);
    const url = String(
      rec.url ||
        rec.permalink ||
        rec.link ||
        (source === "reddit" ? "https://reddit.com" : "https://youtube.com")
    );
    const meta =
      source === "reddit"
        ? rec.subreddit
          ? `r/${String(rec.subreddit)}`
          : undefined
        : rec.channelTitle || rec.channel
        ? String(rec.channelTitle || rec.channel)
        : undefined;

    return {
      title,
      url: url.startsWith("http") ? url : `https://reddit.com${url}`,
      source,
      meta,
    };
  });

  return {
    count: Math.max(explicitCount, listCandidate.length),
    samples,
  };
}

async function fetchMonidSocialFootprint(
  brandName: string,
  domain: string
): Promise<SocialFootprint> {
  const apiKey = process.env.MONID_API_KEY;
  if (!apiKey) {
    // Graceful deterministic fallback when MONID_API_KEY is not set
    const hash = crypto.createHash("md5").update(domain).digest();
    const isKnown = Boolean(KNOWN_DEMO_PRESETS[domain]);
    const redditMentions = isKnown ? 24 + (hash[0] % 40) : 2 + (hash[0] % 14);
    const youtubeMentions = isKnown ? 12 + (hash[1] % 25) : 1 + (hash[1] % 8);

    return {
      redditMentions,
      youtubeMentions,
      redditSamples: [
        {
          title: `Anyone using ${brandName} in production? Thoughts vs alternatives`,
          url: `https://www.reddit.com/search/?q=${encodeURIComponent(brandName)}`,
          source: "reddit",
          meta: "r/SaaS",
        },
      ],
      youtubeSamples: [
        {
          title: `${brandName} Full Walkthrough & Honest Review`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(brandName)}`,
          source: "youtube",
          meta: "YouTube Search",
        },
      ],
      mode: "fallback",
      note: "Estimated preview. Add MONID_API_KEY for live Reddit & YouTube mention counts.",
    };
  }

  const query = encodeURIComponent(brandName);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "x-api-key": apiKey,
    Accept: "application/json",
  };

  const [redditRes, youtubeRes] = await Promise.allSettled([
    fetchWithTimeout(
      `https://api.monid.ai/free/reddit/search?q=${query}&limit=10`,
      { headers },
      7000
    ),
    fetchWithTimeout(
      `https://api.monid.ai/free/youtube/search?q=${query}&limit=10`,
      { headers },
      7000
    ),
  ]);

  let anyLive = false;
  let redditParsed = { count: 0, samples: [] as SocialMentionSample[] };
  let youtubeParsed = { count: 0, samples: [] as SocialMentionSample[] };

  if (redditRes.status === "fulfilled" && redditRes.value.ok) {
    try {
      const json = await redditRes.value.json();
      redditParsed = parseMonidResponse(json, "reddit");
      anyLive = true;
    } catch {
      // ignore parse error
    }
  }

  if (youtubeRes.status === "fulfilled" && youtubeRes.value.ok) {
    try {
      const json = await youtubeRes.value.json();
      youtubeParsed = parseMonidResponse(json, "youtube");
      anyLive = true;
    } catch {
      // ignore parse error
    }
  }

  if (!anyLive) {
    // Live fallback using Tavily site-scoped Reddit & YouTube searches when available
    const tavilyKey = process.env.TAVILY_API_KEY;
    if (tavilyKey) {
      const [tReddit, tYoutube] = await Promise.allSettled([
        fetchWithTimeout(
          "https://api.tavily.com/search",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              api_key: tavilyKey,
              query: `"${brandName}" OR "${domain}"`,
              include_domains: ["reddit.com"],
              search_depth: "basic",
              max_results: 10,
            }),
          },
          8000
        ),
        fetchWithTimeout(
          "https://api.tavily.com/search",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              api_key: tavilyKey,
              query: `"${brandName}" OR "${domain}"`,
              include_domains: ["youtube.com"],
              search_depth: "basic",
              max_results: 10,
            }),
          },
          8000
        ),
      ]);

      let rSamples: SocialMentionSample[] = [];
      let ySamples: SocialMentionSample[] = [];
      let rCount = 0;
      let yCount = 0;

      if (tReddit.status === "fulfilled" && tReddit.value.ok) {
        const data = (await tReddit.value.json()) as {
          results?: Array<{ title?: string; url?: string }>;
        };
        const rows = data.results || [];
        rCount = rows.length;
        rSamples = rows.slice(0, 3).map((r) => {
          const subMatch = (r.url || "").match(/reddit\.com\/r\/([^/]+)/i);
          return {
            title: (r.title || "Reddit thread").slice(0, 110),
            url: r.url || "https://reddit.com",
            source: "reddit",
            meta: subMatch?.[1] ? `r/${subMatch[1]}` : "reddit",
          };
        });
      }

      if (tYoutube.status === "fulfilled" && tYoutube.value.ok) {
        const data = (await tYoutube.value.json()) as {
          results?: Array<{ title?: string; url?: string }>;
        };
        const rows = data.results || [];
        yCount = rows.length;
        ySamples = rows.slice(0, 3).map((r) => ({
          title: (r.title || "YouTube video").slice(0, 110),
          url: r.url || "https://youtube.com",
          source: "youtube",
          meta: "YouTube",
        }));
      }

      if (rCount > 0 || yCount > 0) {
        return {
          redditMentions: rCount,
          youtubeMentions: yCount,
          redditSamples: rSamples,
          youtubeSamples: ySamples,
          mode: "live",
          note: "Live Reddit & YouTube signals indexed via Tavily (Monid /free endpoint returned 404).",
        };
      }
    }

    return {
      redditMentions: 0,
      youtubeMentions: 0,
      redditSamples: [],
      youtubeSamples: [],
      mode: "fallback",
      note: "Monid API returned no results or was unreachable. Showing 0 mentions.",
    };
  }

  return {
    redditMentions: redditParsed.count,
    youtubeMentions: youtubeParsed.count,
    redditSamples: redditParsed.samples,
    youtubeSamples: youtubeParsed.samples,
    mode: "live",
  };
}

function computeVisibilityStatus(score: number): VisibilityStatus {
  if (score >= 80) return "Category Leader";
  if (score >= 60) return "Competitive";
  if (score >= 30) return "Emerging";
  return "Invisible";
}

export async function runFullSiteScan(domain: string, url: string): Promise<ScanResult> {
  const jinaHeaders: Record<string, string> = {};
  if (process.env.JINA_API_KEY) {
    jinaHeaders.Authorization = `Bearer ${process.env.JINA_API_KEY}`;
  }

  // Step 1: Parallel live fetches via Jina Reader + technical files + raw HTML
  const [jinaRes, llmsRes, robotsRes, rawHtmlRes] = await Promise.all([
    fetchTextSafe(`https://r.jina.ai/https://${domain}`, jinaHeaders, 9000),
    fetchTextSafe(`https://${domain}/llms.txt`, {}, 5000),
    fetchTextSafe(`https://${domain}/robots.txt`, {}, 5000),
    fetchTextSafe(`https://${domain}/`, {}, 7000),
  ]);

  const jinaMode: "live" | "fallback" =
    jinaRes.ok && jinaRes.text.trim().length > 80 ? "live" : "fallback";

  const htmlAnalysis = analyzeRawHtml(rawHtmlRes.ok ? rawHtmlRes.text : "");
  const siteCopy =
    jinaMode === "live"
      ? jinaRes.text
      : `${htmlAnalysis.title}\n${htmlAnalysis.metaDescription}\n${rawHtmlRes.text.slice(0, 4000)}`;

  // Technical readiness checks
  const hasLlmsTxt =
    llmsRes.ok &&
    llmsRes.text.trim().length > 30 &&
    !/<html|<!doctype html/i.test(llmsRes.text.slice(0, 200));

  const hasRobotsTxt =
    robotsRes.ok &&
    robotsRes.text.trim().length > 10 &&
    !/<html|<!doctype html/i.test(robotsRes.text.slice(0, 200));

  const robotsAiBots = {
    GPTBot: parseRobotsForBot(hasRobotsTxt ? robotsRes.text : "", "GPTBot"),
    PerplexityBot: parseRobotsForBot(hasRobotsTxt ? robotsRes.text : "", "PerplexityBot"),
    ClaudeBot: parseRobotsForBot(hasRobotsTxt ? robotsRes.text : "", "ClaudeBot"),
  };

  const robotsAllowsAiCrawlers =
    robotsAiBots.GPTBot !== "blocked" &&
    robotsAiBots.PerplexityBot !== "blocked" &&
    robotsAiBots.ClaudeBot !== "blocked" &&
    (robotsAiBots.GPTBot === "allowed" ||
      robotsAiBots.PerplexityBot === "allowed" ||
      robotsAiBots.ClaudeBot === "allowed" ||
      hasRobotsTxt);

  const checks = [
    hasLlmsTxt,
    htmlAnalysis.hasSoftwareSchema,
    robotsAllowsAiCrawlers,
    htmlAnalysis.ssrHtmlPassed,
  ];
  const passedCount = checks.filter(Boolean).length;

  const technicalReadiness: TechnicalReadiness = {
    hasLlmsTxt,
    llmsTxtPreview: hasLlmsTxt ? llmsRes.text.trim().slice(0, 280) : null,
    hasSoftwareSchema: htmlAnalysis.hasSoftwareSchema,
    detectedSchemaTypes: htmlAnalysis.detectedSchemaTypes,
    hasRobotsTxt,
    robotsAiBots,
    robotsAllowsAiCrawlers,
    ssrHtmlPassed: htmlAnalysis.ssrHtmlPassed,
    ssrTextLength: htmlAnalysis.ssrTextLength,
    passedCount,
    totalChecks: 4,
  };

  // Step 2: Gemini extraction of brand, niche, competitors, and buyer-intent prompts
  const { profile, mode: geminiMode } = await extractProfileWithGemini(
    domain,
    siteCopy,
    htmlAnalysis.title,
    htmlAnalysis.metaDescription
  );

  // Step 3: Parallel Tavily visibility checks + Monid Reddit/YouTube mention counts
  const [tavilyOutcome, socialFootprint] = await Promise.all([
    checkPromptsWithTavily(domain, profile),
    fetchMonidSocialFootprint(profile.brand_name, domain),
  ]);

  // Step 4: Weighted Visibility Score (0 to 100)
  const citedCount = tavilyOutcome.items.filter((i) => i.cited).length;
  const totalPrompts = Math.max(tavilyOutcome.items.length, 1);
  const promptScore = Math.round((citedCount / totalPrompts) * 50); // 0-50
  const techScore = Math.round((passedCount / 4) * 25); // 0-25
  const totalSocial = socialFootprint.redditMentions + socialFootprint.youtubeMentions;
  const socialScore = Math.min(25, Math.round((Math.log10(totalSocial + 1) / Math.log10(60)) * 25)); // 0-25

  const visibilityScore = Math.max(0, Math.min(100, promptScore + techScore + socialScore));
  const statusBadge = computeVisibilityStatus(visibilityScore);

  return {
    id: crypto.randomUUID(),
    domain,
    url,
    scannedAt: new Date().toISOString(),
    brandName: profile.brand_name,
    niche: profile.niche,
    tagline: profile.tagline,
    competitors: profile.competitors,
    visibilityScore,
    statusBadge,
    scoreBreakdown: {
      promptVisibility: promptScore,
      technicalReadiness: techScore,
      socialFootprint: socialScore,
    },
    technicalReadiness,
    socialFootprint,
    promptAudit: tavilyOutcome.items,
    dataSources: {
      jina: jinaMode,
      gemini: geminiMode,
      tavily: tavilyOutcome.mode,
      monid: socialFootprint.mode,
      supabaseLogged: false,
    },
  };
}
