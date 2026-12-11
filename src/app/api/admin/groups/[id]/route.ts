import { canPage, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { assertCanOwn, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { serializeGroup, withOwner } from "@/lib/serialize";
import { groupPatch } from "@/lib/validators";
import { Page } from "@/generated/prisma/enums";

const typePage = { CLUB: Page.CLUBS, FAMILY: Page.FAMILIES } as const;

async function load(req: Request, id: string) {
  const user = await requireUser(req);
  const g = await prisma.group.findUnique({ where: { id }, include: withOwner });
  if (!g) throw new ApiError(404, "NOT_FOUND", "العنصر غير موجود");
  if (!canPage(user, typePage[g.type])) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
  if (!scopeAllows(user, rowOwner(g))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا العنصر خارج نطاق صلاحياتك");
  return { user, g };
}

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const { user, g } = await load(req, (await ctx.params).id);
  const p = await parseBody(req, groupPatch);
  if (p.type && p.type !== g.type) throw new ApiError(400, "TYPE_LOCKED", "لا يمكن تغيير نوع النادي/الأسرة");
  let owner = {};
  if (p.owner) {
    const o = await resolveOwner(p.owner);
    assertCanOwn(user, o);
    owner = o;
  }
  const updated = await prisma.group.update({
    where: { id: g.id },
    data: { name: p.name, head: p.head === undefined ? undefined : p.head || null, description: p.description, ...owner },
    include: withOwner,
  });
  await audit(prisma, user.id, "UPDATE", "Group", g.id);
  revalidatePublicData("groups");
  return ok(serializeGroup(updated));
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const { user, g } = await load(req, (await ctx.params).id);
  await prisma.group.delete({ where: { id: g.id } });
  await audit(prisma, user.id, "DELETE", "Group", g.id, { name: g.name });
  revalidatePublicData("groups");
  return ok({ deleted: true });
});
