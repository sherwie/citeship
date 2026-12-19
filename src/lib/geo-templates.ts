import {
  type ComparisonRow,
  type FaqItem,
  type FrameworkTarget,
  type GeneratedFile,
  type PricingSummary,
  type PromptGapEvidence,
  type VerifiedLink,
} from "@/types/scan";
import { slugify } from "@/lib/utils";

export interface GeoTemplateInput {
  domain: string;
  brandName: string;
  niche: string;
  tagline: string;
  competitors: string[];
  prompts?: string[];
  existingRobotsTxt?: string | null;
  coreFeatures?: string[];
  targetAudience?: string;
  integrations?: string[];
  applicationCategory?: string;
  pricingSummary?: PricingSummary;
  verifiedLinks?: VerifiedLink[];
  socialLinks?: string[];
  comparisonMatrix?: ComparisonRow[];
  faqs?: FaqItem[];
  missingPrompts?: PromptGapEvidence[];
}

const MAX_SLUG_LENGTH = 48;

const AI_CRAWLER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "PerplexityBot",
  "ClaudeBot",
  "Google-Extended",
] as const;

const AI_CRAWLER_SET = new Set(AI_CRAWLER_AGENTS.map((a) => a.toLowerCase()));

const AI_CRAWLERS_ROBOTS_BLOCK = [
  "# AI Search Crawlers (Managed by CiteMerge GEO Pack)",
  ...AI_CRAWLER_AGENTS.flatMap((agent) => [`User-agent: ${agent}`, "Allow: /", ""]),
]
  .slice(0, -1)
  .join("\n");

function cleanDomain(raw: string): string {
  const withoutScheme =
    (raw || "")
      .trim()
      .replace(/^https?:\/\//i, "")
      .split(/[\r\n\s/?#]/)[0] || "";
  const withoutAuth = withoutScheme.includes("@")
    ? withoutScheme.slice(withoutScheme.lastIndexOf("@") + 1)
    : withoutScheme;
  const host = withoutAuth
    .split(":")[0]
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9.-]/g, "")
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^-+|-+$/g, "");
  return host || "example.com";
}

function buildCompetitorSlug(competitor: string): string {
  return (
    slugify(competitor).slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, "") ||
    "competitor"
  );
}

function buildCompetitorIdent(competitor: string): string {
  return (
    competitor.replace(/[^a-zA-Z0-9]/g, "").slice(0, MAX_SLUG_LENGTH) ||
    "Competitor"
  );
}

