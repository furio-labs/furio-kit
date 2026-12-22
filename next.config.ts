import type { NextConfig } from 'next'

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      // No plugins, no <base> hijacking, no form posts to other origins. Chromium
      // also applies form-action to redirects after a form POST, so login and
      // logout reach the identity provider through GET routes (/api/auth/*).
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
]

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  // Version-skew protection for multi-instance and rolling deploys: set
  // DEPLOYMENT_ID per release (e.g. the git SHA) and a client still running an
  // old build gets a full reload instead of failing calls to the new one.
  deploymentId: process.env.DEPLOYMENT_ID || undefined,
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
  allowedDevOrigins: ['localhost:3000', 'http://localhost:3000'],
}

export default nextConfig
