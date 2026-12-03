import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getBufferChannels } from "@/lib/buffer";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });

  let channelSelectionReady = false;
  if (process.env.BUFFER_API_KEY) {
    try {
      const youtubeChannels = (await getBufferChannels()).filter(
        (channel) => channel.service.toLowerCase() === "youtube" && !channel.isDisconnected
      );
      const configuredId = process.env.BUFFER_YOUTUBE_CHANNEL_ID;
      channelSelectionReady = configuredId
        ? youtubeChannels.some((channel) => channel.id === configuredId)
        : youtubeChannels.length === 1;
    } catch {
      channelSelectionReady = false;
    }
  }

  const checks = [
    { name: "OpenAI story key", ready: Boolean(process.env.OPENAI_API_KEY) },
    { name: "Shotstack video rendering key", ready: Boolean(process.env.SHOTSTACK_API_KEY) },
    { name: "Buffer API key", ready: Boolean(process.env.BUFFER_API_KEY) },
    { name: "Upstash job storage", ready: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) },
    { name: "Public application URL", ready: Boolean(process.env.STORYFORGE_PUBLIC_URL?.startsWith("https://")) },
    { name: "Shotstack callback secret", ready: Boolean(process.env.SHOTSTACK_WEBHOOK_SECRET && process.env.SHOTSTACK_WEBHOOK_SECRET.length >= 32) },
    { name: "Automation secret", ready: Boolean(process.env.STORYFORGE_AUTOMATION_SECRET && process.env.STORYFORGE_AUTOMATION_SECRET.length >= 32) },
    { name: "YouTube channel selection", ready: channelSelectionReady }
  ];

  return NextResponse.json({
    enabled: process.env.STORYFORGE_AUTOMATION_ENABLED === "true",
    ready: checks.every((item) => item.ready),
    checks,
    schedule: "08:00 and 20:00 Asia/Dhaka (GitHub Actions)",
    note: "If Buffer has exactly one connected YouTube channel, STORYFORGE selects it automatically. If there are multiple, set BUFFER_YOUTUBE_CHANNEL_ID."
  });
}
