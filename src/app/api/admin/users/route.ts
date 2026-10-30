import bcrypt from "bcryptjs";
import { Page } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { pagesFor, scopeRows, serializeUser, userInclude } from "@/lib/users";
import { userInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

// إدارة المستخدمين لمسؤول النظام فقط
export const GET = handle(async (req) => {
  const me = await requirePage(req, Page.USERS);
  if (me.role !== "LEADER") throw new ApiError(403, "FORBIDDEN", "إدارة المستخدمين مقتصرة على مسؤول النظام");
  const rows = await prisma.user.findMany({ include: userInclude, orderBy: [{ role: "asc" }, { name: "asc" }] });
  return ok(rows.map(serializeUser));
});

export const POST = handle(async (req) => {
  const me = await requirePage(req, Page.USERS);
  if (me.role !== "LEADER") throw new ApiError(403, "FORBIDDEN", "إدارة المستخدمين مقتصرة على مسؤول النظام");
  const d = await parseBody(req, userInput);
  if (await prisma.user.findUnique({ where: { username: d.username } })) {
    throw new ApiError(409, "USERNAME_TAKEN", "اسم المستخدم مستخدم بالفعل");
  }
  const scopes = (d.role === "ADMIN" || d.role === "LEADER2") && d.scopes?.length
    ? await scopeRows(d.scopes)
    : [];
  const u = await prisma.user.create({
    data: {
      title: d.title,
      name: d.name,
      username: d.username,
      passwordHash: await bcrypt.hash(d.password, 10),
      role: d.role,
      pages: pagesFor(d.role, d.pages),
      active: d.active ?? true,
      scopes: { create: scopes },
    },
    include: userInclude,
  });
  await audit(prisma, me.id, "CREATE", "User", u.id, { username: u.username, role: u.role });
  return ok(serializeUser(u), 201);
});
