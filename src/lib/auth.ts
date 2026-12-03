import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const COOKIE_NAME = "storyforge_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.STORYFORGE_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("STORYFORGE_SESSION_SECRET must contain at least 32 characters.");
  return value;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function passwordMatches(candidate: string) {
  const configured = process.env.STORYFORGE_ACCESS_PASSWORD;
  if (!configured) return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(configured).digest();
  return timingSafeEqual(a, b);
}

export function createSessionToken() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = String(expiresAt);
  return { token: payload + "." + signature(payload), maxAge: SESSION_SECONDS };
}

export function isAuthorized(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) return false;
    const [payload, supplied] = token.split(".");
    if (!payload || !supplied || Number(payload) <= Math.floor(Date.now() / 1000)) return false;
    const expected = signature(payload);
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export const SESSION_COOKIE = COOKIE_NAME;
