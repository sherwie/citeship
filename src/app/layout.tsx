import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL || "https://citeship.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CiteShip | AI Search Visibility & 1-Click GitHub PR Engine for SaaS",
    template: "%s | CiteShip",
  },
  description:
    "Audit how ChatGPT, Perplexity, and Claude cite your SaaS, pinpoint missing llms.txt and JSON-LD schema, and ship merge-ready GitHub PRs in one click.",
  keywords: [
    "AI search visibility",
    "Answer Engine Optimization",
    "AEO",
    "Generative Engine Optimization",
    "GEO",
    "llms.txt generator",
    "ChatGPT citations",
    "Perplexity SEO",
    "SaaS visibility audit",
    "GitHub PR automation",
  ],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "CiteShip",
    title: "CiteShip: Get Cited by ChatGPT, Perplexity, and Claude",
    description:
      "Measure your AI visibility score in seconds and ship tailored llms.txt, JSON-LD schema, and crawler fixes via a 1-click GitHub PR.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CiteShip | Audit Your AI Search Visibility. Ship the Fix in 1 Click.",
    description:
      "See where ChatGPT, Perplexity, and Claude recommend your competitors instead of you, then merge a ready-to-ship GitHub PR to close the gap.",
  },
};

const citeshipStructuredData = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "CiteShip",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    description:
      "AI Search Visibility (AEO/GEO) audit engine and 1-Click GitHub PR studio for SaaS teams.",
    featureList: [
      "Instant 0-100 AI Search Visibility Audit",
      "Competitor Share of Voice Analysis",
      "4-Point Technical Readiness Scanner (llms.txt, JSON-LD, robots.txt, SSR HTML)",
      "Reddit and YouTube Social Citation Footprint",
      "1-Click GitHub PR Engine for Next.js and Vite",
      "Daily Self-Learning GEO Benchmark Engine",
    ],
    offers: [
      {
        "@type": "Offer",
        name: "Free Audit",
        price: "0",
        priceCurrency: "USD",
      },
      {
        "@type": "Offer",
        name: "Starter",
        price: "49",
        priceCurrency: "USD",
      },
      {
        "@type": "Offer",
        name: "Pro Growth",
        price: "129",
        priceCurrency: "USD",
      },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is CiteShip?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "CiteShip is an AI Search Visibility (AEO/GEO) audit platform and 1-Click GitHub PR Engine that shows where ChatGPT, Perplexity, and Claude recommend competitors and ships tailored llms.txt, JSON-LD schema, and crawler fixes directly to your repository.",
        },
      },
      {
        "@type": "Question",
        name: "Do I need to sign up to audit my SaaS?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "No. CiteShip offers a zero-signup free audit that returns your 0-100 visibility score, technical readiness checklist, competitor share of voice, and copyable GEO code immediately.",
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
            __html: JSON.stringify(citeshipStructuredData).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
