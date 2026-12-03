import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "storyforge_session";

async function validSession(token: string | undefined): Promise<boolean> {
  const secret = process.env.STORYFORGE_SESSION_SECRET;
  if (!token || !secret || secret.length < 32) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, suppliedSignature] = parts;
  if (!/^\d+$/.test(payload) || Number(payload) <= Math.floor(Date.now() / 1000)) return false;

  try {
    const signatureBytes = Uint8Array.from(
      atob(suppliedSignature.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - suppliedSignature.length % 4) % 4)),
      (character) => character.charCodeAt(0),
    );
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify("HMAC", key, signatureBytes, new TextEncoder().encode(payload));
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Authentication endpoints and the sign-in page must stay reachable.
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  const authenticated = await validSession(request.cookies.get(COOKIE_NAME)?.value);
  if (authenticated) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    const configured = Boolean(
      process.env.STORYFORGE_ACCESS_PASSWORD &&
      process.env.STORYFORGE_SESSION_SECRET &&
      process.env.STORYFORGE_SESSION_SECRET.length >= 32,
    );
    return NextResponse.json(
      { error: configured ? "Sign in to continue." : "STORYFORGE sign-in is not configured by the app owner." },
      { status: configured ? 401 : 503 },
    );
  }

  const signInUrl = request.nextUrl.clone();
  signInUrl.pathname = "/login";
  signInUrl.search = "";
  return NextResponse.redirect(signInUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
