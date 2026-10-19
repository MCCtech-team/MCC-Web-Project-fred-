import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Per-request Content-Security-Policy.
 *
 * A nonce is generated here and attached to both the request (so Next applies
 * it to the framework's own script tags) and the response. `strict-dynamic`
 * lets those scripts load their chunks without listing every build asset.
 *
 * Development needs two relaxations that production must not have:
 *   'unsafe-eval'  -- React Refresh evaluates code strings
 *   ws:            -- the hot-reload websocket
 *
 * Styles use 'unsafe-inline' because Framer Motion writes `style` attributes at
 * runtime; there are no inline <script> tags in the application.
 */
export function middleware(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https:${isDev ? " ws: wss:" : ""}`,
    "media-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"])
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next reads the nonce from the CSP request header and stamps it on its own
  // script tags. Without this the framework's scripts would be blocked.
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Exclude built assets and known static file types only. The previous
    // pattern excluded *anything* whose last segment contained a dot, which
    // also excluded `/forms/<token.with.dot>` and the `.csv`/`.xlsx` export
    // routes from the CSP. Match on a fixed extension list instead.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|otf)$).*)"
  ]
};
