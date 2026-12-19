import { NextResponse } from "next/server";
import { Octokit } from "@octokit/rest";
import { z } from "zod";
import { buildGeoPackFiles } from "@/lib/geo-templates";
import { getSupabaseAdmin } from "@/lib/supabase";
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
    const token = data.githubToken || process.env.GITHUB_TOKEN;

    if (!token) {
      return NextResponse.json(
        {
          error:
            "Missing GitHub Personal Access Token. Paste a fine-grained PAT with Contents (read/write) & Pull Requests (read/write) permissions, or set GITHUB_TOKEN on the server.",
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

    // 3. Build the 4 GEO pack files
    const files = buildGeoPackFiles(
      {
        domain: data.domain,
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

    // 5. Create branch citemerge/geo-pack-<timestamp>
    const timestamp = Math.floor(Date.now() / 1000);
    const branchName = `citemerge/geo-pack-${timestamp}`;

    await octokit.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branchName}`,
      sha: baseCommitSha,
    });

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

    const newCommit = await octokit.git.createCommit({
      owner,
      repo,
      message: `feat(geo): add CiteMerge AI Search visibility pack for ${data.brandName}`,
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
      `## CiteMerge AI Search Visibility Pack (${data.brandName})`,
      "",
      `This PR adds structured Generative Engine Optimization (GEO) assets so ChatGPT, Perplexity, Claude, and Gemini can accurately discover and recommend **${data.brandName}** (${data.domain}).`,
      "",
      "### Files Included",
      ...files.map((f) => `- \`${f.path}\`: ${f.description}`),
      "",
      "### Next Step",
      data.framework === "nextjs"
        ? "- Render `<SoftwareSchema />` inside your `src/app/layout.tsx` `<head>` or `<body>`."
        : "- Mount `<SoftwareSchema />` once inside `src/App.tsx` and wire the new Compare page in your router.",
      "",
      "_Generated automatically by [CiteMerge](https://citemerge.com)._",
    ].join("\n");

    const pr = await octokit.pulls.create({
      owner,
      repo,
      title: `feat(geo): Add AI Search Visibility Pack (${data.brandName})`,
      head: branchName,
      base: baseBranch,
      body: prBody,
    });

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
