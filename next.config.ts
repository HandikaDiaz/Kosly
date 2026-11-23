import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/botkos-logo.png",
        destination: "/BotKos-Logo.png",
      },
    ]
  },
  async headers() {
    const publicSecurityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
    ]
    const secureHeaders = [
      { key: "Cache-Control", value: "no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ]
    return [
      { source: "/:path*", headers: publicSecurityHeaders },
      { source: "/ulasan/:path*", headers: secureHeaders },
      { source: "/penghuni/:path*", headers: secureHeaders },
      { source: "/rapor/:path*", headers: secureHeaders },
      { source: "/api/penghuni/:path*", headers: secureHeaders },
      { source: "/api/rapor/:path*", headers: secureHeaders },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.convex.cloud",
      },
    ],
  },
}

export default nextConfig
