import bcrypt from "bcryptjs";
import { z } from "zod";
import { assertSameOrigin, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { sessionCookie, signSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1, "اكتب كلمة المرور الحالية"),
  newPassword: z.string().min(6, "كلمة المرور الجديدة 6 أحرف على الأقل").max(100),
});

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireUser(req);
  const { currentPassword, newPassword } = await parseBody(req, schema);

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser) throw new ApiError(404, "NOT_FOUND", "المستخدم غير موجود");

  const valid = await bcrypt.compare(currentPassword, dbUser.passwordHash);
  if (!valid) throw new ApiError(400, "BAD_CURRENT_PASSWORD", "كلمة المرور الحالية غير صحيحة");

  const newHash = await bcrypt.hash(newPassword, 10);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: newHash,
      tokenVersion: { increment: 1 },
    },
  });

  const token = await signSession(updated.id, updated.tokenVersion);
  await audit(prisma, user.id, "CHANGE_PASSWORD", "User", user.id);

  const res = ok({ message: "تم تغيير كلمة المرور بنجاح" });
  res.headers.append("Set-Cookie", sessionCookie(token));
  return res;
});
