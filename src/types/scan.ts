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

export interface ScanResult {
  id: string;
  domain: string;
  url: string;
  scannedAt: string;
  brandName: string;
  niche: string;
  tagline: string;
  competitors: string[];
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
  dataSources: ScanDataSources;
}

export type FrameworkTarget = "nextjs" | "vite";

export interface GeneratedFile {
  path: string;
  language: "markdown" | "text" | "tsx";
  description: string;
  content: string;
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
}

export interface GeneratePrResponse {
  prUrl: string;
  prNumber: number;
  branchName: string;
  baseBranch: string;
  filesCommitted: string[];
  supabaseLogged: boolean;
}
