/** @type {import('next').NextConfig} */
const nextConfig = {
  // Transpila packages do monorepo
  transpilePackages: ["@aprovavideo/shared-types"],

  images: {
    remotePatterns: [
      // Thumbnails do CloudFront
      {
        protocol: "https",
        hostname: "*.cloudfront.net",
      },
      // Avatares do Google
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      // MinIO local (dev)
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
      },
    ],
  },

  // Headers de segurança
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ]
  },

  // Rewrites para API (desenvolvimento)
  async rewrites() {
    if (process.env.NODE_ENV === "development") {
      return [
        {
          source: "/api/v1/:path*",
          destination: `${process.env.NEXT_PUBLIC_API_URL}/api/v1/:path*`,
        },
      ]
    }
    return []
  },

  experimental: {
    // Otimizações de bundle
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
  },
}

module.exports = nextConfig
