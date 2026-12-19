export type VisibilityStatus =
  | "Invisible"
  | "Emerging"
  | "Competitive"
  | "Category Leader";

export type BotAccessStatus = "allowed" | "blocked" | "unspecified";

export interface TechnicalReadiness {
  hasLlmsTxt: boolean;
  llmsTxtPreview: string | null;
  hasSoftwareSchema: boolean;
  detectedSchemaTypes: string[];
  hasRobotsTxt: boolean;
  robotsAiBots: {
    GPTBot: BotAccessStatus;
    PerplexityBot: BotAccessStatus;
    ClaudeBot: BotAccessStatus;
  };
  robotsAllowsAiCrawlers: boolean;
  ssrHtmlPassed: boolean;
  ssrTextLength: number;
  passedCount: number;
  totalChecks: number;
}

export interface SocialMentionSample {
  title: string;
  url: string;
  source: "reddit" | "youtube";
  meta?: string;
}

export interface SocialFootprint {
  redditMentions: number;
  youtubeMentions: number;
  redditSamples: SocialMentionSample[];
  youtubeSamples: SocialMentionSample[];
  mode: "live" | "fallback";
  note?: string;
}

export interface PromptAuditItem {
  id: string;
  prompt: string;
  intent: "comparison" | "best-of" | "alternative" | "problem-solution";
  cited: boolean;
  competitorStole: string | null;
  snippet: string;
  topSources: Array<{
    title: string;
    url: string;
  }>;
}

export interface ScanDataSources {
  jina: "live" | "fallback";
  gemini: "live" | "fallback";
  tavily: "live" | "fallback";
  monid: "live" | "fallback";
  supabaseLogged: boolean;
}

export interface PricingSummary {
  model: string;
  startingPrice: string | null;
  currency: string;
}

export interface VerifiedLink {
  label: string;
  url: string;
}

export interface ComparisonRow {
  criterion: string;
  ours: string;
  theirs: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface CompetitorShareItem {
  name: string;
  percentage: number;
  wins: number;
  isBrand?: boolean;
}

export interface FixPriorityItem {
  id: string;
  title: string;
  impactPoints: number;
  effort: "1-Click PR" | "Quick Win" | "Content";
  description: string;
  status: "todo" | "done";
}

export interface ScanResult {
  id: string;
  domain: string;
  url: string;
  scannedAt: string;
  brandName: string;
  niche: string;
  tagline: string;
  competitors: string[];
  coreFeatures: string[];
  targetAudience: string;
  integrations: string[];
  applicationCategory: string;
  pricingSummary: PricingSummary;
  verifiedLinks: VerifiedLink[];
  socialLinks: string[];
  comparisonMatrix: ComparisonRow[];
  faqs: FaqItem[];
  visibilityScore: number;
  statusBadge: VisibilityStatus;
  scoreBreakdown: {
    promptVisibility: number;
    technicalReadiness: number;
    socialFootprint: number;
  };
  technicalReadiness: TechnicalReadiness;
  socialFootprint: SocialFootprint;
  promptAudit: PromptAuditItem[];
  competitorShareOfVoice: CompetitorShareItem[];
  fixPriorityQueue: FixPriorityItem[];
  projectedScoreAfterPr: number;
  cached: boolean;
  learnedInsights: string[];
  dataSources: ScanDataSources;
}

export type FrameworkTarget = "nextjs" | "vite";

export interface GeneratedFile {
  path: string;
  language: "markdown" | "text" | "tsx";
  description: string;
  content: string;
}

export interface PromptGapEvidence {
  prompt: string;
  competitorStole: string | null;
  topSources: Array<{
    title: string;
    url: string;
  }>;
}

export interface GeneratePrRequest {
  repo: string;
  githubToken?: string;
  baseBranch?: string;
  framework: FrameworkTarget;
  domain: string;
  brandName: string;
  niche: string;
  tagline: string;
  competitors: string[];
  prompts?: string[];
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

export interface GeneratePrResponse {
  prUrl: string;
  prNumber: number;
  branchName: string;
  baseBranch: string;
  filesCommitted: string[];
  supabaseLogged: boolean;
}
