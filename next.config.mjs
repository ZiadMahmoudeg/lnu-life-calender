/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["exceljs"],
  async rewrites() {
    return [
      { source: "/index.html", destination: "/" },
      { source: "/calendar.html", destination: "/calendar" },
      { source: "/register.html", destination: "/register" },
      { source: "/join.html", destination: "/join" },
      { source: "/admin.html", destination: "/admin" },
    ];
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
