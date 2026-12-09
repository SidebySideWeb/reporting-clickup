/** Optional Vercel KV for playbook team progress. No-op when unset. */

export function kvEnabled() {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

async function kvFetch(path: string, init?: RequestInit) {
  const base = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!base || !token) return null;
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const data = await kvFetch(`/get/${encodeURIComponent(key)}`);
  if (!data || data.result === null || data.result === undefined) return null;
  try {
    return typeof data.result === "string" ? (JSON.parse(data.result) as T) : (data.result as T);
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: unknown) {
  await kvFetch(`/set/${encodeURIComponent(key)}`, {
    method: "POST",
    body: JSON.stringify(value),
  });
}

export async function kvKeys(prefix: string): Promise<string[]> {
  // ponytail: SCAN via REST; fine while Head PM count stays small
  const data = await kvFetch(`/keys/${encodeURIComponent(prefix)}*`);
  if (!data || !Array.isArray(data.result)) return [];
  return data.result as string[];
}
