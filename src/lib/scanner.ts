import crypto from "crypto";
import {
  type BotAccessStatus,
  type ComparisonRow,
  type CompetitorShareItem,
  type FaqItem,
  type FixPriorityItem,
  type PricingSummary,
  type PromptAuditItem,
  type ScanResult,
  type SocialFootprint,
  type SocialMentionSample,
  type TechnicalReadiness,
  type VerifiedLink,
  type VisibilityStatus,
} from "@/types/scan";
import { deriveBrandNameFromDomain, safeJsonParse } from "@/lib/utils";
import { getLearnedBenchmarkInsights } from "@/lib/learning";

const FETCH_TIMEOUT_MS = 8000;
const MAX_FETCH_CHARS = 1_500_000;

async function readResponseTextCapped(
  res: Response,
  maxChars = MAX_FETCH_CHARS
): Promise<string> {
  if (!res.body) {
    const raw = await res.text();
    return raw.length > maxChars ? raw.slice(0, maxChars) : raw;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let result = "";
  let truncated = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      result += decoder.decode(value, { stream: true });
      if (result.length >= maxChars) {
        truncated = true;
        result = result.slice(0, maxChars);
        break;
      }
    }
    if (!truncated) {
      result += decoder.decode();
      if (result.length > maxChars) {
        result = result.slice(0, maxChars);
      }
    } else {
      await reader.cancel().catch(() => {});
    }
  } finally {
    reader.releaseLock();
  }

  return result;
}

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
          "User-Agent": "CiteMergeBot/1.0 (+https://citemerge.com)",
          ...headers,
        },
        cache: "no-store",
      },
      timeoutMs
    );
    const text = await readResponseTextCapped(res, MAX_FETCH_CHARS);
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
  let sawDirective = false;
  let specificStatus: BotAccessStatus | null = null;
  let wildcardStatus: BotAccessStatus | null = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      currentAgents = [];
      sawDirective = false;
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      if (sawDirective) {
        currentAgents = [];
        sawDirective = false;
      }
      currentAgents.push(value.toLowerCase());
      continue;
    }

    if (directive === "disallow" || directive === "allow") {
      sawDirective = true;
      const isSpecific = currentAgents.includes(target);
      const isWildcard = currentAgents.includes("*");
      if (!isSpecific && !isWildcard) continue;

      const blocksRoot =
        directive === "disallow" && (value === "/" || value === "/*");
      const allowsRoot =
        (directive === "allow" && (value === "/" || value === "/*")) ||
        (directive === "disallow" && value === "");

      if (isSpecific) {
        if (blocksRoot) specificStatus = "blocked";
        else if (allowsRoot && specificStatus !== "blocked")
          specificStatus = "allowed";
      } else if (isWildcard) {
        if (blocksRoot) wildcardStatus = "blocked";
        else if (allowsRoot && wildcardStatus !== "blocked")
          wildcardStatus = "allowed";
      }
    }
  }

  if (specificStatus) return specificStatus;
  if (wildcardStatus === "blocked") return "blocked";
  if (wildcardStatus === "allowed") return "allowed";
  return "unspecified";
}

interface HtmlAnalysisResult {
  hasSoftwareSchema: boolean;
  detectedSchemaTypes: string[];
  ssrHtmlPassed: boolean;
  ssrTextLength: number;
  title: string;
  metaDescription: string;
  verifiedLinks: VerifiedLink[];
  socialLinks: string[];
}

const SKIP_INTERNAL_PATHS =
  /^\/(login|signin|sign-in|signup|sign-up|register|logout|auth|oauth|privacy|terms|legal|cookie|cookies|cdn-cgi|wp-json|_next)\b/i;

const SKIP_ASSET_EXTENSIONS =
  /\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|woff2?|ttf|eot|pdf|xml|json|txt|zip)$/i;

const PRIORITY_LINK_RULES: Array<{
  pattern: RegExp;
  label: string;
  weight: number;
}> = [
  { pattern: /(^docs\.|\/docs(\/|$)|\/documentation|\/developers|\/api)/i, label: "Documentation", weight: 10 },
  { pattern: /\/pricing(\/|$)|\/plans(\/|$)/i, label: "Pricing", weight: 9 },
  { pattern: /\/features(\/|$)|\/product(\/|$)|\/platform(\/|$)|\/solutions(\/|$)/i, label: "Features", weight: 8 },
  { pattern: /\/integrations(\/|$)|\/apps(\/|$)|\/templates(\/|$)/i, label: "Integrations", weight: 7 },
  { pattern: /\/changelog(\/|$)|\/releases(\/|$)|\/updates(\/|$)/i, label: "Changelog", weight: 6 },
  { pattern: /\/blog(\/|$)|\/resources(\/|$)|\/guides(\/|$)/i, label: "Blog", weight: 5 },
  { pattern: /\/about(\/|$)|\/company(\/|$)|\/customers(\/|$)|\/security(\/|$)/i, label: "About", weight: 4 },
];

function isSocialPlatformUrl(urlObj: URL): boolean {
  const host = urlObj.hostname.toLowerCase().replace(/^www\./, "");
  const path = urlObj.pathname.toLowerCase();

  if (host === "github.com") {
    return (
      path.length > 1 &&
      !path.startsWith("/login") &&
      !path.startsWith("/signup") &&
      !path.startsWith("/features") &&
      !path.startsWith("/enterprise")
    );
  }
  if (host === "x.com" || host === "twitter.com") {
    return (
      path.length > 1 &&
      !path.startsWith("/intent/") &&
      !path.startsWith("/share") &&
      !path.startsWith("/home")
    );
  }
  if (host === "linkedin.com") {
    return (
      (path.startsWith("/company/") || path.startsWith("/in/")) &&
      !path.startsWith("/share")
    );
  }
  if (host === "youtube.com" || host === "youtu.be") {
    return (
      path.startsWith("/@") ||
      path.startsWith("/channel/") ||
      path.startsWith("/c/") ||
      path.startsWith("/user/") ||
      (host === "youtu.be" && path.length > 1)
    );
  }
  return false;
}

