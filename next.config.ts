import type { NextConfig } from "next";

// The marketing website lives at primemach.ng, so the app's front page sends visitors there.
// Set NEXT_PUBLIC_WEBSITE_URL to change it; set it to "off" to keep the app's own home page.
const websiteUrl = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "https://primemach.ng";

const nextConfig: NextConfig = {
  async redirects() {
    if (!websiteUrl || websiteUrl === "off") return [];
    return [{ source: "/", destination: websiteUrl, permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
