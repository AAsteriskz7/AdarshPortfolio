import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old site had /blog, /bus, /cs, /design and /google pages. Links to them may still be out
  // there (resumes, applications, messages), so they land somewhere real instead of a 404.
  // Temporary redirects, so any of them can come back as a page later.
  async redirects() {
    return [
      { source: "/blog", destination: "/writing", permanent: false },
      { source: "/bus", destination: "/", permanent: false },
      { source: "/cs/:path*", destination: "/", permanent: false },
      { source: "/design", destination: "/", permanent: false },
      { source: "/google/:path*", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
