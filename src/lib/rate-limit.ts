import { ApiError } from "./http";

// ذاكرة السيرفر نفسه: كافية للتطوير. على Vercel (serverless) كل instance له ذاكرته،
// فللحماية الكاملة استخدم Upstash Redis أو Vercel Firewall لاحقاً.
const hits = new Map<string, number[]>();

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

export function rateLimit(req: Request, bucket: string, limit: number, windowMs: number, extra = "") {
  if (process.env.RATE_LIMIT_DISABLED === "1") return;
  const key = `${bucket}:${clientIp(req)}:${extra}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new ApiError(429, "TOO_MANY_REQUESTS", "محاولات كتير، استنى شوية وحاول تاني");
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
}
