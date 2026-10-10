import { prisma } from "@/lib/db";
import { handle, ok } from "@/lib/http";
import { CATEGORY_META, PARTICIPATION_LABEL, YEARS } from "@/lib/constants";

export const dynamic = "force-dynamic";

// قوائم ثابتة وكليات وبرامج: الفرونت بيستخدمها في الفلاتر وفورم التسجيل
export const GET = handle(async () => {
  const colleges = await prisma.college.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, programs: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
  });
  return ok({
    categories: Object.entries(CATEGORY_META).map(([key, v]) => ({ key, ...v })),
    participation: Object.entries(PARTICIPATION_LABEL).map(([key, label]) => ({ key, label })),
    years: YEARS,
    colleges,
  });
});
