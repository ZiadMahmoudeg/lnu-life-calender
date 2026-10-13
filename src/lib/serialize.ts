import { fullName } from "@/lib/auth";
import { CATEGORY_META, CLOSED_MESSAGES } from "@/lib/constants";
import { nowCairoTime, todayCairo, toISODate } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";

// بيجيب الجهة المالكة + اللي نشر (عشان "تنظيم: ... — د. فلان" تتكتب تلقائياً)
export const withOwner = {
  ownerOffice: true,
  ownerCollege: true,
  ownerProgram: true,
  createdBy: { select: { title: true, name: true } },
} as const;

export const eventInclude = { ...withOwner, _count: { select: { seats: true } } } as const;

type Named = { id: string; name: string } | null;
type OwnerRel = { ownerOffice: Named; ownerCollege: Named; ownerProgram: Named };

export function ownerInfo(x: OwnerRel) {
  if (x.ownerProgram) {
    return {
      kind: "program" as const,
      id: x.ownerProgram.id,
      collegeId: x.ownerCollege?.id ?? null,
      name: `برنامج ${x.ownerProgram.name} - كلية ${x.ownerCollege?.name ?? ""}`,
    };
  }
  if (x.ownerCollege) return { kind: "college" as const, id: x.ownerCollege.id, name: `كلية ${x.ownerCollege.name}` };
  if (x.ownerOffice) return { kind: "office" as const, id: x.ownerOffice.id, name: x.ownerOffice.name };
  return { kind: null, id: null, name: "" };
}

export type EventRow = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

export function serializeEvent(e: EventRow) {
  const seatsTaken = e._count.seats;
  const seatsLeft = Math.max(0, e.capacity - seatsTaken);
  const date = toISODate(e.date);
  const regEndDate = e.regEndDate ? toISODate(e.regEndDate) : null;
  const regEndTime = e.regEndTime ?? null;
  const isDeadlinePassed = regEndDate
    ? regEndDate < todayCairo() || (regEndDate === todayCairo() && regEndTime ? nowCairoTime() > regEndTime : false)
    : false;
  const closedReason = date < todayCairo() ? "PAST" : isDeadlinePassed ? "DEADLINE_PASSED" : !e.registrationOpen ? "CLOSED" : seatsLeft < 1 ? "FULL" : null;
  const allCats = e.categories && e.categories.length ? e.categories : [e.category];
  return {
    id: e.id,
    title: e.title,
    category: e.category,
    categories: allCats,
    categoryLabel: allCats.map((c) => CATEGORY_META[c]?.label).filter(Boolean).join(" • "),
    categoryLabels: allCats.map((c) => CATEGORY_META[c]?.label).filter(Boolean),
    color: CATEGORY_META[e.category]?.color ?? "#0EA5E9",
    colors: allCats.map((c) => CATEGORY_META[c]?.color).filter(Boolean),
    date,
    startTime: e.startTime,
    endTime: e.endTime,
    place: e.place,
    description: e.description,
    capacity: e.capacity,
    seatsTaken,
    seatsLeft,
    mode: e.mode,
    teamMin: e.teamMin,
    teamMax: e.teamMax,
    registrationOpen: e.registrationOpen,
    regEndDate,
    regEndTime,
    canRegister: closedReason === null,
    closedReason,
    closedMessage: closedReason ? CLOSED_MESSAGES[closedReason] : null,
    organizer: ownerInfo(e),
    supervisor: fullName(e.createdBy),
  };
}

export type NewsRow = Prisma.NewsGetPayload<{ include: typeof withOwner }>;

export const serializeNews = (n: NewsRow) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  publishedAt: n.createdAt.toISOString(),
  organizer: ownerInfo(n),
  supervisor: fullName(n.createdBy),
});

export type GroupRow = Prisma.GroupGetPayload<{ include: typeof withOwner }>;

export const serializeGroup = (g: GroupRow) => ({
  id: g.id,
  type: g.type,
  name: g.name,
  head: g.head,
  description: g.description,
  organizer: ownerInfo(g),
  supervisor: fullName(g.createdBy),
});

export type RegRow = Prisma.RegistrationGetPayload<{ include: { members: true } }>;

export const serializeRegistration = (r: RegRow) => ({
  id: r.id,
  code: r.code,
  mode: r.mode,
  name: r.name,
  studentId: r.studentId,
  nationalId: r.nationalId ?? "",
  email: r.email,
  phone: r.phone,
  college: r.college,
  year: r.year,
  teamName: r.teamName,
  note: r.note,
  status: r.status,
  participants: 1 + r.members.length,
  members: r.members.map((m) => ({ name: m.name, studentId: m.studentId })),
  createdAt: r.createdAt.toISOString(),
});

export const collegeInclude = {
  programs: { orderBy: { name: "asc" } },
  _count: { select: { events: true, news: true, groups: true, scopes: true } },
} as const;

export type CollegeRow = Prisma.CollegeGetPayload<{ include: typeof collegeInclude }>;

export const serializeCollege = (c: CollegeRow) => ({
  id: c.id,
  name: c.name,
  programs: c.programs.map((p) => ({ id: p.id, name: p.name })),
  usage: c._count,
});

