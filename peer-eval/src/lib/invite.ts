import { NextRequest } from "next/server";

/**
 * Build an absolute invite URL for a raw token. Prefers NEXT_PUBLIC_APP_URL,
 * falling back to the request's forwarded host/proto.
 */
export function inviteUrl(req: NextRequest, token: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return `${configured}/evaluate/${token}`;

  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("host") ?? "localhost:3000";
  return `${proto}://${host}/evaluate/${token}`;
}
