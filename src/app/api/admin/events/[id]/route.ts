import { Page } from "@/generated/prisma/enums";
import { canPage, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { toDate, toISODate } from "@/lib/dates";
import { ApiError, handle, ok, parseBody, qs, type IdCtx } from "@/lib/http";
import { assertCanOwn, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { eventInclude, serializeEvent } from "@/lib/serialize";
import { emptyCounts, registrationCounts } from "@/lib/stats";
import { checkEventRules, eventPatch } from "@/lib/validators";

export const dynamic = "force-dynamic";

async function loadEvent(id: string) {
  const e = await prisma.event.findUnique({ where: { id }, include: eventInclude });
  if (!e) throw new ApiError(404, "NOT_FOUND", "الحدث غير موجود");
  return e;
}

function need(user: Awaited<ReturnType<typeof requireUser>>, ...pages: Page[]) {
  if (!pages.some((p) => canPage(user, p))) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
}

export const GET = handle(async (req, ctx: IdCtx) => {
  const user = await requireUser(req);
  need(user, Page.EVENTS, Page.REQUESTS, Page.DASH);
  const e = await loadEvent((await ctx.params).id);
  if (!scopeAllows(user, rowOwner(e))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الحدث خارج نطاق صلاحياتك");
  const counts = await registrationCounts([e.id]);
  return ok({ ...serializeEvent(e), registrations: counts[e.id] ?? emptyCounts() });
});

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const user = await requireUser(req);
  const ex = await loadEvent((await ctx.params).id);
  if (!scopeAllows(user, rowOwner(ex))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الحدث خارج نطاق صلاحياتك");

  const p = await parseBody(req, eventPatch);
  // فتح/قفل التسجيل بس: مسموح لصفحة الأحداث أو صفحة الطلبات. باقي التعديلات لصفحة الأحداث.
  const onlyToggle = Object.keys(p).every((k) => k === "registrationOpen");
  if (onlyToggle) need(user, Page.EVENTS, Page.REQUESTS);
  else need(user, Page.EVENTS);

  const m = {
    startTime: p.startTime ?? ex.startTime,
    endTime: p.endTime ?? ex.endTime,
    mode: p.mode ?? ex.mode,
    teamMin: p.teamMin !== undefined ? p.teamMin : ex.teamMin,
    teamMax: p.teamMax !== undefined ? p.teamMax : ex.teamMax,
    capacity: p.capacity ?? ex.capacity,
  };
  if (m.mode === "INDIVIDUAL") {
    m.teamMin = null;
    m.teamMax = null;
  }
  checkEventRules({
    ...m,
    date: p.date ?? toISODate(ex.date),
    regEndDate: p.regEndDate !== undefined ? p.regEndDate : (ex.regEndDate ? toISODate(ex.regEndDate) : null),
  });

  // ما نسمحش بتعديل يبوّظ طلبات موجودة بالفعل
  const seats = ex._count.seats;
  if (m.capacity < seats) {
    throw new ApiError(409, "CAPACITY_BELOW_TAKEN", `المقاعد المحجوزة ${seats}، لا يمكن تقليل السعة عنها`);
  }
  const regs = await prisma.registration.findMany({
    where: { eventId: ex.id, status: { not: "REJECTED" } },
    select: { mode: true, _count: { select: { members: true } } },
  });
  if (m.mode === "INDIVIDUAL" && regs.some((r) => r.mode === "TEAM")) {
    throw new ApiError(409, "MODE_CONFLICT", "يوجد تسجيلات بفريق، لا يمكن تحويل الحدث إلى فردي");
  }
  if (m.mode === "TEAM" && regs.some((r) => r.mode === "INDIVIDUAL")) {
    throw new ApiError(409, "MODE_CONFLICT", "يوجد تسجيلات فردية، لا يمكن تحويل الحدث إلى فريق فقط");
  }
  if (m.mode !== "INDIVIDUAL" && regs.some((r) => r.mode === "TEAM" && (1 + r._count.members < m.teamMin! || 1 + r._count.members > m.teamMax!))) {
    throw new ApiError(409, "TEAM_LIMITS_CONFLICT", "حدود الفريق الجديدة لا تناسب فرق مسجلة بالفعل");
  }

  let owner = {};
  if (p.owner) {
    const o = await resolveOwner(p.owner);
    assertCanOwn(user, o);
    owner = o;
  }

  let newCategories = p.categories;
  let newCategory = p.category;
  if (newCategories && newCategories.length) {
    newCategory = newCategories[0];
  } else if (newCategory) {
    newCategories = [newCategory];
  }

  const e = await prisma.event.update({
    where: { id: ex.id },
    data: {
      title: p.title,
      category: newCategory,
      categories: newCategories,
      date: p.date ? toDate(p.date) : undefined,
      startTime: p.startTime,
      endTime: p.endTime,
      place: p.place,
      description: p.description,
      capacity: p.capacity,
      mode: p.mode,
      teamMin: m.teamMin,
      teamMax: m.teamMax,
      registrationOpen: p.registrationOpen,
      regEndDate: p.regEndDate !== undefined ? (p.regEndDate ? toDate(p.regEndDate) : null) : undefined,
      regEndTime: p.regEndTime !== undefined ? (p.regEndTime || null) : undefined,
      ...owner,
    },
    include: eventInclude,
  });
  await audit(prisma, user.id, onlyToggle ? (e.registrationOpen ? "OPEN_REGISTRATION" : "CLOSE_REGISTRATION") : "UPDATE", "Event", e.id);
  revalidatePublicData("events");
  const counts = await registrationCounts([e.id]);
  return ok({ ...serializeEvent(e), registrations: counts[e.id] ?? emptyCounts() });
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const user = await requireUser(req);
  need(user, Page.EVENTS);
  const ex = await loadEvent((await ctx.params).id);
  if (!scopeAllows(user, rowOwner(ex))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الحدث خارج نطاق صلاحياتك");

  const n = await prisma.registration.count({ where: { eventId: ex.id } });
  if (n > 0 && qs(req).get("force") !== "true") {
    throw new ApiError(409, "HAS_REGISTRATIONS", `يوجد ${n} طلب تسجيل في هذا الحدث. أضف ?force=true لحذفه مع طلباته`);
  }
  await prisma.event.delete({ where: { id: ex.id } });
  await audit(prisma, user.id, "DELETE", "Event", ex.id, { title: ex.title, registrations: n });
  revalidatePublicData("events");
  return ok({ deleted: true, registrationsDeleted: n });
});
