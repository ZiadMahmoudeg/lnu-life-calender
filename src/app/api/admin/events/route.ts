import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { toDate } from "@/lib/dates";
import { ApiError, handle, intParam, ok, parseBody, qs } from "@/lib/http";
import { assertCanOwn, ownerWhere, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { eventInclude, serializeEvent } from "@/lib/serialize";
import { emptyCounts, registrationCounts } from "@/lib/stats";
import { checkEventRules, eventCreate } from "@/lib/validators";

export const dynamic = "force-dynamic";

// عرض جميع الأحداث لجميع المسؤولين للاطلاع، مع تحديد إمكانية التعديل/الحذف حسب النطاق
export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.EVENTS, Page.REQUESTS, Page.DASH);
  const rows = await prisma.event.findMany({
    include: eventInclude,
    orderBy: [{ date: "desc" }, { startTime: "asc" }],
    take: intParam(qs(req).get("limit"), 300, 1, 500),
  });
  const counts = await registrationCounts(rows.map((r) => r.id));
  return ok(
    rows.map((r) => ({
      ...serializeEvent(r),
      canManage: scopeAllows(user, rowOwner(r)),
      registrations: counts[r.id] ?? emptyCounts(),
    })),
  );
});

export const POST = handle(async (req) => {
  const user = await requirePage(req, Page.EVENTS);
  const d = await parseBody(req, eventCreate);

  const mode = d.mode ?? "INDIVIDUAL";
  const teamMin = mode === "INDIVIDUAL" ? null : (d.teamMin ?? null);
  const teamMax = mode === "INDIVIDUAL" ? null : (d.teamMax ?? null);
  checkEventRules({
    startTime: d.startTime,
    endTime: d.endTime,
    mode,
    teamMin,
    teamMax,
    date: d.date,
    regEndDate: d.regEndDate ?? null,
  });

  const owner = await resolveOwner(d.owner);
  assertCanOwn(user, owner);

  const catList = d.categories && d.categories.length ? d.categories : d.category ? [d.category] : [];
  const primaryCat = catList[0] ?? d.category;
  if (!primaryCat) throw new ApiError(400, "CATEGORY_REQUIRED", "اختر تصنيفاً واحداً على الأقل");

  const e = await prisma.event.create({
    data: {
      title: d.title,
      category: primaryCat,
      categories: catList,
      date: toDate(d.date),
      startTime: d.startTime,
      endTime: d.endTime,
      place: d.place,
      description: d.description,
      capacity: d.capacity,
      mode,
      teamMin,
      teamMax,
      registrationOpen: d.registrationOpen ?? true,
      regEndDate: d.regEndDate ? toDate(d.regEndDate) : null,
      regEndTime: d.regEndTime ?? null,
      ...owner,
      createdById: user.id,
    },
    include: eventInclude,
  });
  await audit(prisma, user.id, "CREATE", "Event", e.id, { title: e.title });
  revalidatePublicData("events");
  return ok({ ...serializeEvent(e), registrations: emptyCounts() }, 201);
});