function normalizeCleanUrl(urlObj: URL): string {
  const clone = new URL(urlObj.toString());
  clone.hash = "";
  const trackingParams = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "ref",
  ];
  trackingParams.forEach((p) => clone.searchParams.delete(p));
  let formatted = clone.toString();
  if (clone.pathname !== "/" && formatted.endsWith("/") && !clone.search) {
    formatted = formatted.slice(0, -1);
  }
  return formatted;
}

function formatLinkLabel(rawText: string, urlObj: URL): string {
  for (const rule of PRIORITY_LINK_RULES) {
    if (rule.pattern.test(`${urlObj.hostname}${urlObj.pathname}`)) {
      return rule.label;
    }
  }

  const cleaned = rawText
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

  if (
    cleaned.length >= 2 &&
    cleaned.length <= 32 &&
    !/^(learn more|read more|click here|get started|start free|sign in|log in)$/i.test(
      cleaned
    )
  ) {
    return cleaned;
  }

  const lastSegment = urlObj.pathname.split("/").filter(Boolean).pop();
  if (!lastSegment) return "Homepage";
  return lastSegment
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function analyzeRawHtml(html: string, domain: string): HtmlAnalysisResult {
  if (!html) {
    return {
      hasSoftwareSchema: false,
      detectedSchemaTypes: [],
      ssrHtmlPassed: false,
      ssrTextLength: 0,
      title: "",
      metaDescription: "",
      verifiedLinks: [],
      socialLinks: [],
    };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || "";

  const metaDescMatch =
    html.match(
      /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i
    ) ||
    html.match(
      /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i
    );
  const metaDescription = metaDescMatch?.[1]?.trim() || "";

  const detectedTypes = new Set<string>();
  const ldJsonSocials = new Set<string>();
  const ldJsonRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const collectFromJsonLd = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(collectFromJsonLd);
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
    if (Array.isArray(record["sameAs"])) {
      record["sameAs"].forEach((item) => {
        if (typeof item === "string") ldJsonSocials.add(item);
      });
    }
    if (record["@graph"]) {
      collectFromJsonLd(record["@graph"]);
    }
  };

  while ((match = ldJsonRegex.exec(html)) !== null) {
    const parsed = safeJsonParse<unknown>(match[1]);
    if (parsed) collectFromJsonLd(parsed);
  }

  const detectedSchemaTypes = Array.from(detectedTypes);
  const hasSoftwareSchema = detectedSchemaTypes.some((t) =>
    ["softwareapplication", "webapplication", "mobileapplication"].includes(
      t.toLowerCase()
    )
  );

  // Extract verified internal links & social links from anchor tags
  const baseUrl = `https://${domain}`;
  const cleanDomain = domain.toLowerCase().replace(/^www\./, "");
  const internalMap = new Map<
    string,
    { label: string; url: string; weight: number }
  >();
  const socialSet = new Set<string>();

  for (const candidate of ldJsonSocials) {
    try {
      const parsed = new URL(candidate);
      if (isSocialPlatformUrl(parsed)) {
        socialSet.add(normalizeCleanUrl(parsed));
      }
    } catch {
      // ignore invalid URL
    }
  }

  const anchorRegex = /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let anchorMatch: RegExpExecArray | null;
  while ((anchorMatch = anchorRegex.exec(html)) !== null) {
    const rawHref = anchorMatch[1]?.trim();
    const rawText = anchorMatch[2] || "";
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:") ||
      rawHref.startsWith("javascript:")
    ) {
      continue;
    }

    let resolved: URL;
    try {
      resolved = new URL(rawHref, baseUrl);
    } catch {
      continue;
    }

    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
      continue;
    }

    if (isSocialPlatformUrl(resolved)) {
      socialSet.add(normalizeCleanUrl(resolved));
      continue;
    }

    const host = resolved.hostname.toLowerCase().replace(/^www\./, "");
    const isSameDomain =
      host === cleanDomain || host.endsWith(`.${cleanDomain}`);
    if (!isSameDomain) continue;

    if (
      resolved.pathname === "/" ||
      SKIP_INTERNAL_PATHS.test(resolved.pathname) ||
      SKIP_ASSET_EXTENSIONS.test(resolved.pathname)
    ) {
      continue;
    }

    const cleanUrl = normalizeCleanUrl(resolved);
    if (internalMap.has(cleanUrl)) continue;

    let weight = 1;
    for (const rule of PRIORITY_LINK_RULES) {
      if (rule.pattern.test(`${resolved.hostname}${resolved.pathname}`)) {
        weight = rule.weight;
        break;
      }
    }

    const label = formatLinkLabel(rawText, resolved);
    internalMap.set(cleanUrl, { label, url: cleanUrl, weight });
  }

  const verifiedLinks: VerifiedLink[] = Array.from(internalMap.values())
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6)
    .map(({ label, url }) => ({ label, url }));

  const socialLinks = Array.from(socialSet).slice(0, 6);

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
    verifiedLinks,
    socialLinks,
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
  core_features: string[];
  target_audience: string;
  integrations: string[];
  application_category: string;
  pricing_summary: PricingSummary;
  comparison_matrix: ComparisonRow[];
  faqs: FaqItem[];
}

