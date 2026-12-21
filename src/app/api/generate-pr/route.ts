import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { Octokit } from "@octokit/rest";
import { z } from "zod";
import {
  buildGeoPackFiles,
  sanitizeInlineMarkdown,
} from "@/lib/geo-templates";
import { getSupabaseAdmin } from "@/lib/supabase";
import { normalizeDomainInput } from "@/lib/utils";
import { type GeneratePrResponse } from "@/types/scan";

export const runtime = "nodejs";
export const maxDuration = 60;

const generatePrSchema = z.object({
  repo: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/,
      "Repository must be in owner/repo format (e.g. acme/webapp)."
    ),
  githubToken: z.string().trim().optional(),
  baseBranch: z.string().trim().optional(),
  framework: z.enum(["nextjs", "vite"]).default("nextjs"),
  domain: z.string().trim().min(3),
  brandName: z.string().trim().min(1),
  niche: z.string().trim().min(2),
  tagline: z.string().trim().min(2),
  competitors: z.array(z.string().trim().min(1)).default([]),
  prompts: z.array(z.string().trim().min(1)).optional(),
  coreFeatures: z.array(z.string().trim().min(1)).optional(),
  targetAudience: z.string().trim().optional(),
  integrations: z.array(z.string().trim().min(1)).optional(),
  applicationCategory: z.string().trim().optional(),
  pricingSummary: z
    .object({
      model: z.string().trim().min(1),
      startingPrice: z.string().trim().nullable(),
      currency: z.string().trim().min(1),
    })
    .optional(),
  verifiedLinks: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        url: z.string().trim().min(1),
      })
    )
    .optional(),
  socialLinks: z.array(z.string().trim().min(1)).optional(),
  comparisonMatrix: z
    .array(
      z.object({
        criterion: z.string().trim().min(1),
        ours: z.string().trim().min(1),
        theirs: z.string().trim().min(1),
      })
    )
    .optional(),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(1),
        answer: z.string().trim().min(1),
      })
    )
    .optional(),
  missingPrompts: z
    .array(
      z.object({
        prompt: z.string().trim().min(1),
        competitorStole: z.string().trim().nullable(),
        topSources: z
          .array(
            z.object({
              title: z.string().trim(),
              url: z.string().trim().min(1),
            })
          )
          .max(20),
      })
    )
    .max(50)
    .optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = generatePrSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid PR payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    let normalizedDomain: string;
    try {
      normalizedDomain = normalizeDomainInput(data.domain).domain;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Please enter a public domain name (e.g. cal.com or resend.com).",
        },
        { status: 400 }
      );
    }

    const serverToken =
      process.env.ALLOW_SERVER_GITHUB_TOKEN === "true"
        ? process.env.GITHUB_TOKEN
        : undefined;
    const token = data.githubToken || serverToken;

    if (!token) {
      return NextResponse.json(
        {
          error:
            "Missing GitHub Personal Access Token. Paste a fine-grained PAT with Contents (read/write) & Pull Requests (read/write) permissions.",
        },
        { status: 400 }
      );
    }

    const [owner, repo] = data.repo.split("/");
    const octokit = new Octokit({ auth: token });

    // 1. Inspect repository & determine default branch
    const repoInfo = await octokit.repos.get({ owner, repo });
    const baseBranch = data.baseBranch || repoInfo.data.default_branch || "main";

    // 2. Check for existing public/robots.txt so we merge rather than clobber
    let existingRobotsTxt: string | null = null;
    try {
      const existingRobots = await octokit.repos.getContent({
        owner,
        repo,
        path: "public/robots.txt",
        ref: baseBranch,
      });
      if (
        !Array.isArray(existingRobots.data) &&
        existingRobots.data.type === "file" &&
        "content" in existingRobots.data
      ) {
        existingRobotsTxt = Buffer.from(
          existingRobots.data.content,
          "base64"
        ).toString("utf8");
      }
    } catch {
      existingRobotsTxt = null;
    }

    // 3. Build the 5 Commercial Answer Architecture GEO pack files
    const files = buildGeoPackFiles(
      {
        domain: normalizedDomain,
        brandName: data.brandName,
        niche: data.niche,
        tagline: data.tagline,
        competitors: data.competitors,
        prompts: data.prompts,
        existingRobotsTxt,
        coreFeatures: data.coreFeatures,
        targetAudience: data.targetAudience,
        integrations: data.integrations,
        applicationCategory: data.applicationCategory,
        pricingSummary: data.pricingSummary,
        verifiedLinks: data.verifiedLinks,
        socialLinks: data.socialLinks,
        comparisonMatrix: data.comparisonMatrix,
        faqs: data.faqs,
        missingPrompts: data.missingPrompts,
      },
      data.framework
    );

    // 4. Resolve base commit & base tree
    const baseRef = await octokit.git.getRef({
      owner,
      repo,
      ref: `heads/${baseBranch}`,
    });
    const baseCommitSha = baseRef.data.object.sha;

    const baseCommit = await octokit.git.getCommit({
      owner,
      repo,
      commit_sha: baseCommitSha,
    });
    const baseTreeSha = baseCommit.data.tree.sha;

    // 5. Create branch citemerge/geo-pack-<timestamp>-<rand>
    const timestamp = Math.floor(Date.now() / 1000);
    const rand = randomBytes(2).toString("hex");
    const branchName = `citemerge/geo-pack-${timestamp}-${rand}`;

    await octokit.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branchName}`,
      sha: baseCommitSha,
    });

    let pr: Awaited<ReturnType<typeof octokit.pulls.create>>;
    try {
      // 6. Create blobs & a single atomic commit tree
      const treeEntries = await Promise.all(
        files.map(async (file) => {
          const blob = await octokit.git.createBlob({
            owner,
            repo,
            content: file.content,
            encoding: "utf-8",
          });
          return {
            path: file.path,
            mode: "100644" as const,
            type: "blob" as const,
            sha: blob.data.sha,
          };
        })
      );

      const newTree = await octokit.git.createTree({
        owner,
        repo,
        base_tree: baseTreeSha,
        tree: treeEntries,
      });

      const safePlainBrand = data.brandName.replace(/[\r\n]+/g, " ").trim();
      const safeBrandMd = sanitizeInlineMarkdown(data.brandName);
      const safeDomainMd = sanitizeInlineMarkdown(normalizedDomain);

      const newCommit = await octokit.git.createCommit({
        owner,
        repo,
        message: `feat(geo): add CiteMerge AI Search visibility pack for ${safePlainBrand}`,
        tree: newTree.data.sha,
        parents: [baseCommitSha],
      });

      await octokit.git.updateRef({
        owner,
        repo,
        ref: `heads/${branchName}`,
        sha: newCommit.data.sha,
      });

      // 7. Open the live Pull Request
      const prBody = [
        `## CiteMerge Commercial Answer Architecture Pack (${safeBrandMd})`,
        "",
        `This PR ships **Commercial Answer Architecture** for **${safeBrandMd}** (${safeDomainMd}) so ChatGPT, Perplexity, Claude, and Gemini can accurately discover, verify, and cite your product:`,
        "",
        "- **Commercial `/vs/` comparison page** with executive Quick Answer verdict, feature & pricing spec matrix, balanced Best For decision cards, and XSS-safe `FAQPage` JSON-LD",
        "- **Citation roadmap** (`docs/citemerge-citation-roadmap.md`) mapping competitor-won prompt gaps, third-party URLs cited instead, and a 7-day authority plan",
        "- **`public/llms.txt`** structured product dossier aligned with the live `/vs/` route",
        "- **`SoftwareSchema.tsx`** (`SoftwareApplication` + `FAQPage` JSON-LD)",
        "- **`public/robots.txt`** explicit allowlist for AI search crawlers",
        "",
        "### Files Included",
        ...files.map(
          (f) => `- \`${f.path}\`: ${sanitizeInlineMarkdown(f.description)}`
        ),
        "",
        "### Next Steps",
        data.framework === "nextjs"
          ? "- Render `<SoftwareSchema />` inside your `src/app/layout.tsx` `<head>` or `<body>`."
          : "- Mount `<SoftwareSchema />` once inside `src/App.tsx` and wire the new `/vs/` comparison page in your router.",
        "- Link the new `/vs/` comparison route from your footer/navigation and `sitemap.xml`.",
        "- Follow `docs/citemerge-citation-roadmap.md` for the 7-day external authority actions and `n=20` post-merge verification checklist.",
        "",
        "_Generated automatically by [CiteMerge](https://citemerge.com)._",
      ].join("\n");

      pr = await octokit.pulls.create({
        owner,
        repo,
        title: `feat(geo): Add Commercial Answer Architecture Pack (${safePlainBrand})`,
        head: branchName,
        base: baseBranch,
        body: prBody,
      });
    } catch (branchErr) {
      try {
        await octokit.git.deleteRef({
          owner,
          repo,
          ref: `heads/${branchName}`,
        });
      } catch {
        // Best-effort orphan branch cleanup so original error is preserved
      }
      throw branchErr;
    }

    // 8. Optional Supabase logging
    let supabaseLogged = false;
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { error } = await supabase.from("pr_runs").insert({
          repo_owner: owner,
          repo_name: repo,
          framework: data.framework,
          branch_name: branchName,
          pr_number: pr.data.number,
          pr_url: pr.data.html_url,
          files_committed: files.map((f) => f.path),
          status: "opened",
        });
        if (!error) supabaseLogged = true;
      } catch {
        // Non-blocking
      }
    }

    const response: GeneratePrResponse = {
      prUrl: pr.data.html_url,
      prNumber: pr.data.number,
      branchName,
      baseBranch,
      filesCommitted: files.map((f) => f.path),
      supabaseLogged,
    };

    return NextResponse.json(response, { status: 201 });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to open GitHub Pull Request.";
    const status =
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      typeof (err as { status: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;

    return NextResponse.json(
      {
        error: `GitHub API error: ${message}`,
      },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