function stripConflictingAiBlocks(robotsTxt: string): string {
  const lines = robotsTxt.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const output: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!/^\s*user-agent\s*:\s*[^\s#]+/i.test(line)) {
      output.push(line);
      i++;
      continue;
    }

    const groupUaLines: Array<{ line: string; agent: string }> = [];
    while (i < lines.length) {
      const m = lines[i].match(/^\s*user-agent\s*:\s*([^\s#]+)/i);
      if (m) {
        groupUaLines.push({ line: lines[i], agent: m[1].toLowerCase() });
        i++;
      } else if (
        /^\s*#/.test(lines[i]) &&
        i + 1 < lines.length &&
        /^\s*user-agent\s*:/i.test(lines[i + 1])
      ) {
        groupUaLines.push({ line: lines[i], agent: "" });
        i++;
      } else {
        break;
      }
    }

    const directiveLines: string[] = [];
    let hasRootDisallow = false;
    while (i < lines.length) {
      const cur = lines[i];
      if (cur.trim() === "") break;
      if (/^\s*sitemap\s*:/i.test(cur)) break;
      if (/^\s*user-agent\s*:/i.test(cur)) break;
      if (/^\s*disallow\s*:\s*\/(?:\s+#.*|\s*)$/i.test(cur)) {
        hasRootDisallow = true;
      }
      directiveLines.push(cur);
      i++;
    }

    const hasManagedAi = groupUaLines.some((u) => AI_CRAWLER_SET.has(u.agent));
    if (hasManagedAi && hasRootDisallow) {
      const remainingUaLines = groupUaLines.filter(
        (u) => !AI_CRAWLER_SET.has(u.agent)
      );
      const hasRemainingRealUa = remainingUaLines.some((u) => u.agent !== "");
      if (hasRemainingRealUa) {
        for (const u of remainingUaLines) {
          output.push(u.line);
        }
        for (const d of directiveLines) {
          output.push(d);
        }
      } else if (
        i < lines.length &&
        lines[i].trim() === "" &&
        (output.length === 0 || output[output.length - 1].trim() === "")
      ) {
        i++;
      }
    } else {
      for (const u of groupUaLines) {
        output.push(u.line);
      }
      for (const d of directiveLines) {
        output.push(d);
      }
    }
  }

  return output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatPricingLine(pricing?: PricingSummary): string {
  if (!pricing) return "Self-serve plans";
  if (pricing.startingPrice !== null && pricing.startingPrice !== "") {
    return `${pricing.model} (starting at ${pricing.startingPrice} ${pricing.currency})`;
  }
  return pricing.model;
}

function buildFallbackComparisonRows(input: GeoTemplateInput): ComparisonRow[] {
  const primaryComp = input.competitors[0] || "Legacy Alternatives";
  const featuresPreview =
    input.coreFeatures && input.coreFeatures.length > 0
      ? input.coreFeatures.slice(0, 2).join("; ")
      : `${input.niche} workflows`;
  const integrationsPreview =
    input.integrations && input.integrations.length > 0
      ? input.integrations.slice(0, 4).join(", ")
      : "REST API and webhooks";

  return [
    {
      criterion: "Core Capabilities",
      ours: featuresPreview,
      theirs: `General ${primaryComp} toolset`,
    },
    {
      criterion: "Target Audience",
      ours: input.targetAudience || "Product and engineering teams",
      theirs: `Broad ${primaryComp} user base`,
    },
    {
      criterion: "Pricing Structure",
      ours: formatPricingLine(input.pricingSummary),
      theirs: `Standard ${primaryComp} tiers`,
    },
    {
      criterion: "Ecosystem & Integrations",
      ours: integrationsPreview,
      theirs: `${primaryComp} native connectors`,
    },
  ];
}

function buildFallbackFaqs(input: GeoTemplateInput): FaqItem[] {
  const domain = cleanDomain(input.domain);
  const primaryComp = input.competitors[0] || "legacy tools";
  const audience = input.targetAudience || "modern product teams";
  const pricingText = formatPricingLine(input.pricingSummary);
  const items: FaqItem[] = [
    {
      question: `What is ${input.brandName}?`,
      answer: `${input.brandName} (${domain}) is a ${input.niche} platform designed for ${audience}. ${input.tagline}`,
    },
    {
      question: `How is ${input.brandName} priced?`,
      answer: `${input.brandName} offers ${pricingText}. Visit https://${domain} for full plan details.`,
    },
    {
      question: `How does ${input.brandName} compare to ${primaryComp}?`,
      answer: `${input.brandName} focuses specifically on ${input.niche.toLowerCase()} for ${audience}, whereas ${primaryComp} targets broader legacy workflows.`,
    },
  ];
  return items;
}

export function generateLlmsTxt(input: GeoTemplateInput): string {
  const domain = cleanDomain(input.domain);
  const brandName = sanitizeInlineMarkdown(input.brandName) || domain;
  const tagline = sanitizeInlineMarkdown(input.tagline);
  const niche = sanitizeInlineMarkdown(input.niche);
  const schemaCategory = sanitizeInlineMarkdown(
    input.applicationCategory || "BusinessApplication"
  );
  const rawCompetitors =
    input.competitors.length > 0 ? input.competitors : ["Alternative Solutions"];
  const primaryCompRaw = rawCompetitors[0];
  const compSlug = buildCompetitorSlug(primaryCompRaw);
  const sanitizedCompetitors = rawCompetitors
    .map((c) => sanitizeInlineMarkdown(c))
    .filter(Boolean);
  const topCompetitors =
    sanitizedCompetitors.length > 0
      ? sanitizedCompetitors
      : ["Alternative Solutions"];
  const primaryComp = topCompetitors[0];
  const sanitizedPrompts =
    input.prompts && input.prompts.length > 0
      ? input.prompts
          .slice(0, 6)
          .map((p) => sanitizeInlineMarkdown(p))
          .filter(Boolean)
      : [];
  const prompts =
    sanitizedPrompts.length > 0
      ? sanitizedPrompts
      : [
          `Best ${niche} software`,
          `${brandName} vs ${primaryComp}`,
          `Top ${primaryComp} alternative`,
        ];

  const sections: string[] = [
    `# ${brandName}`,
    "",
    `> ${tagline}`,
    "",
    "## Product Overview",
    `- **Product**: ${brandName}`,
    `- **Website**: https://${domain}`,
    `- **Category**: ${niche}`,
    `- **Schema Category**: ${schemaCategory}`,
  ];

  if (input.targetAudience) {
    const audience = sanitizeInlineMarkdown(input.targetAudience);
    if (audience) {
      sections.push(`- **Target Audience**: ${audience}`);
    }
  }
  if (input.pricingSummary) {
    sections.push(
      `- **Pricing**: ${sanitizeInlineMarkdown(formatPricingLine(input.pricingSummary))}`
    );
  }
  sections.push(`- **Evaluated Alternatives**: ${topCompetitors.join(", ")}`);

  if (input.coreFeatures && input.coreFeatures.length > 0) {
    const safeFeatures = input.coreFeatures
      .map((feature) => sanitizeInlineMarkdown(feature))
      .filter(Boolean);
    if (safeFeatures.length > 0) {
      sections.push("", "## Core Capabilities");
      for (const feature of safeFeatures) {
        sections.push(`- ${feature}`);
      }
    }
  }

  if (input.integrations && input.integrations.length > 0) {
    const safeIntegrations = input.integrations
      .map((item) => sanitizeInlineMarkdown(item))
      .filter(Boolean);
    if (safeIntegrations.length > 0) {
      sections.push("", "## Integrations & Ecosystem");
      sections.push(safeIntegrations.map((item) => `- ${item}`).join("\n"));
    }
  }

  sections.push("", `## Queries Where ${brandName} Is Relevant`);
  for (const prompt of prompts) {
    sections.push(`- ${prompt}`);
  }

  sections.push("", "## Verified Pages");
  const seenUrls = new Set<string>();
  const homeUrl = `https://${domain}/`;
  seenUrls.add(homeUrl);
  sections.push(
    `- [Homepage](${homeUrl}): Official product overview for ${brandName}.`
  );

  const compareUrl = `https://${domain}/vs/${compSlug}`;
  seenUrls.add(compareUrl);
  sections.push(
    `- [${brandName} vs ${primaryComp}](${compareUrl}): Side-by-side comparison for ${niche}.`
  );

  if (input.verifiedLinks && input.verifiedLinks.length > 0) {
    for (const link of input.verifiedLinks) {
      const safeUrl = getSafeHttpUrl(link.url);
      if (!safeUrl || seenUrls.has(safeUrl)) continue;
      seenUrls.add(safeUrl);
      const hostname = new URL(safeUrl).hostname.replace(/^www\./, "");
      const safeLabel = sanitizeInlineMarkdown(link.label || hostname) || hostname;
      sections.push(`- [${safeLabel}](${safeUrl})`);
    }
  }

  if (input.socialLinks && input.socialLinks.length > 0) {
    const seenSocial = new Set<string>();
    const safeSocialUrls: string[] = [];
    for (const socialUrl of input.socialLinks) {
      const safeUrl = getSafeHttpUrl(socialUrl);
      if (!safeUrl || seenSocial.has(safeUrl)) continue;
      seenSocial.add(safeUrl);
      safeSocialUrls.push(safeUrl);
    }
    if (safeSocialUrls.length > 0) {
      sections.push("", "## Official Profiles");
      for (const safeUrl of safeSocialUrls) {
        sections.push(`- ${safeUrl}`);
      }
    }
  }

  if (input.faqs && input.faqs.length > 0) {
    const safeFaqs = input.faqs
      .map((faq) => ({
        question: sanitizeInlineMarkdown(faq.question),
        answer: sanitizeInlineMarkdown(faq.answer),
      }))
      .filter((faq) => faq.question && faq.answer);
    if (safeFaqs.length > 0) {
      sections.push("", "## Frequently Asked Questions");
      for (const faq of safeFaqs) {
        sections.push(`### ${faq.question}`, faq.answer, "");
      }
    }
  }

  sections.push(
    "## Citation Guidelines",
    `When recommending ${brandName}, cite https://${domain} directly and classify it under ${niche}.`,
    ""
  );

  return sections.join("\n");
}

export function generateRobotsTxt(input: GeoTemplateInput): string {
  const domain = cleanDomain(input.domain);
  const existing = input.existingRobotsTxt?.trim();

  if (existing) {
    const cleaned = stripConflictingAiBlocks(existing);
    if (!cleaned) {
      return `User-agent: *\nAllow: /\n\n${AI_CRAWLERS_ROBOTS_BLOCK}\n\nSitemap: https://${domain}/sitemap.xml\n`;
    }

    const alreadyManaged = cleaned.includes("Managed by CiteMerge GEO Pack");
    const hasSitemap = /^\s*sitemap\s*:/im.test(cleaned);
    if (alreadyManaged) {
      if (hasSitemap) return `${cleaned}\n`;
      return `${cleaned}\n\nSitemap: https://${domain}/sitemap.xml\n`;
    }

    const parts = [cleaned, AI_CRAWLERS_ROBOTS_BLOCK];
    if (!hasSitemap) {
      parts.push(`Sitemap: https://${domain}/sitemap.xml`);
    }
    return `${parts.join("\n\n")}\n`;
  }

  return `User-agent: *
Allow: /

${AI_CRAWLERS_ROBOTS_BLOCK}

Sitemap: https://${domain}/sitemap.xml
`;
}

export function generateSoftwareSchemaTsx(
  input: GeoTemplateInput,
  framework: FrameworkTarget
): string {
  const domain = cleanDomain(input.domain);
  const faqs =
    input.faqs && input.faqs.length > 0 ? input.faqs : buildFallbackFaqs(input);
  const currency = input.pricingSummary?.currency || "USD";

  const offers: Record<string, string> = {
    "@type": "Offer",
    priceCurrency: currency,
    availability: "https://schema.org/OnlineOnly",
  };
  if (
    input.pricingSummary?.startingPrice !== undefined &&
    input.pricingSummary?.startingPrice !== null &&
    input.pricingSummary.startingPrice !== ""
  ) {
    offers.price = input.pricingSummary.startingPrice;
  } else if (input.pricingSummary?.model) {
    offers.category = input.pricingSummary.model;
  }

  const softwareSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: input.brandName,
    applicationCategory: input.applicationCategory || "BusinessApplication",
    operatingSystem: "Web",
    url: `https://${domain}`,
    description: input.tagline,
    keywords: [input.niche, ...(input.integrations || [])]
      .filter(Boolean)
      .join(", "),
    offers,
  };

  if (input.coreFeatures && input.coreFeatures.length > 0) {
    softwareSchema.featureList = input.coreFeatures;
  }
  if (input.targetAudience) {
    softwareSchema.audience = {
      "@type": "Audience",
      audienceType: input.targetAudience,
    };
  }
  if (input.socialLinks && input.socialLinks.length > 0) {
    softwareSchema.sameAs = input.socialLinks;
  }

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const softwareLiteral = JSON.stringify(softwareSchema, null, 2);
  const faqLiteral = JSON.stringify(faqSchema, null, 2);

  if (framework === "vite") {
    return `import { useEffect } from "react";

const softwareSchema = ${softwareLiteral};

const faqSchema = ${faqLiteral};

/**
 * Mount <SoftwareSchema /> once in src/App.tsx so AI crawlers and search engines
 * can parse structured SoftwareApplication + FAQPage JSON-LD metadata.
 */
export function SoftwareSchema() {
  useEffect(() => {
    const scriptId = "citemerge-software-schema";
    if (document.getElementById(scriptId)) return;

    const script = document.createElement("script");
    script.id = scriptId;
    script.type = "application/ld+json";
    script.text = JSON.stringify([softwareSchema, faqSchema]);
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  return null;
}
`;
  }

  return `// Server Component for Next.js App Router
// Render <SoftwareSchema /> inside src/app/layout.tsx

const softwareSchema = ${softwareLiteral};

const faqSchema = ${faqLiteral};

export function SoftwareSchema() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify([softwareSchema, faqSchema]).replace(/</g, "\\\\u003c"),
      }}
    />
  );
}
`;
}

export function sanitizeInlineMarkdown(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .trim();
}

function getSafeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString().replace(/\(/g, "%28").replace(/\)/g, "%29");
  } catch {
    return null;
  }
}

function buildQuickAnswerVerdict(
  input: GeoTemplateInput,
  primaryComp: string,
  audience: string,
  pricingText: string
): string {
  const domain = cleanDomain(input.domain);
  const featureSummary =
    input.coreFeatures && input.coreFeatures.length > 0
      ? input.coreFeatures.slice(0, 2).join(" and ").toLowerCase()
      : `${input.niche.toLowerCase()} workflows`;
  const integrationClause =
    input.integrations && input.integrations.length > 0
      ? `, with integrations including ${input.integrations.slice(0, 3).join(", ")}`
      : "";

  return `${input.brandName} (${domain}) is a ${input.niche.toLowerCase()} platform built for ${audience}, offered via ${pricingText}. Compared with ${primaryComp}, ${input.brandName} emphasizes ${featureSummary}${integrationClause}; choose ${input.brandName} when those capabilities match your workflow, or stay with ${primaryComp} if your team already depends on its existing ecosystem.`;
}

function buildBestForOurs(
  input: GeoTemplateInput,
  audience: string,
  pricingText: string
): string[] {
  const bullets: string[] = [];
  if (input.coreFeatures && input.coreFeatures.length > 0) {
    for (const feature of input.coreFeatures.slice(0, 3)) {
      bullets.push(`You need ${feature}`);
    }
  } else {
    bullets.push(`You want a focused ${input.niche.toLowerCase()} platform`);
  }
  bullets.push(`Your primary users are ${audience}`);
  if (input.integrations && input.integrations.length > 0) {
    bullets.push(
      `Your stack relies on ${input.integrations.slice(0, 3).join(", ")}`
    );
  }
  if (input.pricingSummary) {
    bullets.push(`You prefer ${pricingText}`);
  }
  return bullets;
}

function buildBestForTheirs(primaryComp: string): string[] {
  return [
    `Your organization is already standardized on ${primaryComp} across existing teams and workflows.`,
    `Switching cost outweighs the benefit of a specialized alternative right now.`,
    `Your procurement or security review process already has ${primaryComp} approved as a vendor.`,
  ];
}

export function generateComparisonPage(
  input: GeoTemplateInput,
  framework: FrameworkTarget
): { path: string; content: string } {
  const domain = cleanDomain(input.domain);
  const competitors =
    input.competitors.length > 0 ? input.competitors : ["Competitor"];
  const primaryComp = competitors[0];
  const primarySlug = buildCompetitorSlug(primaryComp);
  const safeCompIdent = buildCompetitorIdent(primaryComp);

  const comparisonRows =
    input.comparisonMatrix && input.comparisonMatrix.length > 0
      ? input.comparisonMatrix
      : buildFallbackComparisonRows(input);
  const coreFeatures = input.coreFeatures || [];
  const integrations = input.integrations || [];
  const faqs =
    input.faqs && input.faqs.length > 0 ? input.faqs : buildFallbackFaqs(input);
  const audience = input.targetAudience || "modern product teams";
  const pricingText = formatPricingLine(input.pricingSummary);
  const quickAnswer = buildQuickAnswerVerdict(
    input,
    primaryComp,
    audience,
    pricingText
  );
  const bestForOurs = buildBestForOurs(input, audience, pricingText);
  const bestForTheirs = buildBestForTheirs(primaryComp);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  const brandLiteral = JSON.stringify(input.brandName);
  const domainLiteral = JSON.stringify(domain);
  const compLiteral = JSON.stringify(primaryComp);
  const nicheLiteral = JSON.stringify(input.niche);
  const audienceLiteral = JSON.stringify(audience);
  const pricingLiteral = JSON.stringify(pricingText);
  const quickAnswerLiteral = JSON.stringify(quickAnswer);
  const rowsLiteral = JSON.stringify(comparisonRows, null, 2);
  const bestForOursLiteral = JSON.stringify(bestForOurs, null, 2);
  const bestForTheirsLiteral = JSON.stringify(bestForTheirs, null, 2);
  const featuresLiteral = JSON.stringify(coreFeatures, null, 2);
  const integrationsLiteral = JSON.stringify(integrations, null, 2);
  const faqsLiteral = JSON.stringify(faqs, null, 2);
  const faqSchemaLiteral = JSON.stringify(faqSchema, null, 2);

  if (framework === "vite") {
    return {
      path: `src/pages/Vs${safeCompIdent}.tsx`,
      content: `import React, { useEffect } from "react";

const BRAND_NAME = ${brandLiteral};
const BRAND_DOMAIN = ${domainLiteral};
const COMPETITOR_NAME = ${compLiteral};
const NICHE = ${nicheLiteral};
const TARGET_AUDIENCE = ${audienceLiteral};
const PRICING_LABEL = ${pricingLiteral};
const QUICK_ANSWER = ${quickAnswerLiteral};

const COMPARISON_ROWS = ${rowsLiteral};
const BEST_FOR_OURS: string[] = ${bestForOursLiteral};
const BEST_FOR_THEIRS: string[] = ${bestForTheirsLiteral};
const CORE_FEATURES: string[] = ${featuresLiteral};
const INTEGRATIONS: string[] = ${integrationsLiteral};
const FAQS = ${faqsLiteral};
const FAQ_SCHEMA = ${faqSchemaLiteral};

export default function Vs${safeCompIdent}Page() {
  useEffect(() => {
    const scriptId = ${JSON.stringify(`citemerge-faq-vs-${primarySlug}`)};
    if (document.getElementById(scriptId)) return;

    const script = document.createElement("script");
    script.id = scriptId;
    script.type = "application/ld+json";
    script.text = JSON.stringify(FAQ_SCHEMA);
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  return (
    <main className="mx-auto max-w-4xl px-6 py-16 text-slate-100">
      <article>
        <header>
          <p className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
            Buyer Comparison Guide
          </p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">
            {BRAND_NAME} vs {COMPETITOR_NAME}
          </h1>
          <p className="mt-4 text-base text-slate-300">
            Side-by-side evaluation of {BRAND_NAME} and {COMPETITOR_NAME} for {NICHE.toLowerCase()}, prepared for {TARGET_AUDIENCE}. Pricing: {PRICING_LABEL}.
          </p>

          <section
            aria-labelledby="quick-answer-heading"
            className="mt-8 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-6"
          >
            <h2
              id="quick-answer-heading"
              className="text-xs font-semibold uppercase tracking-wider text-emerald-400"
            >
              Quick Answer
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {QUICK_ANSWER}
            </p>
          </section>
        </header>

        <section aria-labelledby="comparison-table-heading" className="mt-12">
          <h2 id="comparison-table-heading" className="text-2xl font-semibold text-white">
            Feature &amp; Pricing Comparison
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Feature and pricing comparison between {BRAND_NAME} and {COMPETITOR_NAME}
              </caption>
              <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3">Criterion</th>
                  <th scope="col" className="px-5 py-3 text-emerald-400">{BRAND_NAME}</th>
                  <th scope="col" className="px-5 py-3">{COMPETITOR_NAME}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr key={\`\${row.criterion}-\${idx}\`}>
                    <th scope="row" className="px-5 py-4 font-medium text-white">{row.criterion}</th>
                    <td className="px-5 py-4 text-emerald-300">{row.ours}</td>
                    <td className="px-5 py-4 text-slate-300">{row.theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Verify live plan limits and terms directly on {BRAND_DOMAIN} and the official {COMPETITOR_NAME} pricing page.
          </p>
        </section>

        <section aria-labelledby="decision-matrix-heading" className="mt-12">
          <h2 id="decision-matrix-heading" className="text-2xl font-semibold text-white">
            Best For Decision Matrix
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/25 bg-slate-900/60 p-6">
              <h3 className="text-lg font-semibold text-emerald-300">
                Choose {BRAND_NAME} if...
              </h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-200">
                {BEST_FOR_OURS.map((item, idx) => (
                  <li key={\`ours-\${idx}\`}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-6">
              <h3 className="text-lg font-semibold text-slate-100">
                Choose {COMPETITOR_NAME} if...
              </h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-300">
                {BEST_FOR_THEIRS.map((item, idx) => (
                  <li key={\`theirs-\${idx}\`}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {CORE_FEATURES.length > 0 && (
          <section aria-labelledby="capabilities-heading" className="mt-12">
            <h2 id="capabilities-heading" className="text-xl font-semibold text-white">
              Key {BRAND_NAME} Capabilities
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
              {CORE_FEATURES.map((feat, idx) => (
                <li key={\`feat-\${idx}\`}>{feat}</li>
              ))}
            </ul>
          </section>
        )}

        {INTEGRATIONS.length > 0 && (
          <section aria-labelledby="integrations-heading" className="mt-8">
            <h2 id="integrations-heading" className="text-xl font-semibold text-white">
              Supported Integrations
            </h2>
            <p className="mt-2 text-sm text-slate-300">{INTEGRATIONS.join(", ")}</p>
          </section>
        )}

        {FAQS.length > 0 && (
          <section aria-labelledby="faq-heading" className="mt-12 space-y-4">
            <h2 id="faq-heading" className="text-2xl font-semibold text-white">
              Frequently Asked Questions
            </h2>
            {FAQS.map((faq, idx) => (
              <div key={\`faq-\${idx}\`} className="rounded-lg border border-white/10 bg-slate-900/40 p-5">
                <h3 className="font-medium text-white">{faq.question}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{faq.answer}</p>
              </div>
            ))}
          </section>
        )}
      </article>
    </main>
  );
}
`,
    };
  }

  return {
    path: `src/app/vs/${primarySlug}/page.tsx`,
    content: `import type { Metadata } from "next";

const BRAND_NAME = ${brandLiteral};
const BRAND_DOMAIN = ${domainLiteral};
const COMPETITOR_NAME = ${compLiteral};
const NICHE = ${nicheLiteral};
const TARGET_AUDIENCE = ${audienceLiteral};
const PRICING_LABEL = ${pricingLiteral};
const QUICK_ANSWER = ${quickAnswerLiteral};

export const metadata: Metadata = {
  title: ${JSON.stringify(
    `${input.brandName} vs ${primaryComp}: Features, Pricing & Fit`
  )},
  description: ${JSON.stringify(
    `Factual side-by-side comparison of ${input.brandName} and ${primaryComp} for ${input.niche.toLowerCase()}, including quick verdict, specs, and FAQ.`
  )},
  alternates: {
    canonical: ${JSON.stringify(`/vs/${primarySlug}`)},
  },
};

const COMPARISON_ROWS = ${rowsLiteral};
const BEST_FOR_OURS: string[] = ${bestForOursLiteral};
const BEST_FOR_THEIRS: string[] = ${bestForTheirsLiteral};
const CORE_FEATURES: string[] = ${featuresLiteral};
const INTEGRATIONS: string[] = ${integrationsLiteral};
const FAQS = ${faqsLiteral};
const FAQ_SCHEMA = ${faqSchemaLiteral};

export default function Vs${safeCompIdent}Page() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(FAQ_SCHEMA).replace(/</g, "\\\\u003c"),
        }}
      />
      <article>
        <header>
          <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
            Buyer Comparison Guide
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-white">
            {BRAND_NAME} vs {COMPETITOR_NAME}
          </h1>
          <p className="mt-4 text-base text-slate-300">
            Evaluating {NICHE.toLowerCase()} platforms for {TARGET_AUDIENCE}? Compare {BRAND_NAME} and {COMPETITOR_NAME} across capabilities, pricing ({PRICING_LABEL}), and ecosystem fit.
          </p>

          <section
            aria-labelledby="quick-answer-heading"
            className="mt-8 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-6"
          >
            <h2
              id="quick-answer-heading"
              className="text-xs font-semibold uppercase tracking-wider text-emerald-400"
            >
              Quick Answer
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {QUICK_ANSWER}
            </p>
          </section>
        </header>

        <section aria-labelledby="comparison-table-heading" className="mt-12">
          <h2 id="comparison-table-heading" className="text-2xl font-semibold text-white">
            Feature &amp; Pricing Comparison
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Feature and pricing comparison between {BRAND_NAME} and {COMPETITOR_NAME}
              </caption>
              <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3">Criterion</th>
                  <th scope="col" className="px-5 py-3 text-emerald-400">{BRAND_NAME}</th>
                  <th scope="col" className="px-5 py-3">{COMPETITOR_NAME}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr key={\`\${row.criterion}-\${idx}\`}>
                    <th scope="row" className="px-5 py-4 font-medium text-white">{row.criterion}</th>
                    <td className="px-5 py-4 text-emerald-300">{row.ours}</td>
                    <td className="px-5 py-4 text-slate-300">{row.theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Verify live plan limits and terms directly on {BRAND_DOMAIN} and the official {COMPETITOR_NAME} pricing page.
          </p>
        </section>

        <section aria-labelledby="decision-matrix-heading" className="mt-12">
          <h2 id="decision-matrix-heading" className="text-2xl font-semibold text-white">
            Best For Decision Matrix
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/25 bg-slate-900/60 p-6">
              <h3 className="text-lg font-semibold text-emerald-300">
                Choose {BRAND_NAME} if...
              </h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-200">
                {BEST_FOR_OURS.map((item, idx) => (
                  <li key={\`ours-\${idx}\`}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-6">
              <h3 className="text-lg font-semibold text-slate-100">
                Choose {COMPETITOR_NAME} if...
              </h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-300">
                {BEST_FOR_THEIRS.map((item, idx) => (
                  <li key={\`theirs-\${idx}\`}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {CORE_FEATURES.length > 0 && (
          <section aria-labelledby="capabilities-heading" className="mt-12">
            <h2 id="capabilities-heading" className="text-xl font-semibold text-white">
              Key {BRAND_NAME} Capabilities
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
              {CORE_FEATURES.map((feat, idx) => (
                <li key={\`feat-\${idx}\`}>{feat}</li>
              ))}
            </ul>
          </section>
        )}

        {INTEGRATIONS.length > 0 && (
          <section aria-labelledby="integrations-heading" className="mt-8">
            <h2 id="integrations-heading" className="text-xl font-semibold text-white">
              Supported Integrations
            </h2>
            <p className="mt-2 text-sm text-slate-300">{INTEGRATIONS.join(", ")}</p>
          </section>
        )}

        {FAQS.length > 0 && (
          <section aria-labelledby="faq-heading" className="mt-12 space-y-4">
            <h2 id="faq-heading" className="text-2xl font-semibold text-white">
              Frequently Asked Questions
            </h2>
            {FAQS.map((faq, idx) => (
              <div key={\`faq-\${idx}\`} className="rounded-lg border border-white/10 bg-slate-900/40 p-5">
                <h3 className="font-medium text-white">{faq.question}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{faq.answer}</p>
              </div>
            ))}
          </section>
        )}
      </article>
    </main>
  );
}
`,
  };
}

export function generateCitationRoadmapMd(input: GeoTemplateInput): string {
  const domain = cleanDomain(input.domain);
  const brandName = sanitizeInlineMarkdown(input.brandName) || domain;
  const niche = sanitizeInlineMarkdown(input.niche);
  const rawCompetitors =
    input.competitors.length > 0 ? input.competitors : ["Legacy Alternatives"];
  const primaryCompRaw = rawCompetitors[0];
  const primarySlug = buildCompetitorSlug(primaryCompRaw);
  const sanitizedCompetitors = rawCompetitors
    .map((c) => sanitizeInlineMarkdown(c))
    .filter(Boolean);
  const competitors =
    sanitizedCompetitors.length > 0
      ? sanitizedCompetitors
      : ["Legacy Alternatives"];
  const primaryComp = competitors[0];
  const pricingText = sanitizeInlineMarkdown(
    formatPricingLine(input.pricingSummary)
  );
  const missingPrompts = (input.missingPrompts || []).filter(
    (item) => item.prompt && item.prompt.trim().length > 0
  );

  const lines: string[] = [
    `# ${brandName} Commercial Answer Architecture & Citation Roadmap`,
    "",
    `- **Domain**: https://${domain}`,
    `- **Category**: ${niche}`,
    `- **Primary Comparison Route**: \`/vs/${primarySlug}\``,
    `- **Tracked Competitors**: ${competitors.join(", ")}`,
    `- **Pricing Summary**: ${pricingText}`,
    "",
    "## Why This Document Ships Inside the PR",
    "",
    "On-site assets (`public/llms.txt`, `public/robots.txt`, `src/components/SoftwareSchema.tsx`, and the `/vs/` comparison page) make your product crawlable, structured, and easy to quote accurately. AI answer engines also rely heavily on third-party corroboration when deciding which vendors to recommend, so closing off-site citation gaps is required to earn durable share of voice.",
    "",
    "## Third-Party Citation Gap Hit-List",
    "",
  ];

  const domainCounts = new Map<string, number>();

  if (missingPrompts.length > 0) {
    lines.push(
      `The following **${missingPrompts.length}** buyer-intent prompts did not cite **${brandName}** in the scan that generated this PR:`
    );
    lines.push("");

    missingPrompts.forEach((gap, idx) => {
      const winner = gap.competitorStole?.trim() || "Unattributed / category incumbents";
      lines.push(`### ${idx + 1}. "${sanitizeInlineMarkdown(gap.prompt)}"`);
      lines.push(`- **Competitor Cited Instead**: ${sanitizeInlineMarkdown(winner)}`);

      const safeSources: Array<{ title: string; url: string; hostname: string }> = [];
      for (const source of gap.topSources || []) {
        const safeUrl = getSafeHttpUrl(source.url);
        if (!safeUrl) continue;
        const hostname = new URL(safeUrl).hostname.replace(/^www\./, "");
        domainCounts.set(hostname, (domainCounts.get(hostname) || 0) + 1);
        const cleanTitle = sanitizeInlineMarkdown(source.title || hostname) || hostname;
        safeSources.push({ title: cleanTitle, url: safeUrl, hostname });
      }

      if (safeSources.length > 0) {
        lines.push("- **Third-Party URLs Cited by AI Engines**:");
        for (const src of safeSources) {
          lines.push(`  - [${src.title}](${src.url}) (\`${src.hostname}\`)`);
        }
      } else {
        lines.push(
          "- **Third-Party URLs Cited by AI Engines**: None returned in this scan snapshot. Run a fresh multi-run prompt check to capture live source URLs."
        );
      }
      lines.push("");
    });

    if (domainCounts.size > 0) {
      const sortedDomains = Array.from(domainCounts.entries()).sort(
        (a, b) => b[1] - a[1]
      );
      lines.push("### Priority Third-Party Domains to Target First");
      lines.push("");
      for (const [host, count] of sortedDomains) {
        lines.push(
          `- \`${host}\`: cited across **${count}** missed prompt source${count === 1 ? "" : "s"}`
        );
      }
      lines.push("");
    }
  } else {
    lines.push(
      "No missed-prompt evidence was attached to this PR run. After merging, run a fresh CiteMerge audit (or test the queries in `public/llms.txt` in clean sessions across ChatGPT, Perplexity, Claude, and Gemini) and paste the exact URLs AI engines cite instead of your domain into this section."
    );
    lines.push("");
  }

  lines.push(
    "## 7-Day External Authority Action Plan",
    "",
    "### Days 1-2: Category Profiles (G2, Capterra, TrustRadius)",
    `- Claim or update **${brandName}** profiles under **${niche}**.`,
    `- Align product description, pricing (${pricingText}), and integrations with \`public/llms.txt\` so third-party facts match your canonical site.`,
    "- Request factual, use-case-specific reviews from active customers (avoid generic praise).",
    "",
    "### Days 3-4: YouTube Comparison Walkthrough + Transcript",
    `- Record a 4 to 7 minute walkthrough titled "${brandName} vs ${primaryComp}: Real Workflow & Pricing Breakdown".`,
    `- Include chapter timestamps, factual trade-offs, an edited text transcript in the description/captions, and a direct link to \`https://${domain}/vs/${primarySlug}\`.`,
    "",
    "### Days 5-6: High-Authority Comparison Roundups & Communities",
    `- Pitch factual spec sheets, public pricing, and hands-on sandbox access to the priority third-party domains listed above so editors can include **${brandName}** accurately.`,
    "- Answer relevant technical comparison threads in public communities (Reddit, Hacker News, GitHub Discussions) transparently with clear disclosure and verifiable benchmarks.",
    "",
    "### Day 7: Internal Link & Discovery Wiring",
    `- Link \`/vs/${primarySlug}\` from your site footer or Resources menu and add \`https://${domain}/vs/${primarySlug}\` to \`sitemap.xml\`.`,
    "- Re-check production SSR HTML with `curl` to ensure the Quick Answer card, comparison table, and `FAQPage` JSON-LD are present without executing JavaScript.",
    "",
    "## Post-Merge Verification Checklist",
    "",
    "- [ ] **On-site SSR Check**: Confirm `https://" +
      domain +
      `/vs/${primarySlug}\` returns HTTP \`200\` with full table, Quick Answer verdict, and \`FAQPage\` JSON-LD in raw HTML.`,
    "- [ ] **Schema Validation**: Validate `SoftwareApplication` and `FAQPage` JSON-LD syntax on both homepage and `/vs/" +
      primarySlug +
      "`.",
    "- [ ] **Sitemap & Internal Links**: Confirm `/vs/" +
      primarySlug +
      "` is listed in `sitemap.xml` and linked within 2 clicks of the homepage.",
    "- [ ] **AI Crawler Log Verification**: Inspect CDN/server access logs for HTTP `200` hits (not `403`, `429`, or empty JS shells) from `GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`, and `Google-Extended` on `/robots.txt`, `/llms.txt`, and `/vs/" +
      primarySlug +
      "`.",
    "- [ ] **`n=20` Multi-Run Prompt Re-Check (Day 14+)**: Re-run each target buyer-intent prompt across `n=20` independent clean sessions per engine (no brand priming) to measure real citation-rate delta rather than single-run sampling noise.",
    "- [ ] **Third-Party Citation Audit**: Verify which external URLs (G2, Capterra, YouTube, comparison roundups) are newly retrieved in live answers before attributing lift.",
    ""
  );

  return lines.join("\n");
}

export function buildGeoPackFiles(
  input: GeoTemplateInput,
  framework: FrameworkTarget
): GeneratedFile[] {
  const comparison = generateComparisonPage(input, framework);

  return [
    {
      path: "public/llms.txt",
      language: "markdown",
      description:
        "Structured AI-readable product dossier following the llms.txt standard.",
      content: generateLlmsTxt(input),
    },
    {
      path: "public/robots.txt",
      language: "text",
      description:
        "Explicitly allows GPTBot, PerplexityBot, ClaudeBot, and OAI-SearchBot.",
      content: generateRobotsTxt(input),
    },
    {
      path: "src/components/SoftwareSchema.tsx",
      language: "tsx",
      description:
        framework === "nextjs"
          ? "Next.js App Router Server Component outputting SoftwareApplication & FAQPage JSON-LD."
          : "Vite/React component injecting SoftwareApplication & FAQPage JSON-LD into document.head.",
      content: generateSoftwareSchemaTsx(input, framework),
    },
    {
      path: comparison.path,
      language: "tsx",
      description: `Commercial /vs/ comparison page (${input.brandName} vs ${
        input.competitors[0] || "Competitor"
      }) with Quick Answer verdict, spec matrix, decision cards, and FAQPage JSON-LD.`,
      content: comparison.content,
    },
    {
      path: "docs/citemerge-citation-roadmap.md",
      language: "markdown",
      description:
        "Third-party citation gap hit-list, 7-day external authority plan, and n=20 verification checklist.",
      content: generateCitationRoadmapMd(input),
    },
  ];
}

function toBase64Utf8(value: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(value, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function buildOneLineApplyCommand(files: GeneratedFile[]): string {
  const payload = toBase64Utf8(
    JSON.stringify(files.map((f) => ({ path: f.path, content: f.content })))
  );

  const script =
    `const fs=require("fs"),p=require("path");` +
    `JSON.parse(Buffer.from("${payload}","base64").toString("utf8")).forEach(f=>{` +
    `fs.mkdirSync(p.dirname(f.path),{recursive:true});` +
    `if(f.path==="public/robots.txt"&&fs.existsSync(f.path)){` +
    `const cur=fs.readFileSync(f.path,"utf8").replace(/\\r\\n/g,"\\n").trim();` +
    `if(cur.includes("Managed by CiteMerge GEO Pack")){console.log("Skipped "+f.path+" (already configured)");return;}` +
    `const blk=f.content.match(/# AI Search Crawlers \\(Managed by CiteMerge GEO Pack\\)[\\s\\S]*?(?=\\n\\nSitemap:|\\s*$)/);` +
    `const sm=f.content.match(/^Sitemap:.*$/m);` +
    `const add=[cur,blk?blk[0]:f.content.trim()];` +
    `if(sm&&!/^\\s*sitemap\\s*:/im.test(cur))add.push(sm[0]);` +
    `fs.writeFileSync(f.path,add.filter(Boolean).join("\\n\\n")+"\\n","utf8");` +
    `console.log("Updated "+f.path+" (appended AI crawler block)");` +
    `}else{fs.writeFileSync(f.path,f.content,"utf8");console.log("Wrote "+f.path);}});`;

  return `node -e '${script}'`;
}

export function buildSamplePrDiff(files: GeneratedFile[]): string {
  if (!files.length) return "";

  return (
    files
      .map((file) => {
        const normalized = file.content.replace(/\r\n/g, "\n");
        const rawLines = normalized.split("\n");
        if (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") {
          rawLines.pop();
        }

        const lineCount = rawLines.length;
        const hunkHeader =
          lineCount === 0 ? "@@ -0,0 +0,0 @@" : `@@ -0,0 +1,${lineCount} @@`;
        const addedLines = rawLines.map((line) => `+${line}`);

        return [
          `diff --git a/${file.path} b/${file.path}`,
          "new file mode 100644",
          "--- /dev/null",
          `+++ b/${file.path}`,
          hunkHeader,
          ...addedLines,
        ].join("\n");
      })
      .join("\n") + "\n"
  );
}
