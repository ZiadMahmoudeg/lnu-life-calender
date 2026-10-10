import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { handle, intParam, ok, qs } from "@/lib/http";
import { fullName } from "@/lib/auth";

export const dynamic = "force-dynamic";

const query = z.object({ entity: z.string().max(40).optional(), userId: z.string().max(40).optional() });

// سجل العمليات: الليدر فقط (صفحة USERS مقفولة لغيره)
export const GET = handle(async (req) => {
  await requirePage(req, Page.USERS);
  const p = qs(req);
  const f = query.parse(Object.fromEntries(p));
  const where: Prisma.AuditLogWhereInput = {};
  if (f.entity) where.entity = f.entity;
  if (f.userId) where.userId = f.userId;
  const limit = intParam(p.get("limit"), 50, 1, 200);
  const offset = intParam(p.get("offset"), 0, 0, 100000);
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { title: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return ok(
    rows.map((r) => ({
      id: r.id,
      action: r.action,
      entity: r.entity,
      entityId: r.entityId,
      meta: r.meta,
      by: r.user ? fullName(r.user) : null,
      at: r.createdAt.toISOString(),
    })),
    200,
    { total, limit, offset },
  );
});
