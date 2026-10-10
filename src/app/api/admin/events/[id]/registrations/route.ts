import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Page, RegStatus } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, qs, type IdCtx } from "@/lib/http";
import { rowOwner, scopeAllows } from "@/lib/perms";
import { eventInclude, serializeEvent, serializeRegistration } from "@/lib/serialize";
import { emptyCounts, registrationCounts } from "@/lib/stats";

export const dynamic = "force-dynamic";

const query = z.object({
  status: z.enum(RegStatus).optional(),
  q: z.string().trim().max(100).optional(),
});

// المسجلين في حدث معين (هو اللي بيظهر لما الأدمن يفتح الحدث)
export const GET = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.REQUESTS);
  const { id } = await ctx.params;
  const event = await prisma.event.findUnique({ where: { id }, include: eventInclude });
  if (!event) throw new ApiError(404, "NOT_FOUND", "الحدث غير موجود");
  if (!scopeAllows(user, rowOwner(event))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الحدث خارج نطاق صلاحياتك");

  const f = query.parse(Object.fromEntries(qs(req)));
  const where: Prisma.RegistrationWhereInput = { eventId: id };
  if (f.status) where.status = f.status;
  if (f.q) {
    where.OR = [
      { name: { contains: f.q, mode: "insensitive" } },
      { studentId: { contains: f.q } },
      { code: { contains: f.q, mode: "insensitive" } },
      { members: { some: { studentId: { contains: f.q } } } },
    ];
  }
  const rows = await prisma.registration.findMany({
    where,
    include: { members: true },
    orderBy: { createdAt: "asc" },
    take: 2000,
  });
  const counts = await registrationCounts([id]);
  return ok({
    event: { ...serializeEvent(event), registrations: counts[id] ?? emptyCounts() },
    registrations: rows.map(serializeRegistration),
  });
});
