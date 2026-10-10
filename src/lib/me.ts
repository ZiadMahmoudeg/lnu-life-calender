import { prisma } from "@/lib/db";
import { fullName, type AuthUser } from "@/lib/auth";
import { Page, Role } from "@/generated/prisma/enums";

// شكل بيانات المستخدم اللي بيرجع للفرونت (بدون أي بيانات حساسة)
export async function buildMe(user: AuthUser) {
  const rows = await prisma.userScope.findMany({
    where: { userId: user.id },
    include: { office: true, college: true, program: { include: { college: true } } },
  });

  const scopes = rows.map((s) => {
    if (s.office) return { kind: "office", id: s.office.id, name: s.office.name };
    if (s.program) return { kind: "program", id: s.program.id, name: `برنامج ${s.program.name} - كلية ${s.program.college.name}` };
    return { kind: "college", id: s.college!.id, name: `كلية ${s.college!.name}` };
  });

  const pages =
    user.role === Role.LEADER || user.role === Role.LEADER2 ? Object.values(Page) : user.pages.filter((p) => p !== Page.USERS);

  return {
    id: user.id,
    title: user.title,
    name: user.name,
    fullName: fullName(user),
    username: user.username,
    role: user.role,
    pages,
    global: user.role !== Role.ADMIN,
    scopes,
  };
}
