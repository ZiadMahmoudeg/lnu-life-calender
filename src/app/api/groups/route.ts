import { z } from "zod";
import { GroupType } from "@/generated/prisma/enums";
import { getCachedGroups } from "@/lib/cached-data";
import { handle, ok, qs } from "@/lib/http";

export const dynamic = "force-dynamic";

const query = z.object({ type: z.enum(GroupType).optional() });

export const GET = handle(async (req) => {
  const { type } = query.parse(Object.fromEntries(qs(req)));
  const all = await getCachedGroups();
  const filtered = type ? all.filter((g) => g.type === type) : all;
  return ok(filtered);
});