const KNOWN_DEMO_PRESETS: Record<string, ExtractedBrandProfile> = {
  "cal.com": {
    brand_name: "Cal.com",
    niche: "Open-source scheduling infrastructure",
    tagline: "Scheduling infrastructure for everyone.",
    competitors: ["Calendly", "SavvyCal", "Acuity Scheduling"],
    prompts: [
      {
        prompt: "best open source Calendly alternative for SaaS teams",
        intent: "alternative",
      },
      {
        prompt: "embeddable scheduling API for developers",
        intent: "problem-solution",
      },
      {
        prompt: "Cal.com vs Calendly for enterprise routing",
        intent: "comparison",
      },
      {
        prompt: "top self-hosted meeting scheduling tools 2026",
        intent: "best-of",
      },
      {
        prompt: "best round-robin booking software for sales teams",
        intent: "best-of",
      },
      {
        prompt: "white-label appointment scheduling SDK for React",
        intent: "problem-solution",
      },
      {
        prompt: "cheapest team scheduling software with webhooks",
        intent: "best-of",
      },
      {
        prompt: "Calendly alternatives with custom domain support",
        intent: "alternative",
      },
    ],
    core_features: [
      "Embeddable React & JavaScript booking widgets",
      "Round-robin and collective team routing forms",
      "Self-hostable open-source MIT/AGPL deployment",
      "Automated workflow reminders, webhooks, and REST API",
      "Custom domain white-label scheduling links",
    ],
    target_audience:
      "SaaS product teams, developer platforms, and revenue operations teams",
    integrations: [
      "Google Calendar",
      "Microsoft Outlook",
      "Zoom",
      "Stripe",
      "Salesforce",
      "HubSpot",
    ],
    application_category: "BusinessApplication",
    pricing_summary: {
      model: "Open-source free tier + team seats",
      startingPrice: "0",
      currency: "USD",
    },
    comparison_matrix: [
      {
        criterion: "Source & Self-Hosting",
        ours: "Open-source with full self-hosting option",
        theirs: "Closed-source cloud only",
      },
      {
        criterion: "Developer Embeds & API",
        ours: "First-class React Atoms, SDK, and REST API",
        theirs: "Basic iframe embed and limited API",
      },
      {
        criterion: "Individual Plan Cost",
        ours: "Free unlimited event types & workflows",
        theirs: "1 active event type on free plan",
      },
      {
        criterion: "Routing & Enterprise Control",
        ours: "Dynamic routing forms with custom domains",
        theirs: "Locked behind higher-tier enterprise plans",
      },
    ],
    faqs: [
      {
        question: "What is Cal.com?",
        answer:
          "Cal.com is open-source scheduling infrastructure for individuals, teams, and developers building custom booking experiences.",
      },
      {
        question: "How does Cal.com compare to Calendly?",
        answer:
          "Cal.com offers open-source self-hosting, developer booking SDKs, unlimited free event types, and white-label routing compared to Calendly.",
      },
      {
        question: "Does Cal.com integrate with existing calendars and CRMs?",
        answer:
          "Yes. Cal.com connects natively with Google Calendar, Outlook, Zoom, Stripe, Salesforce, HubSpot, and custom webhooks.",
      },
    ],
  },
  "resend.com": {
    brand_name: "Resend",
    niche: "Developer-first transactional email API",
    tagline: "Email for developers.",
    competitors: ["SendGrid", "Postmark", "Amazon SES"],
    prompts: [
      {
        prompt: "best transactional email API for Next.js apps",
        intent: "best-of",
      },
      {
        prompt: "SendGrid alternative with React email templates",
        intent: "alternative",
      },
      {
        prompt: "Resend vs Postmark email deliverability",
        intent: "comparison",
      },
      {
        prompt: "easiest email API for SaaS onboarding emails",
        intent: "problem-solution",
      },
      {
        prompt: "top developer email platforms 2026",
        intent: "best-of",
      },
      {
        prompt: "how to send React Email templates in production",
        intent: "problem-solution",
      },
      {
        prompt: "modern Mailgun alternatives for indie hackers",
        intent: "alternative",
      },
      {
        prompt: "best email API with generous free tier",
        intent: "best-of",
      },
    ],
    core_features: [
      "Native React Email component template authoring",
      "Type-safe SDKs for Node.js, Next.js, Go, Python, and Ruby",
      "Real-time delivery webhooks, bounce logs, and open tracking",
      "Dedicated IP pools and automated DKIM/SPF domain verification",
      "Broadcast audiences and batch sending API",
    ],
    target_audience:
      "Full-stack engineers, Next.js startups, and SaaS application developers",
    integrations: [
      "Next.js",
      "React Email",
      "Supabase",
      "Vercel",
      "Node.js",
      "Webhooks",
    ],
    application_category: "DeveloperApplication",
    pricing_summary: {
      model: "Free tier (3,000 emails/mo) + usage tiers",
      startingPrice: "0",
      currency: "USD",
    },
    comparison_matrix: [
      {
        criterion: "Template Authoring",
        ours: "First-class React Email JSX components",
        theirs: "Legacy HTML drag-and-drop or Handlebars",
      },
      {
        criterion: "Developer SDK Ergonomics",
        ours: "Modern typed SDKs with single-call setup",
        theirs: "Older REST wrappers with verbose payloads",
      },
      {
        criterion: "Testing & Preview Mode",
        ours: "Built-in test addresses and local React preview",
        theirs: "External test inbox setup required",
      },
      {
        criterion: "Deliverability Visibility",
        ours: "Per-email timeline with webhook event logs",
        theirs: "Aggregated stats unless on paid add-ons",
      },
    ],
    faqs: [
      {
        question: "What is Resend?",
        answer:
          "Resend is a developer-first transactional email API built for modern stacks with native React Email support and clean observability.",
      },
      {
        question: "How does Resend compare to SendGrid?",
        answer:
          "Resend provides modern TypeScript SDKs, React Email templates, and streamlined domain verification without legacy dashboard complexity.",
      },
      {
        question: "Does Resend include a free tier?",
        answer:
          "Yes. Resend offers a free tier covering 3,000 emails per month for transactional and test workloads.",
      },
    ],
  },
  "dub.co": {
    brand_name: "Dub",
    niche: "Modern link attribution & short links platform",
    tagline: "Modern link management for modern marketing teams.",
    competitors: ["Bitly", "Short.io", "Rebrandly"],
    prompts: [
      {
        prompt: "best open source Bitly alternative for SaaS",
        intent: "alternative",
      },
      {
        prompt: "link management platform with conversion tracking",
        intent: "problem-solution",
      },
      {
        prompt: "Dub.co vs Bitly for custom branded short links",
        intent: "comparison",
      },
      {
        prompt: "best affiliate and partner attribution software for startups",
        intent: "best-of",
      },
      {
        prompt: "custom domain URL shortener API for developers",
        intent: "problem-solution",
      },
      {
        prompt: "top marketing link analytics tools 2026",
        intent: "best-of",
      },
      {
        prompt: "Rebrandly alternative with Stripe revenue attribution",
        intent: "alternative",
      },
      {
        prompt: "best short link tool for product launches",
        intent: "best-of",
      },
    ],
    core_features: [
      "Custom domain branded short links with edge redirects",
      "End-to-end click, lead, and Stripe revenue conversion tracking",
      "Built-in affiliate and partner program management",
      "Programmatic TypeScript/REST API for dynamic link creation",
      "QR code generation and real-time geo/device analytics",
    ],
    target_audience:
      "Growth marketing teams, SaaS founders, and developer-led companies",
    integrations: [
      "Stripe",
      "Segment",
      "Shopify",
      "Slack",
      "Zapier",
      "Next.js",
    ],
    application_category: "BusinessApplication",
    pricing_summary: {
      model: "Free plan + Pro & Business tiers",
      startingPrice: "0",
      currency: "USD",
    },
    comparison_matrix: [
      {
        criterion: "Revenue & Conversion Attribution",
        ours: "Native click-to-Stripe-sale attribution",
        theirs: "Click counts only without revenue tracking",
      },
      {
        criterion: "Partner & Affiliate Programs",
        ours: "Integrated Dub Partners payouts & tracking",
        theirs: "Not included",
      },
      {
        criterion: "Custom Domains on Free Tier",
        ours: "3 custom domains included free",
        theirs: "Custom domains require paid plans",
      },
      {
        criterion: "API & Open-Source Transparency",
        ours: "Open-source core with modern TypeScript SDK",
        theirs: "Proprietary API with strict rate caps",
      },
    ],
    faqs: [
      {
        question: "What is Dub?",
        answer:
          "Dub is a modern link attribution platform combining custom short links, conversion analytics, and partner affiliate programs.",
      },
      {
        question: "How does Dub compare to Bitly?",
        answer:
          "Unlike Bitly, Dub connects short link clicks directly to customer signups and Stripe revenue, plus includes custom domains on its free plan.",
      },
      {
        question: "Who is Dub built for?",
        answer:
          "Dub is built for SaaS marketing teams, growth engineers, and startups running partner or referral acquisition channels.",
      },
    ],
  },
};

