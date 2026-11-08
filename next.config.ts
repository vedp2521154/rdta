import type { NextConfig } from "next";
import { validateSupabasePublicConfig } from "./src/lib/supabase/config-validation.ts";

// Reject unsafe public configuration before Next.js can embed it in browser code.
// Missing configuration remains supported for the development foundation.
const supabaseConfig = validateSupabasePublicConfig(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
if (supabaseConfig.status === "invalid") {
  throw new Error(`Invalid Supabase public configuration (${supabaseConfig.issues.join(", ")}). Use the project API origin and publishable key; never a secret/service-role key.`);
}

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
