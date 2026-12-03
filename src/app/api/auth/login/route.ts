import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, passwordMatches, SESSION_COOKIE } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const passwordConfigured = Boolean(process.env.STORYFORGE_ACCESS_PASSWORD);
  const secretConfigured = Boolean(process.env.STORYFORGE_SESSION_SECRET && process.env.STORYFORGE_SESSION_SECRET.length >= 32);
  if (!passwordConfigured || !secretConfigured) {
    return NextResponse.json({ error: "The app owner must configure STORYFORGE_ACCESS_PASSWORD and a 32+ character STORYFORGE_SESSION_SECRET first." }, { status: 503 });
  }
  let body: { password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.password !== "string" || body.password.length > 200 || !passwordMatches(body.password)) {
    return NextResponse.json({ error: "Incorrect access password." }, { status: 401 });
  }
  const session = createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: session.maxAge,
  });
  return response;
}
