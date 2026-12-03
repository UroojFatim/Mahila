/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Serve images straight from source (e.g. /api/inventory/images/{id}, already 200)
    // instead of Vercel's Image Optimization, whose free quota is exhausted on this
    // account (402 OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED). Keeps product images visible.
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "localhost", pathname: "/api/inventory/images/**" },
      { protocol: "https", hostname: "mahila.com", pathname: "/api/inventory/images/**" },
    ],
  },
  async headers() {
    return [
      {
        // Allow the try-on page to be framed on any shop's site.
        source: "/embed/try",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
      {
        // The loader: short cache so fixes propagate; correct type.
        source: "/w.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
