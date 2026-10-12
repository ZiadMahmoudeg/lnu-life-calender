import ExcelJS from "exceljs";
import { z } from "zod";
import { Page, RegStatus } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { REG_HEADERS, registrationRows, safeCell, toCsv } from "@/lib/export";
import { ApiError, handle, qs, type IdCtx } from "@/lib/http";
import { rowOwner, scopeAllows } from "@/lib/perms";

export const dynamic = "force-dynamic";

const query = z.object({
  format: z.enum(["xlsx", "csv"]).default("xlsx"),
  status: z.enum(RegStatus).optional(),
});

// تصدير المسجلين في حدث: Excel أو CSV
export const GET = handle(async (req, ctx: IdCtx) => {
  const user = await requirePage(req, Page.REQUESTS);
  const { id } = await ctx.params;
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw new ApiError(404, "NOT_FOUND", "الحدث غير موجود");
  if (!scopeAllows(user, rowOwner(event))) throw new ApiError(403, "OUT_OF_SCOPE", "هذا الحدث خارج نطاق صلاحياتك");

  const f = query.parse(Object.fromEntries(qs(req)));
  const regs = await prisma.registration.findMany({
    where: { eventId: id, ...(f.status ? { status: f.status } : {}) },
    include: { members: true },
    orderBy: { createdAt: "asc" },
    take: 5000,
  });
  const rows = registrationRows(regs);
  await audit(prisma, user.id, "EXPORT", "Event", id, { format: f.format, rows: rows.length });

  const base = `registrants-${id}`;
  if (f.format === "csv") {
    return new Response(toCsv(REG_HEADERS, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.csv"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("المسجلون", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
  ws.columns = REG_HEADERS.map((header, i) => ({ header, key: `c${i}`, width: i === 11 ? 40 : i === 7 ? 28 : i === 4 ? 20 : 18 }));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) ws.addRow(r.map(safeCell));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${base}.xlsx"`,
    },
  });
});
