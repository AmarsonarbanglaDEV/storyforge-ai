import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getBufferChannels } from "@/lib/buffer";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE AI first." }, { status: 401 });
  if (!process.env.BUFFER_API_KEY) return NextResponse.json({ connected: false, configured: false, channels: [], message: "Add BUFFER_API_KEY to your hosting environment variables." });
  try {
    const channels = await getBufferChannels();
    return NextResponse.json({ connected: true, configured: true, channels });
  } catch (error) {
    return NextResponse.json({ connected: false, configured: true, channels: [], error: error instanceof Error ? error.message : "Could not contact Buffer." }, { status: 502 });
  }
}
