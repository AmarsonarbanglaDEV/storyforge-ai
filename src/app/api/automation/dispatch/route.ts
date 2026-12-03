import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { NARRATORS, STORY_CATEGORIES, STORY_TONES } from "@/lib/narrators";

export const runtime = "nodejs";
export const maxDuration = 30;

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";
const WORKFLOW = "storyforge-python.yml";

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }

  const token = process.env.GITHUB_WORKFLOW_TOKEN;
  if (!token) {
    return NextResponse.json({
      error: "The website trigger is not configured. Add GITHUB_WORKFLOW_TOKEN to Vercel. It must have Actions write and Contents read access to the STORYFORGE repository."
    }, { status: 503 });
  }

  let body: { storyType?: string; narratorId?: string; tone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const storyType = body.storyType === "Auto" || STORY_CATEGORIES.includes(body.storyType as never)
    ? (body.storyType || "Auto")
    : "Auto";
  const narratorId = body.narratorId === "Auto" || NARRATORS.some((item) => item.id === body.narratorId)
    ? (body.narratorId || "Auto")
    : "Auto";
  const tone = body.tone === "Auto" || STORY_TONES.includes(body.tone as never)
    ? (body.tone || "Auto")
    : "Auto";

  try {
    const response = await fetch(
      `https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/workflows/${WORKFLOW}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ref: "main",
          inputs: { story_type: storyType, narrator_id: narratorId, story_tone: tone },
        }),
        cache: "no-store",
      }
    );

    if (response.status !== 204) {
      const detail = await response.text();
      return NextResponse.json({
        error: "GitHub could not start the production workflow. Check the GitHub token permissions and workflow status.",
        detail: detail.slice(0, 500),
      }, { status: response.status === 404 ? 404 : 502 });
    }

    return NextResponse.json({
      ok: true,
      message: "STORYFORGE production workflow started. It will render the Short, send the MP4 to Buffer, add it to your selected YouTube channel queue and update Story Feed after Buffer accepts it.",
      workflowUrl: "https://github.com/" + OWNER + "/" + REPOSITORY + "/actions/workflows/" + WORKFLOW,
      selection: { storyType, narratorId, tone },
    }, { status: 202 });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not start the GitHub workflow.",
    }, { status: 502 });
  }
}
