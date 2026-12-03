import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { listRecentJobs } from "@/lib/redis";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  try {
    const jobs = await listRecentJobs(50);
    const queued = jobs.filter((job) => job.status === "queued").length;
    const rendering = jobs.filter((job) => job.status === "rendering").length;
    const failed = jobs.filter((job) => job.status === "failed").length;
    const scores = jobs.map((job) => job.story.seoScore).filter((score) => Number.isFinite(score));
    const averageSeoScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
    return NextResponse.json({
      ok: true,
      totals: { generated: jobs.length, queued, rendering, failed, averageSeoScore },
      recent: jobs.slice(0, 10).map((job) => ({
        id: job.id, title: job.story.title, narrator: job.story.narrator.handle,
        status: job.status, seoScore: job.story.seoScore, createdAt: job.createdAt,
        videoUrl: job.videoUrl || null, error: job.error || null
      })),
      note: "These are production and metadata-quality metrics. Actual YouTube views, retention and CTR require a separate YouTube Analytics OAuth connection."
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not calculate channel progress." }, { status: 503 });
  }
}
