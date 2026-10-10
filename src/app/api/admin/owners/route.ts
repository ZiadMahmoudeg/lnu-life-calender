import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import { ownerOptions } from "@/lib/perms";

export const dynamic = "force-dynamic";

// الجهات اللي المستخدم يقدر ينشر باسمها (بتتحط في قائمة اختيار الجهة)
export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.EVENTS, Page.NEWS, Page.CLUBS, Page.FAMILIES);
  return ok(await ownerOptions(user));
});