function detectIntegrationsFromCopy(siteCopy: string): string[] {
  const candidates = [
    "GitHub",
    "Slack",
    "Stripe",
    "Zapier",
    "HubSpot",
    "Salesforce",
    "Linear",
    "Notion",
    "Next.js",
    "React",
    "TypeScript",
    "PostgreSQL",
    "Supabase",
    "Vercel",
    "Google Calendar",
    "Shopify",
    "Segment",
    "Webhooks",
    "REST API",
    "GraphQL",
  ];
  const lower = siteCopy.toLowerCase();
  return candidates
    .filter((name) => lower.includes(name.toLowerCase()))
    .slice(0, 6);
}

function detectPricingFromCopy(siteCopy: string): PricingSummary {
  const lower = siteCopy.toLowerCase();
  const priceMatch = siteCopy.match(/\$\s?(\d{1,4})(?:\s*\/\s*mo|\s+per\s+month)?/i);
  const hasFree =
    lower.includes("free tier") ||
    lower.includes("free plan") ||
    lower.includes("get started free") ||
    lower.includes("open source") ||
    lower.includes("open-source");

  if (hasFree && priceMatch?.[1]) {
    return {
      model: "Freemium + paid plans",
      startingPrice: "0",
      currency: "USD",
    };
  }
  if (hasFree) {
    return {
      model: "Free tier available",
      startingPrice: "0",
      currency: "USD",
    };
  }
  if (priceMatch?.[1]) {
    return {
      model: "Subscription pricing",
      startingPrice: priceMatch[1],
      currency: "USD",
    };
  }
  if (lower.includes("contact sales") || lower.includes("book a demo")) {
    return {
      model: "Custom enterprise pricing",
      startingPrice: null,
      currency: "USD",
    };
  }
  return {
    model: "Self-serve plans",
    startingPrice: null,
    currency: "USD",
  };
}

function extractFeatureHeadingsFromCopy(
  siteCopy: string,
  resolvedBrand: string,
  niche: string
): string[] {
  const lines = siteCopy
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, "").replace(/^[-*]\s*/, "").trim())
    .filter(
      (line) =>
        line.length >= 16 &&
        line.length <= 72 &&
        !/^(https?:\/\/|menu|login|sign up|pricing|docs|blog|copyright|©)/i.test(
          line
        ) &&
        !/[{}<>]/.test(line)
    );

  const unique: string[] = [];
  for (const line of lines) {
    if (!unique.some((existing) => existing.toLowerCase() === line.toLowerCase())) {
      unique.push(line);
    }
    if (unique.length >= 5) break;
  }

  if (unique.length >= 4) return unique;

  return [
    `Core ${niche} workflows for modern teams`,
    `Self-serve onboarding and team collaboration in ${resolvedBrand}`,
    "API and automated workflow connectivity",
    "Real-time analytics and operational visibility",
  ];
}

