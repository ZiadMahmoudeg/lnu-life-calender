import { prisma } from "@/lib/db";
import { ApiError, handle, ok, type IdCtx } from "@/lib/http";
import { eventInclude, serializeEvent } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req, ctx: IdCtx) => {
  const { id } = await ctx.params;
  const e = await prisma.event.findUnique({ where: { id }, include: eventInclude });
  if (!e) throw new ApiError(404, "NOT_FOUND", "الحدث غير موجود");
  return ok(serializeEvent(e));
});
