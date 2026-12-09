import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.6.22.1", "192.168.124.2"],
  images: {
    remotePatterns: [
      // Bilibili CDN
      { protocol: "https", hostname: "i0.hdslb.com" },
      { protocol: "https", hostname: "i1.hdslb.com" },
      { protocol: "https", hostname: "i2.hdslb.com" },
      // Cloudflare R2
      { protocol: "https", hostname: "*.r2.dev" },
      // Vercel Blob (legacy)
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
