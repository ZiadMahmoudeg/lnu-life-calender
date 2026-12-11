import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { rowOwner, scopeAllows } from "@/lib/perms";
import { setRegistrationStatus } from "@/lib/registration";
import { serializeRegistration } from "@/lib/serialize";
import { statusInput } from "@/lib/validators";

async function loadForUser(req: Request, id: string) {
  const user = await requirePage(req, Page.REQUESTS);
  const reg = await prisma.registration.findUnique({ where: { id }, include: { event: true } });
  if (!reg) throw new ApiError(404, "NOT_FOUND", "الطلب غير موجود");
  if (!scopeAllows(user, rowOwner(reg.event))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الطلب خارج نطاق صلاحياتك");
  return { user, reg };
}

// قبول / رفض / إرجاع لجديد
export const PATCH = handle(async (req, ctx: IdCtx) => {
  const { id } = await ctx.params;
  const { user, reg } = await loadForUser(req, id);
  const { status } = await parseBody(req, statusInput);
  const updated = await setRegistrationStatus(reg.id, status);
  await audit(prisma, user.id, "SET_STATUS", "Registration", reg.id, { from: reg.status, to: status });
  revalidatePublicData("events");
  return ok(serializeRegistration(updated));
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const { id } = await ctx.params;
  const { user, reg } = await loadForUser(req, id);
  await prisma.registration.delete({ where: { id: reg.id } }); // المقاعد بتتحذف معاه
  await audit(prisma, user.id, "DELETE", "Registration", reg.id, { code: reg.code });
  revalidatePublicData("events");
  return ok({ deleted: true });
});
