import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { collegeInclude, serializeCollege } from "@/lib/serialize";
import { normCollege } from "@/lib/users";
import { collegeInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await requirePage(req, Page.COLLEGES);
  const rows = await prisma.college.findMany({ orderBy: { name: "asc" }, include: collegeInclude });
  return ok(rows.map(serializeCollege));
});

export const POST = handle(async (req) => {
  const user = await requirePage(req, Page.COLLEGES);
  const d = await parseBody(req, collegeInput);
  const names = [...new Set((d.programs ?? []).map((s) => s.trim()).filter(Boolean))];
  const name = normCollege(d.name);
  if (!name) throw new ApiError(400, "VALIDATION_ERROR", "اكتب اسم الكلية");
  if (await prisma.college.findUnique({ where: { name } })) throw new ApiError(409, "NAME_TAKEN", "اسم الكلية موجود بالفعل");
  const c = await prisma.college.create({
    data: { name, programs: { create: names.map((name) => ({ name })) } },
    include: collegeInclude,
  });
  await audit(prisma, user.id, "CREATE", "College", c.id, { name: c.name });
  revalidatePublicData("meta");
  return ok(serializeCollege(c), 201);
});
