import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL || "https://citemerge.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CiteMerge | AI Search Visibility Sprints & GitHub PR Implementation",
    template: "%s | CiteMerge",
  },
  description:
    "Audit how ChatGPT, Perplexity, and Claude cite your B2B SaaS, pinpoint missing llms.txt and JSON-LD schema, and ship merge-ready GitHub PRs or HubSpot + Clay outbound sprints.",
  keywords: [
    "AI search visibility",
    "Answer Engine Optimization",
    "AEO",
    "Generative Engine Optimization",
    "GEO",
    "llms.txt generator",
    "ChatGPT citations",
    "Perplexity SEO",
    "B2B SaaS visibility sprint",
    "GitHub PR automation",
    "HubSpot Clay outbound",
  ],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "CiteMerge",
    title: "CiteMerge: Get Cited by ChatGPT, Perplexity, and Claude",
    description:
      "Measure your AI visibility score in seconds and ship tailored llms.txt, JSON-LD schema, and crawler fixes via merge-ready GitHub PRs.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CiteMerge | Audit Your AI Search Visibility. Ship the Fix in 1 Click.",
    description:
      "See where ChatGPT, Perplexity, and Claude recommend your competitors instead of you, then merge a ready-to-ship GitHub PR to close the gap.",
  },
};

const citemergeStructuredData = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "CiteMerge",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    description:
      "AI Search Visibility (AEO/GEO) audit engine, 1-Click GitHub PR studio, and B2B productized sprint partner.",
    featureList: [
      "Instant 0-100 AI Search Visibility Teardown",
      "Competitor Share of Voice Analysis",
      "4-Point Technical Readiness Scanner (llms.txt, JSON-LD, robots.txt, SSR HTML)",
      "Reddit and YouTube Social Citation Footprint",
      "1-Click GitHub PR Engine for Next.js and Vite",
      "Daily Self-Learning GEO Benchmark Engine",
      "Sprint A: 7-Day AI Search (GEO) Audit + GitHub PR Implementation",
      "Sprint B: 14-Day HubSpot + Clay AI Outbound & Data Hygiene Overhaul",
    ],
    offers: [
      {
        "@type": "Offer",
        name: "Free AI Visibility Teardown",
        price: "0",
        priceCurrency: "USD",
      },
      {
        "@type": "Offer",
        name: "Sprint A: AI Search (GEO) Visibility Audit + GitHub PR Implementation",
        price: "1500",
        priceCurrency: "USD",
        description: "7-day delivery. 50% upfront deposit ($750), 50% on delivery.",
      },
      {
        "@type": "Offer",
        name: "Sprint B: HubSpot + Clay AI Outbound & Data Hygiene Overhaul",
        price: "2500",
        priceCurrency: "USD",
        description: "14-day delivery. 50% upfront deposit ($1,250), 50% on delivery.",
      },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is CiteMerge?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "CiteMerge is an AI Search Visibility (AEO/GEO) audit platform and B2B productized sprint studio that shows where ChatGPT, Perplexity, and Claude recommend competitors and ships tailored llms.txt, JSON-LD schema, and crawler fixes directly to your GitHub repository.",
        },
      },
      {
        "@type": "Question",
        name: "Do I need to sign up to audit my SaaS?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. CiteMerge offers a zero-signup free AI Visibility Teardown that returns your 0-100 visibility score, technical readiness checklist, competitor share of voice, and copyable GEO code immediately.",
        },
      },
      {
        "@type": "Question",
        name: "How do CiteMerge productized sprints work?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Sprint A ($1,500, 7 days) delivers an AI Search (GEO) Visibility Audit plus merge-ready GitHub PR implementation. Sprint B ($2,500, 14 days) overhauls HubSpot + Clay AI outbound and CRM data hygiene. Both require a 50% upfront deposit with the remaining 50% invoiced upon final delivery.",
        },
      },
    ],
  },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} dark scroll-smooth`}>
      <body className="min-h-screen bg-[#060911] font-sans text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(citemergeStructuredData).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
