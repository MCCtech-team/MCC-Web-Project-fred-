/** @type {import('next').NextConfig} */

// Headers applied to every response. The Content-Security-Policy is set in
// middleware.ts instead, because it carries a per-request nonce.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()"
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" }
];

// HSTS only in production. `NODE_ENV` is also "production" on a Vercel preview
// build, and pinning a preview hostname to HTTPS with preload is not intended;
// require a non-Vercel production deployment or VERCEL_ENV=production.
const isVercelNonProduction = Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== "production";
if (process.env.NODE_ENV === "production" && !isVercelNonProduction) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload"
  });
}

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders
      }
    ];
  }
};

export default nextConfig;
