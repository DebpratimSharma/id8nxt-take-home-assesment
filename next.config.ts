import type { NextConfig } from "next";

const config: NextConfig = {
  // Support the numeric loopback URL as well as localhost in development.
  allowedDevOrigins: ["127.0.0.1"],
};

export default config;
