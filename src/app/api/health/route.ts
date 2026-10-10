import { prisma } from "@/lib/db";
import { handle, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const [offices, users] = await Promise.all([prisma.office.count(), prisma.user.count()]);
  return ok({ status: "ok", counts: { offices, users } });
});
