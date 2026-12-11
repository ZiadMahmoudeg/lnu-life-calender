import { z } from "zod";
import { GroupType, Page } from "@/generated/prisma/enums";
import { requireUser, canPage, type AuthUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, qs } from "@/lib/http";
import { assertCanOwn, ownerWhere, resolveOwner, rowOwner, scopeAllows } from "@/lib/perms";
import { serializeGroup, withOwner } from "@/lib/serialize";
import { groupInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

// الأندية محتاجة صفحة CLUBS أو MEMBERSHIPS، والأسر محتاجة صفحة FAMILIES أو MEMBERSHIPS
const typePage = { CLUB: Page.CLUBS, FAMILY: Page.FAMILIES } as const;
const allowedTypes = (u: AuthUser) =>
  (["CLUB", "FAMILY"] as const).filter(
    (t) => canPage(u, typePage[t]) || canPage(u, Page.MEMBERSHIPS),
  );

export const GET = handle(async (req) => {
  const user = await requireUser(req);
  let types = allowedTypes(user) as ("CLUB" | "FAMILY")[];
  if (!types.length) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
  const { type } = z.object({ type: z.enum(GroupType).optional() }).parse(Object.fromEntries(qs(req)));
  if (type) {
    if (!types.includes(type)) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
    types = [type];
  }
  const rows = await prisma.group.findMany({
    where: { type: { in: types } },
    include: { ...withOwner, _count: { select: { members: true } } },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  return ok(
    rows.map((r) => ({
      ...serializeGroup(r),
      canManage: scopeAllows(user, rowOwner(r)),
      memberCount: (r as unknown as { _count?: { members: number } })._count?.members ?? 0,
    })),
  );
});

export const POST = handle(async (req) => {
  const user = await requireUser(req);
  const d = await parseBody(req, groupInput);
  if (!canPage(user, typePage[d.type])) throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
  const owner = await resolveOwner(d.owner);
  assertCanOwn(user, owner);
  const g = await prisma.group.create({
    data: { type: d.type, name: d.name, head: d.head || null, description: d.description, ...owner, createdById: user.id },
    include: withOwner,
  });
  await audit(prisma, user.id, "CREATE", "Group", g.id, { name: g.name, type: g.type });
  revalidatePublicData("groups");
  return ok(serializeGroup(g), 201);
});
