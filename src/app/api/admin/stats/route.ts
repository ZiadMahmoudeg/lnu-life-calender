import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayCairo, toDate } from "@/lib/dates";
import { handle, ok } from "@/lib/http";
import { ownerWhere } from "@/lib/perms";
import { eventInclude, serializeEvent, serializeRegistration } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// أرقام لوحة المؤشرات، محصورة على نطاق المستخدم
export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.DASH);
  const w = ownerWhere(user);
  const today = toDate(todayCairo());

  const [events, upcoming, news, clubs, families, byStatus, seatsTaken, top, latest] = await Promise.all([
    prisma.event.count({ where: w }),
    prisma.event.count({ where: { AND: [w, { date: { gte: today } }] } }),
    prisma.news.count({ where: w }),
    prisma.group.count({ where: { AND: [w, { type: "CLUB" }] } }),
    prisma.group.count({ where: { AND: [w, { type: "FAMILY" }] } }),
    prisma.registration.groupBy({ by: ["status"], where: { event: w }, _count: { _all: true } }),
    prisma.seat.count({ where: { event: w } }),
    prisma.event.findMany({
      where: { AND: [w, { date: { gte: today } }] },
      include: eventInclude,
      orderBy: { seats: { _count: "desc" } },
      take: 5,
    }),
    prisma.registration.findMany({
      where: { event: w },
      include: { members: true, event: { select: { id: true, title: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const reg = { total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 };
  for (const r of byStatus) {
    reg[r.status] = r._count._all;
    reg.total += r._count._all;
  }
  return ok({
    events: { total: events, upcoming },
    news,
    groups: { clubs, families },
    registrations: reg,
    seatsTaken,
    topEvents: top.map(serializeEvent),
    latestRegistrations: latest.map((r) => ({ ...serializeRegistration(r), event: r.event })),
  });
});
