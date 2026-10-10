import { prisma } from "@/lib/db";

export type RegCounts = { total: number; NEW: number; ACCEPTED: number; REJECTED: number };

// عدد طلبات كل حدث مقسمة بالحالة (جديد / مقبول / مرفوض)
export async function registrationCounts(eventIds: string[]) {
  const out: Record<string, RegCounts> = {};
  if (!eventIds.length) return out;
  const rows = await prisma.registration.groupBy({
    by: ["eventId", "status"],
    where: { eventId: { in: eventIds } },
    _count: { _all: true },
  });
  for (const r of rows) {
    const c = (out[r.eventId] ??= { total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 });
    c[r.status] = r._count._all;
    c.total += r._count._all;
  }
  return out;
}

export const emptyCounts = (): RegCounts => ({ total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 });
