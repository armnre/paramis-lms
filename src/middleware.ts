import { NextRequest, NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defense-in-depth for the cookie-authenticated API.
 * SameSite=Lax cookies are the primary control; this middleware additionally
 * rejects cross-origin mutating requests whose Origin/Referer host does not
 * match the request Host. Requests without Origin/Referer (same-origin
 * navigations, curl, server-to-server) are allowed through.
 */
export function middleware(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith("/api/v1/")) {
    return NextResponse.next();
  }
  if (!MUTATING_METHODS.has(req.method)) {
    return NextResponse.next();
  }

  const host = req.headers.get("host");
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  const check = (value: string | null): boolean => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return !host || url.host === host;
    } catch {
      return false;
    }
  };

  if (!check(origin) || !check(referer)) {
    return NextResponse.json(
      { error: "درخواست از مبدأ نامعتبر رد شد (CSRF protection)." },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
