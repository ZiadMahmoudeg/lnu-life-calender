import { z } from "zod";
import { ClubMemberRole, ManagerScope, Page, RegStatus } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { assertCanOwn, rowOwner } from "@/lib/perms";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  role: z.enum(ClubMemberRole).optional(),
  managerScope: z.enum(ManagerScope).nullable().optional(),
  managerCollegeId: z.string().nullable().optional(),
  status: z.enum(RegStatus).optional(),
});

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requirePage(req, Page.MEMBERSHIPS, Page.CLUBS, Page.FAMILIES);
  const { id } = await ctx.params;
  const data = await parseBody(req, patchSchema);

  const existing = await prisma.clubMembership.findUnique({ where: { id }, include: { group: true } });
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "العضوية غير موجودة");
  }
  assertCanOwn(user, rowOwner(existing.group));

  // إذا تم تحويل الدور لمشرف، يتم تفريغ نطاق المسؤول
  const updateData: Record<string, unknown> = { ...data };
  if (data.role === "SUPERVISOR") {
    updateData.managerScope = null;
    updateData.managerCollegeId = null;
  } else if (data.role === "MANAGER") {
    if (data.managerScope === "GLOBAL") {
      updateData.managerCollegeId = null;
    }
  }

  const updated = await prisma.clubMembership.update({
    where: { id },
    data: updateData,
    include: {
      group: { select: { id: true, name: true, type: true } },
      managerCollege: { select: { id: true, name: true } },
    },
  });

  await audit(prisma, user.id, "UPDATE", "ClubMembership", id, data);
  return ok(updated);
});

export const DELETE = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requirePage(req, Page.MEMBERSHIPS, Page.CLUBS, Page.FAMILIES);
  const { id } = await ctx.params;

  const existing = await prisma.clubMembership.findUnique({ where: { id }, include: { group: true } });
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "العضوية غير موجودة");
  }
  assertCanOwn(user, rowOwner(existing.group));

  await prisma.clubMembership.delete({ where: { id } });
  await audit(prisma, user.id, "DELETE", "ClubMembership", id, { fullName: existing.fullName });

  return ok({ deleted: true });
});
