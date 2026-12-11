import { unstable_cache, revalidateTag, revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { CATEGORY_META, PARTICIPATION_LABEL, YEARS } from "@/lib/constants";
import {
  eventInclude,
  serializeEvent,
  withOwner,
  serializeNews,
  serializeGroup,
} from "@/lib/serialize";

export type PublicCacheTag = "events" | "news" | "groups" | "meta";

export const getCachedEvents = unstable_cache(
  async () => {
    const rows = await prisma.event.findMany({
      include: eventInclude,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 500,
    });
    return rows.map(serializeEvent);
  },
  ["public-events-v1"],
  { tags: ["events"], revalidate: 60 },
);

export const getCachedNews = unstable_cache(
  async (limit = 10) => {
    const rows = await prisma.news.findMany({
      include: withOwner,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return rows.map(serializeNews);
  },
  ["public-news-v1"],
  { tags: ["news"], revalidate: 60 },
);

export const getCachedGroups = unstable_cache(
  async () => {
    const rows = await prisma.group.findMany({
      include: withOwner,
      orderBy: { name: "asc" },
      take: 500,
    });
    return rows.map(serializeGroup);
  },
  ["public-groups-v1"],
  { tags: ["groups"], revalidate: 60 },
);

export const getCachedMeta = unstable_cache(
  async () => {
    const colleges = await prisma.college.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        programs: { orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    });
    return {
      categories: Object.entries(CATEGORY_META).map(([key, v]) => ({ key, ...v })),
      participation: Object.entries(PARTICIPATION_LABEL).map(([key, label]) => ({ key, label })),
      years: YEARS,
      colleges,
    };
  },
  ["public-meta-v1"],
  { tags: ["meta"], revalidate: 300 },
);

/**
 * مسح الكاش المرتبط بعد أي إضافة أو تعديل أو حذف أو تسجيل جديد
 */
export function revalidatePublicData(...tags: PublicCacheTag[]) {
  try {
    for (const t of tags) {
      revalidateTag(t, { expire: 0 });
    }
    if (tags.includes("events") || tags.includes("news") || tags.includes("groups")) {
      revalidatePath("/");
    }
    if (tags.includes("events") || tags.includes("meta")) {
      revalidatePath("/calendar");
      revalidatePath("/register");
    }
    if (tags.includes("groups") || tags.includes("meta")) {
      revalidatePath("/join");
    }
  } catch {
    // Ignore outside Next.js request lifecycle (e.g. CLI scripts)
  }
}
