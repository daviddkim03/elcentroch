import type { Content } from "./content-model";

/**
 * What is published right now, read while building so the pre-rendered pages are as current as
 * the last deploy (and search engines see the pastor's words). The browser loads the latest.
 */
export async function publishedAtBuild(): Promise<Content> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return {};
  try {
    const res = await fetch(`${url}/rest/v1/rpc/site_content`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
    return res.ok ? ((await res.json()) ?? {}) : {};
  } catch {
    return {};
  }
}
