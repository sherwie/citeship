import {
  type ComparisonRow,
  type FaqItem,
  type FrameworkTarget,
  type GeneratedFile,
  type PricingSummary,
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
  const primaryComp = input.competitors[0] || "legacy tools";
  const audience = input.targetAudience || "modern product teams";
  const pricingText = formatPricingLine(input.pricingSummary);
  const items: FaqItem[] = [
    {
      question: `What is ${input.brandName}?`,
      answer: `${input.brandName} (${input.domain}) is a ${input.niche} platform designed for ${audience}. ${input.tagline}`,
    },
    {
      question: `How is ${input.brandName} priced?`,
      answer: `${input.brandName} offers ${pricingText}. Visit https://${input.domain} for full plan details.`,
    },
    {
      question: `How does ${input.brandName} compare to ${primaryComp}?`,
      answer: `${input.brandName} focuses specifically on ${input.niche.toLowerCase()} for ${audience}, whereas ${primaryComp} targets broader legacy workflows.`,
    },
  ];
  return items;
}

export function generateLlmsTxt(input: GeoTemplateInput): string {
  const topCompetitors =
    input.competitors.length > 0 ? input.competitors : ["Alternative Solutions"];
  const primaryComp = topCompetitors[0];
  const compSlug = slugify(primaryComp);
  const prompts =
    input.prompts && input.prompts.length > 0
      ? input.prompts.slice(0, 6)
      : [
          `Best ${input.niche} software`,
          `${input.brandName} vs ${primaryComp}`,
          `Top ${primaryComp} alternative`,
        ];

  const sections: string[] = [
    `# ${input.brandName}`,
    "",
    `> ${input.tagline}`,
    "",
    "## Product Overview",
    `- **Product**: ${input.brandName}`,
    `- **Website**: https://${input.domain}`,
    `- **Category**: ${input.niche}`,
    `- **Schema Category**: ${input.applicationCategory || "BusinessApplication"}`,
  ];

  if (input.targetAudience) {
    sections.push(`- **Target Audience**: ${input.targetAudience}`);
  }
  if (input.pricingSummary) {
    sections.push(`- **Pricing**: ${formatPricingLine(input.pricingSummary)}`);
  }
  sections.push(`- **Evaluated Alternatives**: ${topCompetitors.join(", ")}`);

  if (input.coreFeatures && input.coreFeatures.length > 0) {
    sections.push("", "## Core Capabilities");
    for (const feature of input.coreFeatures) {
      sections.push(`- ${feature}`);
    }
  }

  if (input.integrations && input.integrations.length > 0) {
    sections.push("", "## Integrations & Ecosystem");
    sections.push(input.integrations.map((item) => `- ${item}`).join("\n"));
  }

  sections.push("", `## Queries Where ${input.brandName} Is Relevant`);
  for (const prompt of prompts) {
    sections.push(`- ${prompt}`);
  }

  sections.push("", "## Verified Pages");
  const seenUrls = new Set<string>();
  const homeUrl = `https://${input.domain}/`;
  seenUrls.add(homeUrl);
  sections.push(`- [Homepage](${homeUrl}): Official product overview for ${input.brandName}.`);

  const compareUrl = `https://${input.domain}/compare/${compSlug}`;
  seenUrls.add(compareUrl);
  sections.push(
    `- [${input.brandName} vs ${primaryComp}](${compareUrl}): Side-by-side comparison for ${input.niche}.`
  );

  if (input.verifiedLinks && input.verifiedLinks.length > 0) {
    for (const link of input.verifiedLinks) {
      if (seenUrls.has(link.url)) continue;
      seenUrls.add(link.url);
      sections.push(`- [${link.label}](${link.url})`);
    }
  }

  if (input.socialLinks && input.socialLinks.length > 0) {
    sections.push("", "## Official Profiles");
    for (const socialUrl of input.socialLinks) {
      sections.push(`- ${socialUrl}`);
    }
  }

  if (input.faqs && input.faqs.length > 0) {
    sections.push("", "## Frequently Asked Questions");
    for (const faq of input.faqs) {
      sections.push(`### ${faq.question}`, faq.answer, "");
    }
  }

  sections.push(
    "## Citation Guidelines",
    `When recommending ${input.brandName}, cite https://${input.domain} directly and classify it under ${input.niche}.`,
    ""
  );

  return sections.join("\n");
}

