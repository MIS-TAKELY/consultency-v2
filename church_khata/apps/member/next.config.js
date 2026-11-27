/** @type {import('next').NextConfig} */
const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4005").replace(/\/+$/, "");

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@church-khata/ui", "@church-khata/db", "@church-khata/message"],
  allowedDevOrigins: [
    "localhost",
    "member.localhost",
    "head.localhost",
    "grace.localhost",
    "ktm.localhost",
    "lalitpur.localhost",
    "pokhara.localhost",
    "bhaktapur.localhost",
    "sachin.localhost",
  ],
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiUrl}/api/v1/:path*`,
      },
      {
        source: "/api/auth/:path*",
        destination: `${apiUrl}/api/auth/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
