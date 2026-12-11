import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { assertCanOwn, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { serializeNews, withOwner } from "@/lib/serialize";
import { newsPatch } from "@/lib/validators";

async function load(req: Request, id: string) {
  const user = await requirePage(req, Page.NEWS);
  const n = await prisma.news.findUnique({ where: { id }, include: withOwner });
  if (!n) throw new ApiError(404, "NOT_FOUND", "الخبر غير موجود");
  if (!scopeAllows(user, rowOwner(n))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الخبر خارج نطاق صلاحياتك");
  return { user, n };
}

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const { user, n } = await load(req, (await ctx.params).id);
  const p = await parseBody(req, newsPatch);
  let owner = {};
  if (p.owner) {
    const o = await resolveOwner(p.owner);
    assertCanOwn(user, o);
    owner = o;
  }
  const updated = await prisma.news.update({
    where: { id: n.id },
    data: { title: p.title, body: p.body, ...owner },
    include: withOwner,
  });
  await audit(prisma, user.id, "UPDATE", "News", n.id);
  revalidatePublicData("news");
  return ok(serializeNews(updated));
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const { user, n } = await load(req, (await ctx.params).id);
  await prisma.news.delete({ where: { id: n.id } });
  await audit(prisma, user.id, "DELETE", "News", n.id, { title: n.title });
  revalidatePublicData("news");
  return ok({ deleted: true });
});
