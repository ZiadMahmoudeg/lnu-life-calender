import { requireUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";
import { buildMe } from "@/lib/me";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const user = await requireUser(req);
  return ok({ user: await buildMe(user) });
});
