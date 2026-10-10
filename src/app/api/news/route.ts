import { prisma } from "@/lib/db";
import { handle, intParam, ok, qs } from "@/lib/http";
import { serializeNews, withOwner } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const rows = await prisma.news.findMany({
    include: withOwner,
    orderBy: { createdAt: "desc" },
    take: intParam(qs(req).get("limit"), 20, 1, 100),
  });
  return ok(rows.map(serializeNews));
});
