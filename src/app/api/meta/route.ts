import { getCachedMeta } from "@/lib/cached-data";
import { handle, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

// قوائم ثابتة وكليات وبرامج: الفرونت بيستخدمها في الفلاتر وفورم التسجيل
export const GET = handle(async () => {
  return ok(await getCachedMeta());
});
