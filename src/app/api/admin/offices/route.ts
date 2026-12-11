import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { officeInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

const counts = { select: { events: true, news: true, groups: true, scopes: true } } as const;

export const GET = handle(async (req) => {
  await requirePage(req, Page.OFFICES);
  const rows = await prisma.office.findMany({ orderBy: { name: "asc" }, include: { _count: counts } });
  return ok(rows.map((o) => ({ id: o.id, name: o.name, usage: o._count })));
});

export const POST = handle(async (req) => {
  const user = await requirePage(req, Page.OFFICES);
  const { name } = await parseBody(req, officeInput);
  if (await prisma.office.findUnique({ where: { name } })) throw new ApiError(409, "NAME_TAKEN", "اسم المكتب موجود بالفعل");
  const o = await prisma.office.create({ data: { name } });
  await audit(prisma, user.id, "CREATE", "Office", o.id, { name });
  revalidatePublicData("meta");
  return ok({ id: o.id, name: o.name }, 201);
});
