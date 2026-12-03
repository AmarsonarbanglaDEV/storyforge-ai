import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { listRecentJobs } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  try {
    const jobs = await listRecentJobs(30);
    return NextResponse.json({ ok: true, jobs });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not read the production queue." }, { status: 503 });
  }
}
