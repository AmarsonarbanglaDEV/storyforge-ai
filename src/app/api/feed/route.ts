import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";

async function readGitHubJson(path: string, fallback: unknown) {
  const token = process.env.GITHUB_WORKFLOW_TOKEN;
  if (!token) throw new Error("Website data access is not configured. Add GITHUB_WORKFLOW_TOKEN in Vercel.");

  const response = await fetch(
    `https://api.github.com/repos/${OWNER}/${REPOSITORY}/contents/${path}?ref=main`,
    {
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    }
  );
  if (response.status === 404) return fallback;
  if (!response.ok) throw new Error("GitHub could not return STORYFORGE history (HTTP " + response.status + ").");

  const file = await response.json() as { content?: string; encoding?: string };
  if (!file.content || file.encoding !== "base64") return fallback;
  try {
    return JSON.parse(Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8"));
  } catch {
    throw new Error("STORYFORGE history data is not valid JSON.");
  }
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }
  try {
    const [stories, insights] = await Promise.all([
      readGitHubJson("public/data/stories.json", []),
      readGitHubJson("public/data/insights.json", { best_types: [], notes: "No performance data yet.", tags: [] }),
    ]);
    return NextResponse.json({ ok: true, stories, insights }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load story history." },
      { status: 503 }
    );
  }
}
