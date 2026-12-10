import "server-only";

import { createClient } from "@supabase/supabase-js";

function keyMatchesProject(key: string, url: string) {
  const [, payload, signature] = key.split(".");
  if (!payload || !signature) return true;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims.role === "service_role" &&
      (!claims.ref || new URL(url).hostname.split(".")[0] === claims.ref);
  } catch {
    return false;
  }
}

export function getAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Review storage is unavailable.");
  const key = [process.env.CYATH_SUPABASE_SERVICE_ROLE_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY]
    .find((candidate) => candidate && keyMatchesProject(candidate, url));
  if (!key) throw new Error("Review storage is unavailable.");

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
