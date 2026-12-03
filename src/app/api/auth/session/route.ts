import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const configured = Boolean(process.env.STORYFORGE_ACCESS_PASSWORD && process.env.STORYFORGE_SESSION_SECRET && process.env.STORYFORGE_SESSION_SECRET.length >= 32);
  return NextResponse.json({ configured, authenticated: configured && isAuthorized(request) });
}
