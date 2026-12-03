import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { acquireLock, getJob, releaseLock, updateJob } from "@/lib/redis";
import { handleRenderCallback } from "@/lib/shorts";

export const runtime = "nodejs";
export const maxDuration = 60;

function sameSecret(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const expected = process.env.SHOTSTACK_WEBHOOK_SECRET || "";
  const supplied = request.nextUrl.searchParams.get("token") || "";
  const jobId = request.nextUrl.searchParams.get("jobId") || "";
  if (expected.length < 32 || !sameSecret(expected, supplied)) return NextResponse.json({ error: "Unauthorized callback." }, { status: 401 });
  if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) return NextResponse.json({ error: "Invalid job ID." }, { status: 400 });

  const lockKey = "storyforge:callback-lock:" + jobId;
  let locked = false;
  try {
    locked = await acquireLock(lockKey, 300);
    if (!locked) return NextResponse.json({ ok: true, message: "Callback is already being processed." }, { status: 202 });
    let body: { id?: string; response?: { id?: string } } = {};
    try { body = await request.json(); } catch { /* Shotstack callback body is verified via the saved render ID below. */ }
    const savedJob = await getJob(jobId);
    const renderId = body.id || body.response?.id || savedJob?.renderId;
    const result = await handleRenderCallback(jobId, renderId || "");
    return NextResponse.json({ ok: true, ...result }, { status: "stillRendering" in result && result.stillRendering ? 202 : 200 });
  } catch (error) {
    try { await updateJob(jobId, { status: "failed", error: error instanceof Error ? error.message : "Production callback failed." }); } catch { /* Preserve the original callback error. */ }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not complete the production callback." }, { status: 502 });
  } finally {
    if (locked) {
      try { await releaseLock(lockKey); } catch { /* A short Redis expiry also releases the lock. */ }
    }
  }
}
