// Per-process safeguard. A distributed gateway is required across instances.
const buckets = new Map<string, { until: number; count: number }>();
export function limited(req: Request, scope: string, max = 30) {
  const now = Date.now();
  const key =
    scope + ":" + (req.headers.get("x-vercel-forwarded-for") || "local");
  for (const [k, v] of buckets) if (v.until <= now) buckets.delete(k);
  const bucket = buckets.get(key) ?? { until: now + 60000, count: 0 };
  if (!buckets.has(key) && buckets.size >= 4096) return true;
  buckets.set(key, bucket);
  return ++bucket.count > max;
}
export async function body(req: Request, max: number) {
  if (Number(req.headers.get("content-length")) > max) return null;
  const stream = req.body?.getReader();
  if (!stream) return null;
  let total = 0,
    raw = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      total += value.length;
      if (total > max) {
        await stream.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  }
}
