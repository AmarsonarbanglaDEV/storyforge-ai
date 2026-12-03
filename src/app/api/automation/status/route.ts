import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";
const BUFFER_SECRETS = ["BUFFER_API_KEY", "BUFFER_ORGANIZATION_ID", "BUFFER_CHANNEL_ID"];
const STORAGE_SECRETS = [
  "R2_ACCOUNT_ID",
  "R2_BUCKET_NAME",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PUBLIC_BASE_URL",
];

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }

  const token = process.env.GITHUB_WORKFLOW_TOKEN || "";
  let scheduleEnabled = false;
  let workflowActive = false;
  let bufferConnected = false;
  let storageConnected = false;
  let openaiSecretExists = false;

  if (token) {
    const headers = {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    try {
      const [workflowResponse, variableResponse, secretsResponse] = await Promise.all([
        fetch(`https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/workflows/storyforge-python.yml`, { headers, cache: "no-store" }),
        fetch(`https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/variables/STORYFORGE_AUTOMATION_ENABLED`, { headers, cache: "no-store" }),
        fetch(`https://api.github.com/repos/${OWNER}/${REPOSITORY}/actions/secrets?per_page=100`, { headers, cache: "no-store" }),
      ]);
      workflowActive = workflowResponse.ok;
      if (variableResponse.ok) {
        const variable = await variableResponse.json() as { value?: string };
        scheduleEnabled = variable.value?.toLowerCase() === "true";
      }
      if (secretsResponse.ok) {
        const payload = await secretsResponse.json() as { secrets?: { name: string }[] };
        const names = new Set((payload.secrets || []).map((item) => item.name));
        bufferConnected = BUFFER_SECRETS.every((name) => names.has(name));
        storageConnected = STORAGE_SECRETS.every((name) => names.has(name));
        openaiSecretExists = names.has("OPENAI_API_KEY");
      }
    } catch {
      workflowActive = false;
    }
  }

  const checks = [
    { name: "Website-to-GitHub secure trigger", ready: Boolean(token) },
    { name: "GitHub automation workflow", ready: workflowActive },
    { name: "Automatic 12-hour schedule variable", ready: scheduleEnabled },
    { name: "Buffer API key and YouTube channel", ready: bufferConnected },
    { name: "Cloudflare R2 media storage", ready: storageConnected },
    { name: "OpenAI API key", ready: openaiSecretExists },
    { name: "Licensed gameplay and music", ready: true, detail: "Optional assets; original generated background and narration-only audio are used by default" },
  ];

  return NextResponse.json({
    enabled: scheduleEnabled,
    ready: checks.every((item) => item.ready),
    bufferConnected,
    storageConnected,
    checks,
    schedule: "08:00 and 20:00 Asia/Dhaka",
    note: "Keep the schedule disabled until Buffer, Cloudflare R2 media storage and OPENAI_API_KEY are configured, then test one queued Short. The app can check secret names but cannot read or display their values.",
  });
}
