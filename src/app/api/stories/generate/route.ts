import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { STORY_CATEGORIES, STORY_TONES, NARRATORS } from "@/lib/narrators";
import { saveJob } from "@/lib/redis";
import { createStory } from "@/lib/story";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  let body: { category?: string; tone?: string; narratorId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const category = STORY_CATEGORIES.find((item) => item === body.category) || STORY_CATEGORIES[0];
  const tone = STORY_TONES.find((item) => item === body.tone) || STORY_TONES[0];
  const narratorId = NARRATORS.some((item) => item.id === body.narratorId) ? body.narratorId as string : NARRATORS[0].id;

  try {
    const job = await createStory({ category, tone, narratorId, source: "manual" });
    await saveJob(job);
    return NextResponse.json({ ok: true, job });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not generate the story." }, { status: 502 });
  }
}
