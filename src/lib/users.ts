import { Page, type Role } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { fullName } from "@/lib/auth";
import { ApiError } from "@/lib/http";

export const userInclude = {
  scopes: { include: { office: true, college: true, program: { include: { college: true } } } },
} as const;
export type UserRow = Prisma.UserGetPayload<{ include: typeof userInclude }>;

export const ADMIN_DEFAULT_PAGES: Page[] = [Page.DASH, Page.EVENTS, Page.NEWS, Page.CLUBS, Page.FAMILIES];

// الصفحات الفعلية: الليدر كل الصفحات، وغيره بدون صفحة المستخدمين (للليدر بس)
export function pagesFor(role: Role, pages?: Page[]): Page[] {
  if (role === "LEADER") return Object.values(Page);
  if (pages !== undefined) return [...new Set(pages)].filter((p) => p !== Page.USERS);
  const base = role === "LEADER2" ? Object.values(Page) : ADMIN_DEFAULT_PAGES;
  return [...new Set(base)].filter((p) => p !== Page.USERS);
}

function scopeInfo(s: UserRow["scopes"][number]) {
  if (s.office) return { kind: "office" as const, id: s.office.id, name: s.office.name };
  if (s.program) {
    return {
      kind: "program" as const,
      id: s.program.id,
      name: `برنامج ${s.program.name} - كلية ${s.program.college?.name ?? ""}`,
    };
  }
  if (s.college) return { kind: "college" as const, id: s.college.id, name: `كلية ${s.college.name}` };
  return null;
}

// مفيش passwordHash ولا أي بيانات حساسة هنا
export const serializeUser = (u: UserRow) => ({
  id: u.id,
  title: u.title,
  name: u.name,
  fullName: fullName(u),
  username: u.username,
  role: u.role,
  active: u.active,
  global: u.role === "LEADER" || (u.role === "LEADER2" && u.scopes.length === 0),
  pages: u.role === "LEADER" ? Object.values(Page) : u.pages.filter((p) => p !== Page.USERS),
  scopes: u.scopes.map(scopeInfo).filter((x): x is NonNullable<typeof x> => x !== null),
  createdAt: u.createdAt.toISOString(),
});

// بيحوّل [{kind,id}] لصفوف UserScope بعد التأكد إن كل جهة موجودة
export async function scopeRows(scopes: { kind: "office" | "college" | "program"; id: string }[]) {
  const seen = new Set<string>();
  const rows: { officeId?: string; collegeId?: string; programId?: string }[] = [];
  for (const s of scopes) {
    const key = `${s.kind}:${s.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const exists =
      s.kind === "office"
        ? await prisma.office.findUnique({ where: { id: s.id } })
        : s.kind === "college"
          ? await prisma.college.findUnique({ where: { id: s.id } })
          : await prisma.program.findUnique({ where: { id: s.id } });
    if (!exists) throw new ApiError(400, "SCOPE_NOT_FOUND", "إحدى الجهات المحددة غير موجودة");
    rows.push(s.kind === "office" ? { officeId: s.id } : s.kind === "college" ? { collegeId: s.id } : { programId: s.id });
  }
  return rows;
}

export const normCollege = (s: string) => s.replace(/^كلية\s+/, "").trim();