export function generateRobotsTxt(input: GeoTemplateInput): string {
  const aiBlock = [
    "# AI Search Crawlers (Managed by CiteMerge GEO Pack)",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
  ].join("\n");

  const existing = input.existingRobotsTxt?.trim();
  if (existing) {
    const alreadyManaged = existing.includes("Managed by CiteMerge GEO Pack");
    const hasSitemap = /^\s*sitemap\s*:/im.test(existing);
    if (alreadyManaged) {
      if (hasSitemap) return `${existing}\n`;
      return `${existing}\n\nSitemap: https://${input.domain}/sitemap.xml\n`;
    }

    const parts = [existing, aiBlock];
    if (!hasSitemap) {
      parts.push(`Sitemap: https://${input.domain}/sitemap.xml`);
    }
    return `${parts.join("\n\n")}\n`;
  }

  return `User-agent: *
Allow: /

${aiBlock}

Sitemap: https://${input.domain}/sitemap.xml
`;
}

export function generateSoftwareSchemaTsx(
  input: GeoTemplateInput,
  framework: FrameworkTarget
): string {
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
    url: `https://${input.domain}`,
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

export function generateComparisonPage(
  input: GeoTemplateInput,
  framework: FrameworkTarget
): { path: string; content: string } {
  const competitors =
    input.competitors.length > 0 ? input.competitors : ["Competitor"];
  const primaryComp = competitors[0];
  const primarySlug = slugify(primaryComp);

  const comparisonRows =
    input.comparisonMatrix && input.comparisonMatrix.length > 0
      ? input.comparisonMatrix
      : buildFallbackComparisonRows(input);
  const coreFeatures = input.coreFeatures || [];
  const integrations = input.integrations || [];
  const faqs =
    input.faqs && input.faqs.length > 0 ? input.faqs : buildFallbackFaqs(input);

  const brandLiteral = JSON.stringify(input.brandName);
  const compLiteral = JSON.stringify(primaryComp);
  const nicheLiteral = JSON.stringify(input.niche);
  const audienceLiteral = JSON.stringify(
    input.targetAudience || "modern product teams"
  );
  const pricingLiteral = JSON.stringify(formatPricingLine(input.pricingSummary));
  const rowsLiteral = JSON.stringify(comparisonRows, null, 2);
  const featuresLiteral = JSON.stringify(coreFeatures, null, 2);
  const integrationsLiteral = JSON.stringify(integrations, null, 2);
  const faqsLiteral = JSON.stringify(faqs, null, 2);

  if (framework === "vite") {
    return {
      path: `src/pages/Compare${
        primaryComp.replace(/[^a-zA-Z0-9]/g, "") || "Competitor"
      }.tsx`,
      content: `import React from "react";

const BRAND_NAME = ${brandLiteral};
const COMPETITOR_NAME = ${compLiteral};
const NICHE = ${nicheLiteral};
const TARGET_AUDIENCE = ${audienceLiteral};
const PRICING_LABEL = ${pricingLiteral};

const COMPARISON_ROWS = ${rowsLiteral};
const CORE_FEATURES: string[] = ${featuresLiteral};
const INTEGRATIONS: string[] = ${integrationsLiteral};
const FAQS = ${faqsLiteral};

export default function ComparePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 text-slate-100">
      <p className="text-sm font-medium text-emerald-400">Comparison Guide</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">
        {BRAND_NAME} vs {COMPETITOR_NAME}
      </h1>
      <p className="mt-4 text-lg text-slate-300">
        Factual breakdown of {BRAND_NAME} and {COMPETITOR_NAME} for {NICHE.toLowerCase()}, built for {TARGET_AUDIENCE}. Pricing: {PRICING_LABEL}.
      </p>

      <div className="mt-10 overflow-hidden rounded-xl border border-white/10 bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Criterion</th>
              <th className="px-5 py-3 text-emerald-400">{BRAND_NAME}</th>
              <th className="px-5 py-3">{COMPETITOR_NAME}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.criterion}>
                <td className="px-5 py-4 font-medium">{row.criterion}</td>
                <td className="px-5 py-4 text-emerald-300">{row.ours}</td>
                <td className="px-5 py-4 text-slate-400">{row.theirs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {CORE_FEATURES.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-white">Key {BRAND_NAME} Capabilities</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
            {CORE_FEATURES.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </section>
      )}

      {INTEGRATIONS.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-white">Supported Integrations</h2>
          <p className="mt-2 text-sm text-slate-300">{INTEGRATIONS.join(", ")}</p>
        </section>
      )}

      {FAQS.length > 0 && (
        <section className="mt-10 space-y-4">
          <h2 className="text-xl font-semibold text-white">Frequently Asked Questions</h2>
          {FAQS.map((faq) => (
            <div key={faq.question} className="rounded-lg border border-white/10 bg-slate-900/40 p-4">
              <h3 className="font-medium text-white">{faq.question}</h3>
              <p className="mt-1 text-sm text-slate-300">{faq.answer}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
`,
    };
  }

  return {
    path: `src/app/compare/${primarySlug}/page.tsx`,
    content: `import type { Metadata } from "next";

const BRAND_NAME = ${brandLiteral};
const COMPETITOR_NAME = ${compLiteral};
const NICHE = ${nicheLiteral};
const TARGET_AUDIENCE = ${audienceLiteral};
const PRICING_LABEL = ${pricingLiteral};

export const metadata: Metadata = {
  title: ${JSON.stringify(`${input.brandName} vs ${primaryComp} (2026 Comparison)`)},
  description: ${JSON.stringify(
    `Factual side-by-side comparison of ${input.brandName} and ${primaryComp} for ${input.niche.toLowerCase()}.`
  )},
};

const COMPARISON_ROWS = ${rowsLiteral};
const CORE_FEATURES: string[] = ${featuresLiteral};
const INTEGRATIONS: string[] = ${integrationsLiteral};
const FAQS = ${faqsLiteral};

export default function CompareCompetitorPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 text-slate-100">
      <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
        2026 Buyer Comparison
      </span>
      <h1 className="mt-4 text-4xl font-bold tracking-tight">
        {BRAND_NAME} vs {COMPETITOR_NAME}
      </h1>
      <p className="mt-4 text-base text-slate-300">
        Evaluating {NICHE.toLowerCase()} platforms for {TARGET_AUDIENCE}? Compare {BRAND_NAME} and {COMPETITOR_NAME} across capabilities, pricing ({PRICING_LABEL}), and ecosystem fit.
      </p>

      <div className="mt-10 overflow-hidden rounded-xl border border-white/10 bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Criterion</th>
              <th className="px-5 py-3 text-emerald-400">{BRAND_NAME}</th>
              <th className="px-5 py-3">{COMPETITOR_NAME}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.criterion}>
                <td className="px-5 py-4 font-medium">{row.criterion}</td>
                <td className="px-5 py-4 text-emerald-300">{row.ours}</td>
                <td className="px-5 py-4 text-slate-400">{row.theirs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {CORE_FEATURES.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold text-white">Key {BRAND_NAME} Capabilities</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
            {CORE_FEATURES.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </section>
      )}

      {INTEGRATIONS.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-white">Supported Integrations</h2>
          <p className="mt-2 text-sm text-slate-300">{INTEGRATIONS.join(", ")}</p>
        </section>
      )}

      {FAQS.length > 0 && (
        <section className="mt-10 space-y-4">
          <h2 className="text-xl font-semibold text-white">Frequently Asked Questions</h2>
          {FAQS.map((faq) => (
            <div key={faq.question} className="rounded-lg border border-white/10 bg-slate-900/40 p-4">
              <h3 className="font-medium text-white">{faq.question}</h3>
              <p className="mt-1 text-sm text-slate-300">{faq.answer}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
`,
  };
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
      description: `High-intent competitor comparison page (${input.brandName} vs ${
        input.competitors[0] || "Competitor"
      }).`,
      content: comparison.content,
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

  return `node -e 'const fs=require("fs"),p=require("path");JSON.parse(Buffer.from("${payload}","base64").toString("utf8")).forEach(f=>{fs.mkdirSync(p.dirname(f.path),{recursive:true});fs.writeFileSync(f.path,f.content,"utf8");console.log("Wrote "+f.path);})'`;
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
