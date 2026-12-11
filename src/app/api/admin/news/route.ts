import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { handle, intParam, ok, parseBody, qs } from "@/lib/http";
import { assertCanOwn, ownerWhere, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { serializeNews, withOwner } from "@/lib/serialize";
import { newsInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.NEWS);
  const rows = await prisma.news.findMany({
    include: withOwner,
    orderBy: { createdAt: "desc" },
    take: intParam(qs(req).get("limit"), 100, 1, 300),
  });
  return ok(
    rows.map((r) => ({
      ...serializeNews(r),
      canManage: scopeAllows(user, rowOwner(r)),
    })),
  );
});

export const POST = handle(async (req) => {
  const user = await requirePage(req, Page.NEWS);
  const d = await parseBody(req, newsInput);
  const owner = await resolveOwner(d.owner);
  assertCanOwn(user, owner);
  const n = await prisma.news.create({
    data: { title: d.title, body: d.body, ...owner, createdById: user.id },
    include: withOwner,
  });
  await audit(prisma, user.id, "CREATE", "News", n.id, { title: n.title });
  revalidatePublicData("news");
  return ok(serializeNews(n), 201);
});
