import { requireUser, isGlobal } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError, handle, intParam, ok, qs } from "@/lib/http";

export const dynamic = "force-dynamic";

// رسائل "تواصل معنا": لليدر والليدر الثانوي فقط
export const GET = handle(async (req) => {
  const user = await requireUser(req);
  if (!isGlobal(user)) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
  const rows = await prisma.contactMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: intParam(qs(req).get("limit"), 100, 1, 500),
  });
  return ok(rows.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })));
});