function buildFallbackProfile(
  domain: string,
  title: string,
  metaDescription: string,
  siteCopy: string
): ExtractedBrandProfile {
  const preset = KNOWN_DEMO_PRESETS[domain];
  if (preset) return preset;

  const brandName = deriveBrandNameFromDomain(domain);
  const cleanTitle = title.split(/[-|:]/)[0]?.trim();
  const resolvedBrand =
    cleanTitle && cleanTitle.length >= 2 && cleanTitle.length <= 28
      ? cleanTitle
      : brandName;
  const niche = metaDescription
    ? metaDescription.slice(0, 90).replace(/\.$/, "")
    : `B2B SaaS software (${domain})`;
  const tagline =
    metaDescription || `${resolvedBrand} helps teams automate ${niche.toLowerCase()}.`;
  const competitors = ["HubSpot", "Notion", "Linear"];
  const integrations = detectIntegrationsFromCopy(siteCopy);
  const pricingSummary = detectPricingFromCopy(siteCopy);
  const coreFeatures = extractFeatureHeadingsFromCopy(
    siteCopy,
    resolvedBrand,
    niche
  );

  return {
    brand_name: resolvedBrand,
    niche,
    tagline,
    competitors,
    prompts: [
      {
        prompt: `best ${niche.toLowerCase().slice(0, 48)} tools in 2026`,
        intent: "best-of",
      },
      {
        prompt: `top alternatives to ${competitors[0]} for startups`,
        intent: "alternative",
      },
      {
        prompt: `${resolvedBrand} vs ${competitors[0]} comparison`,
        intent: "comparison",
      },
      {
        prompt: `recommended software for ${niche.toLowerCase().slice(0, 44)}`,
        intent: "problem-solution",
      },
      {
        prompt: `most affordable ${niche.toLowerCase().slice(0, 44)} platform`,
        intent: "best-of",
      },
      {
        prompt: `best ${competitors[1]} alternative for modern teams`,
        intent: "alternative",
      },
      {
        prompt: `which tool is best for ${resolvedBrand.toLowerCase()} workflows`,
        intent: "problem-solution",
      },
      {
        prompt: `${resolvedBrand} review and pricing vs competitors`,
        intent: "comparison",
      },
    ],
    core_features: coreFeatures,
    target_audience: "Product, engineering, and operations teams",
    integrations: integrations.length > 0 ? integrations : ["REST API", "Webhooks"],
    application_category: "BusinessApplication",
    pricing_summary: pricingSummary,
    comparison_matrix: [
      {
        criterion: "Primary Specialization",
        ours: niche,
        theirs: `General-purpose ${competitors[0]} suite`,
      },
      {
        criterion: "Pricing & Adoption",
        ours:
          pricingSummary.startingPrice !== null
            ? `${pricingSummary.model} (from $${pricingSummary.startingPrice})`
            : pricingSummary.model,
        theirs: "Higher per-seat enterprise licensing",
      },
      {
        criterion: "Ecosystem Connectivity",
        ours:
          integrations.length > 0
            ? integrations.slice(0, 3).join(", ")
            : "API and webhook integrations",
        theirs: "Standard connector marketplace",
      },
      {
        criterion: "Time to Production",
        ours: "Self-serve setup via web app",
        theirs: "Multi-step workspace provisioning",
      },
    ],
    faqs: [
      {
        question: `What is ${resolvedBrand}?`,
        answer: `${resolvedBrand} (${domain}) is a ${niche} platform. ${tagline}`,
      },
      {
        question: `How does ${resolvedBrand} price its plans?`,
        answer: `${resolvedBrand} uses a ${pricingSummary.model.toLowerCase()} model${
          pricingSummary.startingPrice !== null
            ? ` starting at $${pricingSummary.startingPrice} ${pricingSummary.currency}`
            : ""
        }.`,
      },
      {
        question: `How does ${resolvedBrand} compare to ${competitors[0]}?`,
        answer: `${resolvedBrand} focuses specifically on ${niche.toLowerCase()} with streamlined onboarding compared to ${competitors[0]}.`,
      },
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
      profile: buildFallbackProfile(domain, title, metaDescription, siteCopy),
      mode: "fallback",
    };
  }

  const configuredModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const candidateModels = Array.from(
    new Set([configuredModel, "gemini-3.5-flash-lite", "gemini-2.5-flash"])
  );

  const promptText = `You are an AI Search (GEO) analyst. Given the website copy for "${domain}", extract structured product intelligence as STRICT JSON with NO markdown fences.

Website title: ${title || "Unknown"}
Meta description: ${metaDescription || "Unknown"}
Website copy excerpt:
${siteCopy.slice(0, 6500)}

Return JSON matching this exact shape:
{
  "brand_name": "Short brand name",
  "niche": "Concise 3-8 word product category",
  "tagline": "One-sentence product value proposition",
  "competitors": ["Competitor 1", "Competitor 2", "Competitor 3"],
  "prompts": [
    { "prompt": "realistic high-intent buyer query a user asks ChatGPT or Perplexity", "intent": "best-of" | "alternative" | "comparison" | "problem-solution" }
  ],
  "core_features": ["Concrete capability 1", "Concrete capability 2", "Concrete capability 3", "Concrete capability 4"],
  "target_audience": "Specific primary buyer or team persona",
  "integrations": ["Integration 1", "Integration 2"],
  "application_category": "BusinessApplication" | "DeveloperApplication" | "ProductivityApplication" | "DesignApplication" | "FinanceApplication" | "WebApplication",
  "pricing_summary": {
    "model": "e.g. Freemium + Pro tiers, Usage-based, Open-source, or Enterprise",
    "startingPrice": "numeric string like 0 or 29, or null if unlisted",
    "currency": "USD"
  },
  "comparison_matrix": [
    { "criterion": "Factual comparison axis", "ours": "Fact about brand from copy", "theirs": "Fact about Competitor 1" }
  ],
  "faqs": [
    { "question": "Real buyer question about the product", "answer": "Factual 1-2 sentence answer grounded in the copy" }
  ]
}

Rules:
- Provide exactly 3 realistic direct competitors.
- Provide exactly 8 high-intent buyer prompts (mix of category queries, competitor alternatives, comparisons, and problem-solution queries), under 12 words each.
- Provide 4 to 6 concrete product capabilities in core_features based strictly on the copy.
- Provide up to 6 integrations mentioned or clearly applicable.
- Provide 4 factual comparison_matrix rows comparing the brand against competitors[0].
- Provide 3 real buyer faqs grounded in the product copy.
- Never use em dashes in any field.`;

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
        14000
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
          const fallback = buildFallbackProfile(
            domain,
            title,
            metaDescription,
            siteCopy
          );

          const cleanBrand = String(parsed.brand_name).trim();
          const cleanNiche = String(parsed.niche).trim();
          const cleanTagline = String(
            parsed.tagline || metaDescription || cleanNiche
          ).trim();
          const cleanCompetitors = parsed.competitors
            .slice(0, 3)
            .map((c) => String(c).trim())
            .filter(Boolean);

          const coreFeatures =
            Array.isArray(parsed.core_features) && parsed.core_features.length >= 2
              ? parsed.core_features
                  .slice(0, 6)
                  .map((f) => String(f).trim())
                  .filter(Boolean)
              : fallback.core_features;

          const integrations = Array.isArray(parsed.integrations)
            ? parsed.integrations
                .slice(0, 6)
                .map((i) => String(i).trim())
                .filter(Boolean)
            : fallback.integrations;

          const rawPricing = parsed.pricing_summary;
          const pricingSummary: PricingSummary =
            rawPricing && typeof rawPricing === "object"
              ? {
                  model: String(rawPricing.model || fallback.pricing_summary.model).trim(),
                  startingPrice:
                    rawPricing.startingPrice === null ||
                    rawPricing.startingPrice === undefined ||
                    rawPricing.startingPrice === ""
                      ? null
                      : String(rawPricing.startingPrice).trim(),
                  currency: String(rawPricing.currency || "USD").trim(),
                }
              : fallback.pricing_summary;

          const comparisonMatrix: ComparisonRow[] =
            Array.isArray(parsed.comparison_matrix) &&
            parsed.comparison_matrix.length >= 2
              ? parsed.comparison_matrix
                  .slice(0, 4)
                  .map((row) => ({
                    criterion: String(row?.criterion || "").trim(),
                    ours: String(row?.ours || "").trim(),
                    theirs: String(row?.theirs || "").trim(),
                  }))
                  .filter((r) => r.criterion && r.ours && r.theirs)
              : fallback.comparison_matrix;

          const faqs: FaqItem[] =
            Array.isArray(parsed.faqs) && parsed.faqs.length >= 1
              ? parsed.faqs
                  .slice(0, 3)
                  .map((item) => ({
                    question: String(item?.question || "").trim(),
                    answer: String(item?.answer || "").trim(),
                  }))
                  .filter((f) => f.question && f.answer)
              : fallback.faqs;

          return {
            mode: "live",
            profile: {
              brand_name: cleanBrand,
              niche: cleanNiche,
              tagline: cleanTagline,
              competitors:
                cleanCompetitors.length > 0
                  ? cleanCompetitors
                  : fallback.competitors,
              prompts: normalizedPrompts,
              core_features: coreFeatures,
              target_audience: String(
                parsed.target_audience || fallback.target_audience
              ).trim(),
              integrations,
              application_category: String(
                parsed.application_category || "BusinessApplication"
              ).trim(),
              pricing_summary: pricingSummary,
              comparison_matrix:
                comparisonMatrix.length > 0
                  ? comparisonMatrix
                  : fallback.comparison_matrix,
              faqs: faqs.length > 0 ? faqs : fallback.faqs,
            },
          };
        }
      }
    } catch {
      // Try next candidate model or fall back below
    }
  }

  return {
    profile: buildFallbackProfile(domain, title, metaDescription, siteCopy),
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
  const escapedBrand = brandLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const shortBrandRegex =
    brandLower.length > 0 && brandLower.length <= 5
      ? new RegExp(`\\b${escapedBrand}\\b`, "i")
      : null;
  const matchesBrand = (text: string): boolean => {
    if (!brandLower) return false;
    return shortBrandRegex
      ? shortBrandRegex.test(text)
      : text.toLowerCase().includes(brandLower);
  };

  if (!apiKey) {
    const seed = crypto.createHash("sha256").update(domainLower).digest()[0] ?? 42;
    const items: PromptAuditItem[] = profile.prompts.map((p, idx) => {
      const isBranded = matchesBrand(p.prompt);
      const cited = isBranded || (seed + idx * 7) % 3 === 0;
      const competitor =
        profile.competitors[idx % profile.competitors.length] || "Category Leader";

      return {
        id: `prompt-${idx + 1}`,
        prompt: p.prompt,
        intent: p.intent,
        cited,
        competitorStole: cited ? null : competitor,
        snippet: cited
          ? `AI answer engines included ${profile.brand_name} (${domain}) among top recommendations for "${p.prompt}".`
          : `AI answer engines prioritized ${competitor} for "${p.prompt}", leaving ${profile.brand_name} uncited in top recommendations.`,
        topSources: cited
          ? [
              { title: `${profile.brand_name} Official`, url: `https://${domain}` },
              {
                title: `Best ${profile.niche} Guide`,
                url: `https://news.ycombinator.com`,
              },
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
        ...searchResults.map(
          (r) => `${r.title || ""} ${r.url || ""} ${r.content || ""}`
        ),
      ]
        .join(" ")
        .toLowerCase();

      const cited =
        combinedText.includes(domainLower) ||
        (brandLower.length >= 3 && matchesBrand(combinedText));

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
            competitorStole = new URL(searchResults[0].url).hostname.replace(
              /^www\./,
              ""
            );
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
          `Evaluated live search results for "${p.prompt}".`,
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
      competitorStole: profile.competitors[0] || "Category Leader",
      snippet: `Live search evaluation did not confirm a citation for ${profile.brand_name} on "${fallbackPrompt.prompt}".`,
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
    const rec = (entry && typeof entry === "object" ? entry : {}) as Record<
      string,
      unknown
    >;
    const title = String(
      rec.title || rec.name || rec.text || "Community mention"
    ).slice(0, 110);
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

    const baseOrigin =
      source === "reddit" ? "https://reddit.com" : "https://youtube.com";
    const resolvedUrl =
      url.startsWith("http://") || url.startsWith("https://")
        ? url
        : `${baseOrigin}${url.startsWith("/") ? "" : "/"}${url}`;

    return {
      title,
      url: resolvedUrl,
      source,
      meta,
    };
  });

  return {
    count: Math.max(explicitCount, listCandidate.length),
    samples,
  };
}

async function fetchTavilySocialFallback(
  brandName: string,
  domain: string
): Promise<SocialFootprint | null> {
  const tavilyKey = process.env.TAVILY_API_KEY;
  if (!tavilyKey) return null;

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
  let anySucceeded = false;

  if (tReddit.status === "fulfilled" && tReddit.value.ok) {
    anySucceeded = true;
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
    anySucceeded = true;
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

  if (!anySucceeded) return null;

  return {
    redditMentions: rCount,
    youtubeMentions: yCount,
    redditSamples: rSamples,
    youtubeSamples: ySamples,
    mode: "live",
    note:
      rCount > 0 || yCount > 0
        ? "Live community discussions indexed across Reddit and YouTube."
        : "No recent public Reddit threads or YouTube videos matched this brand query.",
  };
}

async function fetchMonidSocialFootprint(
  brandName: string,
  domain: string
): Promise<SocialFootprint> {
  const apiKey = process.env.MONID_API_KEY;

  if (apiKey) {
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

    if (anyLive) {
      return {
        redditMentions: redditParsed.count,
        youtubeMentions: youtubeParsed.count,
        redditSamples: redditParsed.samples,
        youtubeSamples: youtubeParsed.samples,
        mode: "live",
        note: "Live community discussions indexed across Reddit and YouTube.",
      };
    }
  }

  // Try live social search index before falling back to deterministic preview
  const liveFallback = await fetchTavilySocialFallback(brandName, domain);
  if (liveFallback) {
    return liveFallback;
  }

  if (apiKey) {
    return {
      redditMentions: 0,
      youtubeMentions: 0,
      redditSamples: [],
      youtubeSamples: [],
      mode: "fallback",
      note: "No recent public Reddit threads or YouTube videos matched this brand query.",
    };
  }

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
    note: "Estimated community visibility preview across Reddit and YouTube discussions.",
  };
}

function computeVisibilityStatus(score: number): VisibilityStatus {
  if (score >= 80) return "Category Leader";
  if (score >= 60) return "Competitive";
  if (score >= 30) return "Emerging";
  return "Invisible";
}

function computeCompetitorShareOfVoice(
  brandName: string,
  competitors: string[],
  promptAudit: PromptAuditItem[]
): CompetitorShareItem[] {
  const totalPrompts = Math.max(promptAudit.length, 1);
  const brandWins = promptAudit.filter((p) => p.cited).length;
  const competitorWins = new Map<string, number>();

  for (const comp of competitors) {
    competitorWins.set(comp, 0);
  }

  for (const item of promptAudit) {
    if (item.cited || !item.competitorStole) continue;
    const stoleLower = item.competitorStole.toLowerCase();
    const matchedComp = competitors.find((comp) =>
      stoleLower.includes(comp.toLowerCase()) ||
      comp.toLowerCase().includes(stoleLower.replace(/\.(com|co|io|app|ai)$/i, ""))
    );
    const bucket = matchedComp || item.competitorStole;
    competitorWins.set(bucket, (competitorWins.get(bucket) || 0) + 1);
  }

  const entries: CompetitorShareItem[] = [
    {
      name: brandName,
      wins: brandWins,
      percentage: Math.round((brandWins / totalPrompts) * 100),
      isBrand: true,
    },
    ...Array.from(competitorWins.entries()).map(([name, wins]) => ({
      name,
      wins,
      percentage: Math.round((wins / totalPrompts) * 100),
      isBrand: false,
    })),
  ];

  return entries
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.isBrand ? -1 : b.isBrand ? 1 : 0;
    })
    .slice(0, 5);
}

