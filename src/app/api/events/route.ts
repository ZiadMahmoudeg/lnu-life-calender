import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Category } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { handle, intParam, ok, qs } from "@/lib/http";
import { todayCairo, toDate } from "@/lib/dates";
import { eventInclude, serializeEvent } from "@/lib/serialize";
import { dateStr } from "@/lib/validators";

export const dynamic = "force-dynamic";

const query = z.object({
  from: dateStr.optional(),
  to: dateStr.optional(),
  category: z.enum(Category).optional(),
  mode: z.enum(["INDIVIDUAL", "TEAM"]).optional(),
  q: z.string().trim().max(100).optional(),
  upcoming: z.enum(["1", "0"]).optional(),
});

export const GET = handle(async (req) => {
  const p = qs(req);
  const f = query.parse(Object.fromEntries(p));

  const where: Prisma.EventWhereInput = {};
  const date: { gte?: Date; lte?: Date } = {};
  if (f.upcoming === "1") date.gte = toDate(todayCairo());
  if (f.from) date.gte = toDate(f.from);
  if (f.to) date.lte = toDate(f.to);
  if (date.gte || date.lte) where.date = date;
  if (f.category) {
    where.OR = [
      { category: f.category },
      { categories: { has: f.category } },
    ];
  }
  // فلتر "فردي" بيشمل الأحداث اللي بتقبل الاثنين، وكذلك "فريق"
  if (f.mode) where.mode = { in: [f.mode, "BOTH"] };
  if (f.q) {
    where.OR = [
      { title: { contains: f.q, mode: "insensitive" } },
      { place: { contains: f.q, mode: "insensitive" } },
      { description: { contains: f.q, mode: "insensitive" } },
    ];
  }

  const rows = await prisma.event.findMany({
    where,
    include: eventInclude,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    take: intParam(p.get("limit"), 500, 1, 1000),
  });
  return ok(rows.map(serializeEvent));
});
