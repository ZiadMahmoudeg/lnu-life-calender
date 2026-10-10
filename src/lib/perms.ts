import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { isGlobal, type AuthUser } from "@/lib/auth";

export type OwnerInput = { kind: "office" | "college" | "program"; id: string };
export type OwnerCols = {
  ownerOfficeId: string | null;
  ownerCollegeId: string | null;
  ownerProgramId: string | null;
};

type Cond =
  | { ownerOfficeId: { in: string[] } }
  | { ownerCollegeId: { in: string[] } }
  | { ownerProgramId: { in: string[] } };
export type OwnerWhere = { OR: Cond[] } | { id: string } | Record<string, never>;

// بيحوّل { kind, id } لأعمدة الجهة المالكة في الجداول.
// مكتب => ownerOfficeId | كلية => ownerCollegeId | برنامج => ownerProgramId + ownerCollegeId
export async function resolveOwner(input: OwnerInput): Promise<OwnerCols> {
  if (input.kind === "office") {
    const o = await prisma.office.findUnique({ where: { id: input.id } });
    if (!o) throw new ApiError(400, "OWNER_NOT_FOUND", "المكتب غير موجود");
    return { ownerOfficeId: o.id, ownerCollegeId: null, ownerProgramId: null };
  }
  if (input.kind === "college") {
    const c = await prisma.college.findUnique({ where: { id: input.id } });
    if (!c) throw new ApiError(400, "OWNER_NOT_FOUND", "الكلية غير موجودة");
    return { ownerOfficeId: null, ownerCollegeId: c.id, ownerProgramId: null };
  }
  const p = await prisma.program.findUnique({ where: { id: input.id } });
  if (!p) throw new ApiError(400, "OWNER_NOT_FOUND", "البرنامج غير موجود");
  return { ownerOfficeId: null, ownerCollegeId: p.collegeId, ownerProgramId: p.id };
}

export const rowOwner = (x: OwnerCols): OwnerCols => ({
  ownerOfficeId: x.ownerOfficeId,
  ownerCollegeId: x.ownerCollegeId,
  ownerProgramId: x.ownerProgramId,
});

// هل نطاق المستخدم يغطي الجهة دي؟ (الأدمن بكلية كاملة بيغطي برامجها كمان)
export function scopeAllows(user: AuthUser, o: OwnerCols): boolean {
  if (isGlobal(user)) return true;
  return user.scopes.some(
    (s) =>
      (s.officeId !== null && s.officeId === o.ownerOfficeId) ||
      (s.collegeId !== null && s.collegeId === o.ownerCollegeId) ||
      (s.programId !== null && s.programId === o.ownerProgramId),
  );
}

export function assertCanOwn(user: AuthUser, o: OwnerCols) {
  if (!scopeAllows(user, o)) throw new ApiError(403, "OUT_OF_SCOPE", "هذه الجهة خارج نطاق صلاحياتك");
}

// شرط Prisma بيحصر القوائم على الجهات اللي المستخدم مسؤول عنها
export function ownerWhere(user: AuthUser): OwnerWhere {
  if (isGlobal(user)) return {};
  const ids = (k: "officeId" | "collegeId" | "programId") =>
    user.scopes.map((s) => s[k]).filter((x): x is string => !!x);
  const or: Cond[] = [];
  if (ids("officeId").length) or.push({ ownerOfficeId: { in: ids("officeId") } });
  if (ids("collegeId").length) or.push({ ownerCollegeId: { in: ids("collegeId") } });
  if (ids("programId").length) or.push({ ownerProgramId: { in: ids("programId") } });
  return or.length ? { OR: or } : { id: "__none__" };
}

export type OwnerOption = { kind: "office" | "college" | "program"; id: string; name: string };

// الجهات اللي المستخدم يقدر يختار منها وهو بينشر حدث/خبر/نادي
export async function ownerOptions(user: AuthUser): Promise<OwnerOption[]> {
  const [offices, colleges] = await Promise.all([
    prisma.office.findMany({ orderBy: { name: "asc" } }),
    prisma.college.findMany({ include: { programs: { orderBy: { name: "asc" } } }, orderBy: { name: "asc" } }),
  ]);
  const all: (OwnerOption & { collegeId?: string })[] = [
    ...offices.map((o) => ({ kind: "office" as const, id: o.id, name: o.name })),
    ...colleges.flatMap((c) => [
      { kind: "college" as const, id: c.id, name: `كلية ${c.name}` },
      ...c.programs.map((p) => ({
        kind: "program" as const,
        id: p.id,
        name: `برنامج ${p.name} - كلية ${c.name}`,
        collegeId: c.id,
      })),
    ]),
  ];
  if (isGlobal(user)) return all.map(({ kind, id, name }) => ({ kind, id, name }));
  return all
    .filter((o) =>
      user.scopes.some((s) =>
        o.kind === "office" ? s.officeId === o.id : o.kind === "college" ? s.collegeId === o.id : s.programId === o.id || s.collegeId === o.collegeId,
      ),
    )
    .map(({ kind, id, name }) => ({ kind, id, name }));
}
