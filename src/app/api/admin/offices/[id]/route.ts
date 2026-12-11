import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { officeInput } from "@/lib/validators";

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.OFFICES);
  const { id } = await ctx.params;
  const { name } = await parseBody(req, officeInput);
  if (await prisma.office.findFirst({ where: { name, id: { not: id } } })) throw new ApiError(409, "NAME_TAKEN", "اسم المكتب موجود بالفعل");
  const o = await prisma.office.update({ where: { id }, data: { name } });
  await audit(prisma, user.id, "UPDATE", "Office", id, { name });
  revalidatePublicData("meta", "events", "news", "groups");
  return ok({ id: o.id, name: o.name });
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.OFFICES);
  const { id } = await ctx.params;
  const o = await prisma.office.findUnique({
    where: { id },
    include: { _count: { select: { events: true, news: true, groups: true, scopes: true } } },
  });
  if (!o) throw new ApiError(404, "NOT_FOUND", "المكتب غير موجود");
  const c = o._count;
  if (c.events + c.news + c.groups + c.scopes > 0) {
    throw new ApiError(409, "IN_USE", "المكتب مستخدم في أحداث أو أخبار أو أندية أو صلاحيات مستخدمين", c);
  }
  await prisma.office.delete({ where: { id } });
  await audit(prisma, user.id, "DELETE", "Office", id, { name: o.name });
  revalidatePublicData("meta");
  return ok({ deleted: true });
});
