/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
    serverExternalPackages: ["exceljs"],
  // الفرونت (HTML/CSS/JS) هتحطه في فولدر public وهيتخدم من نفس الدومين
  async rewrites() {
    return [{ source: "/", destination: "/index.html" }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/api/(.*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};
export default nextConfig;