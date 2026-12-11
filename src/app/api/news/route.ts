import { getCachedNews } from "@/lib/cached-data";
import { handle, intParam, ok, qs } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const limit = intParam(qs(req).get("limit"), 20, 1, 100);
  const all = await getCachedNews(100);
  return ok(all.slice(0, limit));
});
