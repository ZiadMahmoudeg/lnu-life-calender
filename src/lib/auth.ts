import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { COOKIE_NAME, readCookie, verifySession } from "@/lib/session";
import { Page, Role } from "@/generated/prisma/enums";

export type AuthUser = {
  id: string;
  title: string;
  name: string;
  username: string;
  role: Role;
  pages: Page[];
  scopes: { officeId: string | null; collegeId: string | null; programId: string | null }[];
};

export const fullName = (u: { title: string; name: string }) => `${u.title} ${u.name}`.trim();

// مسؤول النظام: نطاقه شامل دائماً. المسؤول: عام إذا لم يُحدد له نطاق كلية معين. المشرف: نطاقه المحدد فقط.
export const isGlobal = (u: AuthUser) => {
  if (u.role === Role.LEADER) return true;
  if (u.role === Role.LEADER2) return u.scopes.length === 0;
  return false;
};

export function canPage(u: AuthUser, page: Page) {
  if (u.role === Role.LEADER) return true;
  if (page === Page.USERS) return false; // صفحة إدارة المستخدمين مقتصرة حصرياً على مسؤول النظام
  if (u.role === Role.LEADER2) {
    return u.pages.length ? u.pages.includes(page) : true;
  }
  return u.pages.includes(page);
}

export function assertSameOrigin(req: Request) {
  const sourceUrl = req.headers.get("origin") || req.headers.get("referer");
  if (!sourceUrl) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost = "";
  try {
    originHost = new URL(sourceUrl).host;
  } catch {}
  if (originHost && host && originHost !== host) {
    throw new ApiError(403, "BAD_ORIGIN", "طلب من مصدر غير مسموح");
  }
}

export async function getUserFromToken(token: string | undefined | null): Promise<AuthUser | null> {
  if (!token) return null;
  const session = await verifySession(token);
  if (!session) return null;

  const u = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { scopes: { select: { officeId: true, collegeId: true, programId: true } } },
  });
  // tokenVersion بيتغير لما الدور/الصلاحيات/الباسورد يتعدلوا، فالجلسة القديمة تبطل فوراً
  if (!u || !u.active || u.tokenVersion !== session.tv) return null;

  return {
    id: u.id,
    title: u.title,
    name: u.name,
    username: u.username,
    role: u.role,
    pages: u.pages,
    scopes: u.scopes,
  };
}

export async function getUser(req: Request): Promise<AuthUser | null> {
  const token = readCookie(req, COOKIE_NAME);
  return getUserFromToken(token);
}

export async function requireUser(req: Request): Promise<AuthUser> {
  const user = await getUser(req);
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "لازم تسجل دخول الأول");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) assertSameOrigin(req);
  return user;
}

// بيطلب إن المستخدم يكون له صلاحية على واحدة على الأقل من الصفحات المذكورة
export async function requirePage(req: Request, ...pages: Page[]): Promise<AuthUser> {
  const user = await requireUser(req);
  if (!pages.some((p) => canPage(user, p))) {
    throw new ApiError(403, "FORBIDDEN", "ليس لديك صلاحية على هذه الصفحة");
  }
  return user;
}
