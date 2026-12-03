import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { NARRATORS, STORY_CATEGORIES, STORY_TONES } from "@/lib/narrators";
import { acquireLock, releaseLock, saveJob, updateJob } from "@/lib/redis";
import { createStory } from "@/lib/story";
import { startShortRender } from "@/lib/shorts";

export const runtime = "nodejs";
export const maxDuration = 60;

function sameSecret(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const expected = process.env.STORYFORGE_AUTOMATION_SECRET || "";
  const header = request.headers.get("authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (expected.length < 32 || !sameSecret(expected, supplied)) return NextResponse.json({ error: "Unauthorized automation request." }, { status: 401 });
  if (process.env.STORYFORGE_AUTOMATION_ENABLED !== "true") {
    return NextResponse.json({ ok: true, skipped: true, message: "Automatic publishing is switched off in Vercel." });
  }

  const now = new Date();
  const period = now.getUTCHours() < 12 ? "am" : "pm";
  const windowKey = "storyforge:automation-window:" + now.toISOString().slice(0, 10) + ":" + period;
  let locked = false;
  let jobId = "";
  try {
    locked = await acquireLock(windowKey, 13 * 60 * 60);
    if (!locked) return NextResponse.json({ ok: true, skipped: true, message: "This 12-hour publishing window has already been started." });

    const category = STORY_CATEGORIES[Math.floor(Math.random() * STORY_CATEGORIES.length)];
    const tone = STORY_TONES[Math.floor(Math.random() * STORY_TONES.length)];
    const narrator = NARRATORS[Math.floor(Math.random() * NARRATORS.length)];
    const job = await createStory({ category, tone, narratorId: narrator.id, source: "automation" });
    jobId = job.id;
    await saveJob(job);
    const renderId = await startShortRender(job.id);
    return NextResponse.json({ ok: true, jobId: job.id, renderId, narrator: narrator.handle, message: "Story generated. Video render has started; the callback will queue it in Buffer when ready." });
  } catch (error) {
    if (jobId) {
      try { await updateJob(jobId, { status: "failed", error: error instanceof Error ? error.message : "Automation run failed." }); } catch { /* Keep the primary error. */ }
    }
    if (locked) {
      try { await releaseLock(windowKey); } catch { /* A short lock expiry also allows retry. */ }
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Automation run failed." }, { status: 502 });
  }
}