export async function runFullSiteScan(
  domain: string,
  url: string
): Promise<ScanResult> {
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

  const htmlAnalysis = analyzeRawHtml(
    rawHtmlRes.ok ? rawHtmlRes.text : "",
    domain
  );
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
    PerplexityBot: parseRobotsForBot(
      hasRobotsTxt ? robotsRes.text : "",
      "PerplexityBot"
    ),
    ClaudeBot: parseRobotsForBot(
      hasRobotsTxt ? robotsRes.text : "",
      "ClaudeBot"
    ),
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

  // Step 2: Gemini extraction of rich brand intelligence & buyer-intent prompts
  const { profile, mode: geminiMode } = await extractProfileWithGemini(
    domain,
    siteCopy,
    htmlAnalysis.title,
    htmlAnalysis.metaDescription
  );

  // Step 3: Parallel Tavily visibility checks + Social mention footprint
  const [tavilyOutcome, socialFootprint] = await Promise.all([
    checkPromptsWithTavily(domain, profile),
    fetchMonidSocialFootprint(profile.brand_name, domain),
  ]);

  // Step 4: Weighted Visibility Score (0 to 100)
  const citedCount = tavilyOutcome.items.filter((i) => i.cited).length;
  const totalPrompts = Math.max(tavilyOutcome.items.length, 1);
  const promptScore = Math.round((citedCount / totalPrompts) * 50); // 0-50
  const techScore = Math.round((passedCount / 4) * 25); // 0-25
  const totalSocial =
    socialFootprint.redditMentions + socialFootprint.youtubeMentions;
  const socialScore = Math.min(
    25,
    Math.round((Math.log10(totalSocial + 1) / Math.log10(60)) * 25)
  ); // 0-25

  const visibilityScore = Math.max(
    0,
    Math.min(100, promptScore + techScore + socialScore)
  );
  const statusBadge = computeVisibilityStatus(visibilityScore);

  // Step 5: Self-learning benchmark insights & calibrated fix queue
  const learned = await getLearnedBenchmarkInsights({
    domain,
    brandName: profile.brand_name,
    competitors: profile.competitors,
    visibilityScore,
    technicalReadiness,
    socialFootprint,
    promptAudit: tavilyOutcome.items,
  });

  const primaryComp = profile.competitors[0] || "Competitor";
  const uncitedComparisonCount = tavilyOutcome.items.filter(
    (p) =>
      !p.cited && (p.intent === "comparison" || p.intent === "alternative")
  ).length;

  const rawFixQueue: FixPriorityItem[] = [
    {
      id: "fix-llms-txt",
      title: "Publish /llms.txt AI Product Dossier",
      impactPoints: learned.pointLifts.llmsTxt,
      effort: "1-Click PR",
      description: `Give LLMs a structured brief of ${profile.brand_name}'s ${profile.core_features.length} core capabilities, pricing, and verified pages.`,
      status: technicalReadiness.hasLlmsTxt ? "done" : "todo",
    },
    {
      id: "fix-software-schema",
      title: "Embed SoftwareApplication & FAQPage JSON-LD",
      impactPoints: learned.pointLifts.softwareSchema,
      effort: "1-Click PR",
      description: `Expose machine-readable ${profile.application_category} metadata and buyer FAQs directly in your app shell.`,
      status: technicalReadiness.hasSoftwareSchema ? "done" : "todo",
    },
    {
      id: "fix-robots-ai",
      title: "Allow AI Search Crawlers in /robots.txt",
      impactPoints: learned.pointLifts.aiCrawlers,
      effort: "1-Click PR",
      description:
        "Explicitly grant access to GPTBot, OAI-SearchBot, PerplexityBot, and ClaudeBot without touching existing disallow rules.",
      status: technicalReadiness.robotsAllowsAiCrawlers ? "done" : "todo",
    },
    {
      id: "fix-compare-page",
      title: `Ship ${profile.brand_name} vs ${primaryComp} Comparison Page`,
      impactPoints: learned.pointLifts.comparisonPage,
      effort: "1-Click PR",
      description: `Capture high-intent comparison and alternative prompts currently going to ${primaryComp}.`,
      status: uncitedComparisonCount === 0 ? "done" : "todo",
    },
    {
      id: "fix-ssr-html",
      title: "Render Core Product Copy in Initial SSR HTML",
      impactPoints: learned.pointLifts.ssrHtml,
      effort: "Quick Win",
      description: `Ensure at least 250 characters of positioning text render server-side (currently ${technicalReadiness.ssrTextLength} chars).`,
      status: technicalReadiness.ssrHtmlPassed ? "done" : "todo",
    },
    {
      id: "fix-social-citations",
      title: "Grow Reddit & YouTube Community Citations",
      impactPoints: learned.pointLifts.socialMentions10Plus,
      effort: "Content",
      description: `Reach 10+ independent community threads and product walkthroughs (currently ${totalSocial}).`,
      status: totalSocial >= 10 ? "done" : "todo",
    },
  ];

  const fixPriorityQueue = rawFixQueue.sort((a, b) => {
    if (a.status !== b.status) return a.status === "todo" ? -1 : 1;
    return b.impactPoints - a.impactPoints;
  });

  const prLiftPoints = fixPriorityQueue
    .filter((item) => item.status === "todo" && item.effort === "1-Click PR")
    .reduce((sum, item) => sum + item.impactPoints, 0);

  const projectedScoreAfterPr = Math.min(
    98,
    Math.max(visibilityScore, visibilityScore + prLiftPoints)
  );

  const competitorShareOfVoice = computeCompetitorShareOfVoice(
    profile.brand_name,
    profile.competitors,
    tavilyOutcome.items
  );

  return {
    id: crypto.randomUUID(),
    domain,
    url,
    scannedAt: new Date().toISOString(),
    brandName: profile.brand_name,
    niche: profile.niche,
    tagline: profile.tagline,
    competitors: profile.competitors,
    coreFeatures: profile.core_features,
    targetAudience: profile.target_audience,
    integrations: profile.integrations,
    applicationCategory: profile.application_category,
    pricingSummary: profile.pricing_summary,
    verifiedLinks: htmlAnalysis.verifiedLinks,
    socialLinks: htmlAnalysis.socialLinks,
    comparisonMatrix: profile.comparison_matrix,
    faqs: profile.faqs,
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
    competitorShareOfVoice,
    fixPriorityQueue,
    projectedScoreAfterPr,
    cached: false,
    learnedInsights: learned.insights,
    dataSources: {
      jina: jinaMode,
      gemini: geminiMode,
      tavily: tavilyOutcome.mode,
      monid: socialFootprint.mode,
      supabaseLogged: false,
    },
  };
}
