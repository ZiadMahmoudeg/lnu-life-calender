import { z } from "zod";
import { GroupType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { handle, ok, qs } from "@/lib/http";
import { serializeGroup, withOwner } from "@/lib/serialize";

export const dynamic = "force-dynamic";

const query = z.object({ type: z.enum(GroupType).optional() });

export const GET = handle(async (req) => {
  const { type } = query.parse(Object.fromEntries(qs(req)));
  const rows = await prisma.group.findMany({
    where: type ? { type } : {},
    include: withOwner,
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  return ok(rows.map(serializeGroup));
});
