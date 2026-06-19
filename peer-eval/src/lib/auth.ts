import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { createHash, timingSafeEqual } from "crypto";

const COOKIE_NAME = "admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET is not set or too short (min 16 chars).");
  }
  return new TextEncoder().encode(secret);
}

function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Verify admin login credentials against env configuration.
 * Supports either ADMIN_PASSWORD_HASH (sha256 hex) or ADMIN_PASSWORD (plain).
 */
export function verifyCredentials(email: string, password: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail || !constantTimeEqual(email.trim().toLowerCase(), adminEmail.toLowerCase())) {
    return false;
  }

  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (hash) {
    const given = createHash("sha256").update(password).digest("hex");
    return constantTimeEqual(given, hash);
  }

  const plain = process.env.ADMIN_PASSWORD;
  if (plain) {
    return constantTimeEqual(password, plain);
  }

  return false;
}

export interface SessionPayload {
  sub: string; // admin email
  role: "admin";
}

export async function createSession(email: string): Promise<void> {
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.role !== "admin" || !payload.sub) return null;
    return { sub: payload.sub as string, role: "admin" };
  } catch {
    return null;
  }
}

/**
 * Guard for API route handlers. Returns the session or null. Callers should
 * respond 401 when null.
 */
export async function requireAdmin(): Promise<SessionPayload | null> {
  return getSession();
}
