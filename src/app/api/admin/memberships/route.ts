import { z } from "zod";
import { ClubMemberRole, GroupType, ManagerScope, Page, RegStatus } from "@/generated/prisma/enums";
import { canPage, requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, qs } from "@/lib/http";
import { assertCanOwn, ownerWhere, rowOwner, scopeAllows } from "@/lib/perms";
import { isValidEgyptianNationalId, studentIdSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.MEMBERSHIPS, Page.CLUBS, Page.FAMILIES);
  const params = Object.fromEntries(qs(req));
  const groupId = params.groupId as string | undefined;
  const status = params.status as RegStatus | undefined;
  const type = params.type as GroupType | undefined;

  if (type === "CLUB" && !canPage(user, Page.MEMBERSHIPS) && !canPage(user, Page.CLUBS)) {
    throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على عضويات الأندية");
  }
  if (type === "FAMILY" && !canPage(user, Page.MEMBERSHIPS) && !canPage(user, Page.FAMILIES)) {
    throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على عضويات الأسر");
  }

  const groupFilter = ownerWhere(user);
  const where: Record<string, unknown> = {};
  if (groupId) {
    const grp = await prisma.group.findUnique({ where: { id: groupId } });
    if (!grp) throw new ApiError(404, "NOT_FOUND", "الكيان غير موجود");
    if (!scopeAllows(user, rowOwner(grp))) {
      throw new ApiError(403, "OUT_OF_SCOPE", "هذا الكيان خارج نطاق صلاحياتك");
    }
    where.groupId = groupId;
  } else if (type && Object.values(GroupType).includes(type)) {
    where.group = { type, ...groupFilter };
  } else {
    where.group = groupFilter;
  }
  if (status && Object.values(RegStatus).includes(status)) where.status = status;

  const rows = await prisma.clubMembership.findMany({
    where,
    include: {
      group: { select: { id: true, name: true, type: true } },
      managerCollege: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return ok(
    rows.map((r) => ({
      id: r.id,
      groupId: r.groupId,
      groupName: r.group.name,
      groupType: r.group.type, // CLUB أو FAMILY
      fullName: r.fullName,
      phone: r.phone,
      whatsapp: r.whatsapp,
      nationalId: r.nationalId,
      studentId: r.studentId,
      college: r.college,
      department: r.department,
      role: r.role,
      managerScope: r.managerScope,
      managerCollege: r.managerCollege ? { id: r.managerCollege.id, name: r.managerCollege.name } : null,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }))
  );
});

const adminCreateSchema = z.object({
  groupId: z.string().min(1, "اختر النادي أو الأسرة"),
  fullName: z.string().trim().min(1, "اكتب الاسم").max(150),
  phone: z.string().trim().regex(/^01[0125]\d{8}$/, "رقم الهاتف غير صحيح"),
  whatsapp: z.string().trim().regex(/^01[0125]\d{8}$/, "رقم الواتساب غير صحيح"),
  nationalId: z.string().trim().refine(isValidEgyptianNationalId, "الرقم القومي غير صحيح"),
  studentId: studentIdSchema,
  college: z.string().trim().min(1, "اختر الكلية").max(100),
  department: z.string().trim().min(1, "اكتب القسم").max(100),
  role: z.enum(ClubMemberRole).optional(),
  managerScope: z.enum(ManagerScope).nullable().optional(),
  managerCollegeId: z.string().nullable().optional(),
  status: z.enum(RegStatus).optional(),
});

export const POST = handle(async (req) => {
  const user = await requirePage(req, Page.MEMBERSHIPS, Page.CLUBS, Page.FAMILIES);
  const data = await parseBody(req, adminCreateSchema);

  const group = await prisma.group.findUnique({ where: { id: data.groupId } });
  if (!group) {
    throw new ApiError(400, "NOT_FOUND", "النادي أو الأسرة غير موجودة");
  }
  assertCanOwn(user, rowOwner(group));

  const m = await prisma.clubMembership.create({
    data: {
      groupId: data.groupId,
      fullName: data.fullName,
      phone: data.phone,
      whatsapp: data.whatsapp,
      nationalId: data.nationalId,
      studentId: data.studentId,
      college: data.college,
      department: data.department,
      role: data.role ?? "SUPERVISOR",
      managerScope: data.role === "MANAGER" ? (data.managerScope ?? "GLOBAL") : null,
      managerCollegeId: data.role === "MANAGER" && data.managerScope === "COLLEGE" ? (data.managerCollegeId ?? null) : null,
      status: data.status ?? "NEW",
    },
    include: {
      group: { select: { id: true, name: true, type: true } },
    },
  });

  await audit(prisma, user.id, "CREATE", "ClubMembership", m.id, {
    fullName: m.fullName,
    groupName: m.group.name,
    groupType: m.group.type,
  });

  return ok(m, 201);
});
