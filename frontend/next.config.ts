import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.syu.ac.kr",
      },
    ],
  },
};

export default nextConfig;
