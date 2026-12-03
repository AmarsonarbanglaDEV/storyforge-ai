import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }

  const token = process.env.GITHUB_WORKFLOW_TOKEN || "";
  let scheduleEnabled = false;
  let workflowActive = false;

  if (token) {
    const headers = {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    try {
      const [workflowResponse, variableResponse] = await Promise.all([
        fetch(`https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/workflows/storyforge-python.yml`, { headers, cache: "no-store" }),
        fetch(`https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/variables/STORYFORGE_AUTOMATION_ENABLED`, { headers, cache: "no-store" }),
      ]);
      workflowActive = workflowResponse.ok;
      if (variableResponse.ok) {
        const variable = await variableResponse.json() as { value?: string };
        scheduleEnabled = variable.value?.toLowerCase() === "true";
      }
    } catch {
      workflowActive = false;
    }
  }

  const checks = [
    { name: "Website-to-GitHub secure trigger", ready: Boolean(token) },
    { name: "GitHub automation workflow", ready: workflowActive },
    { name: "Automatic 12-hour schedule variable", ready: scheduleEnabled },
    { name: "OpenAI and YouTube OAuth secrets", ready: false, verify: true },
    { name: "Gameplay background", ready: true, detail: "Uses your own clip or the original generated arcade-style fallback" },
    { name: "Music track", ready: true, detail: "Optional; narration-only audio is used if no licensed track is supplied" },
  ];

  return NextResponse.json({
    enabled: scheduleEnabled,
    ready: checks.every((item) => item.ready || item.verify),
    checks,
    schedule: "08:00 and 20:00 Asia/Dhaka",
    note: "The app cannot read GitHub Actions secret values. Verify OPENAI_API_KEY, YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN under GitHub Settings → Secrets and variables → Actions.",
  });
}
