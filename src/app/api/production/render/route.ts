import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { startShortRender } from "@/lib/shorts";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  let body: { jobId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (!body.jobId || !/^[0-9a-f-]{36}$/i.test(body.jobId)) return NextResponse.json({ error: "A valid story job ID is required." }, { status: 400 });

  try {
    const renderId = await startShortRender(body.jobId);
    return NextResponse.json({ ok: true, renderId, message: "Voiceover, gameplay background and captions are rendering. Buffer will receive the video when rendering finishes." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not start the video render." }, { status: 502 });
  }
}
