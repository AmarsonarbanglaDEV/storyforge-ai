import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  const checks = [
    { name: "OpenAI story key", ready: Boolean(process.env.OPENAI_API_KEY) },
    { name: "Shotstack video rendering key", ready: Boolean(process.env.SHOTSTACK_API_KEY) },
    { name: "Buffer API key", ready: Boolean(process.env.BUFFER_API_KEY) },
    { name: "Upstash job storage", ready: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) },
    { name: "Public application URL", ready: Boolean(process.env.STORYFORGE_PUBLIC_URL) },
    { name: "Shotstack callback secret", ready: Boolean(process.env.SHOTSTACK_WEBHOOK_SECRET && process.env.SHOTSTACK_WEBHOOK_SECRET.length >= 32) },
    { name: "Automation secret", ready: Boolean(process.env.STORYFORGE_AUTOMATION_SECRET && process.env.STORYFORGE_AUTOMATION_SECRET.length >= 32) },
    { name: "YouTube channel selection", ready: Boolean(process.env.BUFFER_YOUTUBE_CHANNEL_ID) }
  ];
  return NextResponse.json({
    enabled: process.env.STORYFORGE_AUTOMATION_ENABLED === "true",
    ready: checks.every((item) => item.ready),
    checks,
    schedule: "08:00 and 20:00 Asia/Dhaka (GitHub Actions)"
  });
}
