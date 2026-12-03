import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";
const REQUIRED_SECRETS = ["BUFFER_API_KEY", "BUFFER_ORGANIZATION_ID", "BUFFER_CHANNEL_ID"];

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }

  const token = process.env.GITHUB_WORKFLOW_TOKEN;
  if (!token) {
    return NextResponse.json({
      configured: false,
      connected: false,
      error: "Add GITHUB_WORKFLOW_TOKEN to Vercel with repository Secrets: read and write permission.",
    }, { status: 503 });
  }

  try {
    const response = await fetch(
      "https://api.github.com/repos/" + OWNER + "/" + REPOSITORY + "/actions/secrets?per_page=100",
      {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json({
        configured: false,
        connected: false,
        error: "GitHub could not check saved secrets. GITHUB_WORKFLOW_TOKEN needs repository Secrets: read and write permission.",
      }, { status: 502 });
    }

    const payload = await response.json() as { secrets?: { name: string }[] };
    const names = new Set((payload.secrets || []).map((item) => item.name));
    const missing = REQUIRED_SECRETS.filter((name) => !names.has(name));
    return NextResponse.json({
      configured: missing.length === 0,
      connected: missing.length === 0,
      missing,
      message: missing.length === 0
        ? "Buffer API key and YouTube channel are saved as encrypted GitHub Actions secrets."
        : "Connect Buffer below. The API key is saved only after you select a YouTube channel.",
    });
  } catch {
    return NextResponse.json({
      configured: false,
      connected: false,
      error: "Could not check the Buffer connection.",
    }, { status: 502 });
  }
}
