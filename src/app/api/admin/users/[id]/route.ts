import bcrypt from "bcryptjs";
import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody, type IdCtx } from "@/lib/http";
import { pagesFor, scopeRows, serializeUser, userInclude } from "@/lib/users";
import { userPatch } from "@/lib/validators";

async function otherActiveLeaders(excludeId: string) {
  return prisma.user.count({ where: { role: "LEADER", active: true, id: { not: excludeId } } });
}

export const PATCH = handle(async (req, ctx: IdCtx) => {
  const me = await requirePage(req, Page.USERS);
  const { id } = await ctx.params;
  const ex = await prisma.user.findUnique({ where: { id }, include: userInclude });
  if (!ex) throw new ApiError(404, "NOT_FOUND", "المستخدم غير موجود");

  // الليدر الثانوي لا يمكنه تعديل دور أو تعطيل الليدر الأساسي
  if (me.role === "LEADER2" && ex.role === "LEADER") {
    throw new ApiError(403, "LEADER_PROTECTED", "لا يمكن للليدر الثانوي تعديل حساب الليدر الأساسي");
  }

  const p = await parseBody(req, userPatch);

  const role = p.role ?? ex.role;
  const active = p.active ?? ex.active;
  if (ex.role === "LEADER" && (role !== "LEADER" || !active) && (await otherActiveLeaders(ex.id)) === 0) {
    throw new ApiError(409, "LAST_LEADER", "لازم يفضل ليدر فعّال واحد على الأقل");
  }
  if (p.username && p.username !== ex.username && (await prisma.user.findUnique({ where: { username: p.username } }))) {
    throw new ApiError(409, "USERNAME_TAKEN", "اسم المستخدم مستخدم بالفعل");
  }

  // الأدمن نطاقه إلزامي. غير الأدمن مالوش نطاقات (بيشوف كل حاجة).
  const newScopes = role === "ADMIN" ? (p.scopes ? await scopeRows(p.scopes) : undefined) : [];
  if (role === "ADMIN" && (newScopes ? newScopes.length : ex.scopes.length) === 0) {
    throw new ApiError(400, "SCOPE_REQUIRED", "اختر نطاق الأدمن (مكتب أو كلية أو برنامج)");
  }
  const pages = p.pages || p.role ? pagesFor(role, p.pages) : undefined;

  // أي تغيير في الدور/الصلاحيات/النطاق/الباسورد/التفعيل بيبطّل الجلسات القديمة فوراً
  const sensitive = !!(p.password || p.role || p.pages || p.scopes || p.active !== undefined);
  const passwordHash = p.password ? await bcrypt.hash(p.password, 10) : undefined;

  const u = await prisma.$transaction(async (tx) => {
    if (newScopes !== undefined) await tx.userScope.deleteMany({ where: { userId: id } });
    return tx.user.update({
      where: { id },
      data: {
        title: p.title,
        name: p.name,
        username: p.username,
        passwordHash,
        role: p.role,
        pages,
        active: p.active,
        tokenVersion: sensitive ? { increment: 1 } : undefined,
        ...(newScopes !== undefined ? { scopes: { create: newScopes } } : {}),
      },
      include: userInclude,
    });
  });
  await audit(prisma, me.id, "UPDATE", "User", id, { fields: Object.keys(p).filter((k) => k !== "password") });
  return ok(serializeUser(u));
});

export const DELETE = handle(async (req, ctx: IdCtx) => {
  const me = await requirePage(req, Page.USERS);
  const { id } = await ctx.params;
  if (id === me.id) throw new ApiError(409, "SELF_DELETE", "لا يمكنك حذف حسابك");
  const ex = await prisma.user.findUnique({ where: { id } });
  if (!ex) throw new ApiError(404, "NOT_FOUND", "المستخدم غير موجود");

  // الليدر الثانوي لا يمكنه حذف الليدر الأساسي أو أي ليدر ثانوي آخر
  if (me.role === "LEADER2" && (ex.role === "LEADER" || ex.role === "LEADER2")) {
    throw new ApiError(403, "LEADER_PROTECTED", "ليس لديك صلاحية لحذف الليدر الأساسي أو ليدر آخر");
  }

  if (ex.role === "LEADER" && ex.active && (await otherActiveLeaders(id)) === 0) {
    throw new ApiError(409, "LAST_LEADER", "لازم يفضل ليدر فعّال واحد على الأقل");
  }
  const content = (
    await Promise.all([
      prisma.event.count({ where: { createdById: id } }),
      prisma.news.count({ where: { createdById: id } }),
      prisma.group.count({ where: { createdById: id } }),
    ])
  ).reduce((a, b) => a + b, 0);
  if (content > 0) {
    throw new ApiError(409, "USER_HAS_CONTENT", "المستخدم عنده محتوى منشور باسمه. عطّل الحساب بدل الحذف عشان يفضل اسمه ظاهر على محتواه");
  }
  await prisma.user.delete({ where: { id } });
  await audit(prisma, me.id, "DELETE", "User", id, { username: ex.username });
  return ok({ deleted: true });
});
