import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => {
  const production = phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER;
  const vercelPreview = process.env.VERCEL_ENV === "preview";
  const deploymentHost = process.env.VERCEL_URL;
  const branchHost = process.env.VERCEL_BRANCH_URL;

  return {
    env: {
      NEXT_PUBLIC_APP_URL: vercelPreview && deploymentHost
        ? `https://${deploymentHost}`
        : process.env.NEXT_PUBLIC_APP_URL ?? "https://cyath.space",
      NEXT_PUBLIC_PREVIEW_ORIGIN: vercelPreview
        ? (deploymentHost && branchHost && deploymentHost !== branchHost ? `https://${branchHost}` : "")
        : production ? "https://cyath-space.vercel.app" : process.env.NEXT_PUBLIC_PREVIEW_ORIGIN ?? "",
    },
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
};

export default nextConfig;
