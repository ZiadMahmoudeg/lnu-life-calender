import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { assertSameOrigin } from "@/lib/auth";
import { buildMe } from "@/lib/me";
import { rateLimit } from "@/lib/rate-limit";
import { sessionCookie, signSession } from "@/lib/session";
import { audit } from "@/lib/audit";

const schema = z.object({
  username: z.string().trim().toLowerCase().min(1, "اكتب اسم المستخدم").max(64),
  password: z.string().min(1, "اكتب كلمة المرور").max(200),
});

// بنقارن مع هاش وهمي لما المستخدم مش موجود، عشان وقت الرد يكون متقارب
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const { username, password } = await parseBody(req, schema);
  rateLimit(req, "login", 10, 10 * 60_000, username);

  const user = await prisma.user.findUnique({
    where: { username },
    include: { scopes: { select: { officeId: true, collegeId: true, programId: true } } },
  });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !user.active || !valid) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "اسم المستخدم أو كلمة المرور غير صحيحة");
  }

  const token = await signSession(user.id, user.tokenVersion);
  await audit(prisma, user.id, "LOGIN", "User", user.id);

  const res = ok({ user: await buildMe(user) });
  res.headers.append("Set-Cookie", sessionCookie(token));
  return res;
});
