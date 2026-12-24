/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    // Chromium discovers its compressed runtime files at execution time.
    '/api/generate-pdf': ['./node_modules/@sparticuz/chromium/bin/*.br'],
  },
};

export default nextConfig;
