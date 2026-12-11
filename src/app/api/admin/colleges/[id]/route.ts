import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { revalidatePublicData } from "@/lib/cached-data";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { collegeInclude, serializeCollege } from "@/lib/serialize";
import { normCollege } from "@/lib/users";
import { collegePatch } from "@/lib/validators";

const programUsed = async (id: string) =>
  (
    await Promise.all([
      prisma.event.count({ where: { ownerProgramId: id } }),
      prisma.news.count({ where: { ownerProgramId: id } }),
      prisma.group.count({ where: { ownerProgramId: id } }),
      prisma.userScope.count({ where: { programId: id } }),
    ])
  ).reduce((a, b) => a + b, 0) > 0;

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.COLLEGES);
  const { id } = await ctx.params;
  const ex = await prisma.college.findUnique({ where: { id }, include: { programs: true } });
  if (!ex) throw new ApiError(404, "NOT_FOUND", "الكلية غير موجودة");
  const p = await parseBody(req, collegePatch);
  const newName = p.name ? normCollege(p.name) : undefined;
  if (newName && (await prisma.college.findFirst({ where: { name: newName, id: { not: id } } }))) {
    throw new ApiError(409, "NAME_TAKEN", "اسم الكلية موجود بالفعل");
  }

  // مزامنة البرامج بالاسم: الموجود بيفضل بنفس الـ id، والجديد بيتضاف، والمحذوف مسموح بس لو مش مستخدم
  let toDelete: string[] = [];
  let toCreate: string[] = [];
  if (p.programs) {
    const names = [...new Set(p.programs.map((s) => s.trim()).filter(Boolean))];
    const removed = ex.programs.filter((x) => !names.includes(x.name));
    const blocked: string[] = [];
    for (const r of removed) if (await programUsed(r.id)) blocked.push(r.name);
    if (blocked.length) {
      throw new ApiError(409, "PROGRAM_IN_USE", `لا يمكن حذف برامج مستخدمة: ${blocked.join("، ")}`, { programs: blocked });
    }
    toDelete = removed.map((r) => r.id);
    toCreate = names.filter((n) => !ex.programs.some((x) => x.name === n));
  }

  const c = await prisma.$transaction(async (tx) => {
    if (toDelete.length) await tx.program.deleteMany({ where: { id: { in: toDelete } } });
    if (toCreate.length) await tx.program.createMany({ data: toCreate.map((name) => ({ name, collegeId: id })) });
    return tx.college.update({
      where: { id },
      data: { name: newName },
      include: collegeInclude,
    });
  });
  await audit(prisma, user.id, "UPDATE", "College", id);
  revalidatePublicData("meta", "events", "news", "groups");
  return ok(serializeCollege(c));
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.COLLEGES);
  const { id } = await ctx.params;
  const ex = await prisma.college.findUnique({ where: { id } });
  if (!ex) throw new ApiError(404, "NOT_FOUND", "الكلية غير موجودة");
  const used =
    (
      await Promise.all([
        prisma.event.count({ where: { ownerCollegeId: id } }),
        prisma.news.count({ where: { ownerCollegeId: id } }),
        prisma.group.count({ where: { ownerCollegeId: id } }),
        prisma.userScope.count({ where: { OR: [{ collegeId: id }, { program: { collegeId: id } }] } }),
      ])
    ).reduce((a, b) => a + b, 0) > 0;
  if (used) throw new ApiError(409, "IN_USE", "الكلية أو برامجها مستخدمة في أحداث أو أخبار أو أندية أو صلاحيات مستخدمين");
  await prisma.college.delete({ where: { id } });
  await audit(prisma, user.id, "DELETE", "College", id, { name: ex.name });
  revalidatePublicData("meta");
  return ok({ deleted: true });
});
