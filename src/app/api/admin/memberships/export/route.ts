import ExcelJS from "exceljs";
import { z } from "zod";
import { GroupType, Page, RegStatus } from "@/generated/prisma/enums";
import { requirePage } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { MEMBERSHIP_HEADERS, membershipRows, safeCell, toCsv } from "@/lib/export";
import { ApiError, handle, qs } from "@/lib/http";
import { ownerWhere, rowOwner, scopeAllows } from "@/lib/perms";

export const dynamic = "force-dynamic";

const query = z.object({
  format: z.enum(["xlsx", "csv"]).default("xlsx"),
  type: z.enum(GroupType).optional(),
  groupId: z.string().optional(),
  status: z.enum(RegStatus).optional(),
});

export const GET = handle(async (req) => {
  const user = await requirePage(req, Page.MEMBERSHIPS, Page.CLUBS, Page.FAMILIES);
  const f = query.parse(Object.fromEntries(qs(req)));

  const groupFilter = ownerWhere(user);
  const where: Record<string, unknown> = {};
  if (f.groupId) {
    const grp = await prisma.group.findUnique({ where: { id: f.groupId } });
    if (!grp) throw new ApiError(404, "NOT_FOUND", "الكيان غير موجود");
    if (!scopeAllows(user, rowOwner(grp))) {
      throw new ApiError(403, "OUT_OF_SCOPE", "هذا الكيان خارج نطاق صلاحياتك");
    }
    where.groupId = f.groupId;
  } else if (f.type) {
    where.group = { type: f.type, ...groupFilter };
  } else {
    where.group = groupFilter;
  }
  if (f.status) {
    where.status = f.status;
  }

  const members = await prisma.clubMembership.findMany({
    where,
    include: {
      group: { select: { id: true, name: true, type: true } },
      managerCollege: { select: { id: true, name: true } },
    },
    orderBy: [{ groupId: "asc" }, { createdAt: "desc" }],
    take: 10000,
  });

  const rows = membershipRows(members);
  await audit(prisma, user.id, "EXPORT", "ClubMembership", f.groupId || f.type || "ALL", {
    format: f.format,
    rows: rows.length,
    type: f.type,
    status: f.status,
  });

  let entityLabel = "memberships";
  if (f.groupId && members[0]?.group) {
    entityLabel = `members-${members[0].group.name.replace(/[\s/\\?%*:|"<>]/g, "_")}`;
  } else if (f.type === "CLUB") {
    entityLabel = "all-club-members";
  } else if (f.type === "FAMILY") {
    entityLabel = "all-family-members";
  }

  const base = `${entityLabel}-${new Date().toISOString().slice(0, 10)}`;

  if (f.format === "csv") {
    return new Response(toCsv(MEMBERSHIP_HEADERS, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(base)}.csv"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const title = f.type === "CLUB" ? "عضويات الأندية الطلابية" : f.type === "FAMILY" ? "عضويات الأسر الطلابية" : "تقرير العضويات";
  const ws = wb.addWorksheet(title, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });

  ws.columns = MEMBERSHIP_HEADERS.map((header, i) => ({
    header,
    key: `c${i}`,
    width: i === 1 ? 30 : i === 4 ? 24 : i === 5 ? 24 : i === 9 ? 25 : i === 11 ? 26 : 18,
  }));

  // تنسيق ترويسة الجدول
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: f.type === "FAMILY" ? "FFD97706" : "FF006A72" },
  };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };
  headerRow.height = 30;

  for (const r of rows) {
    const row = ws.addRow(r.map(safeCell));
    row.alignment = { vertical: "middle" };
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(base)}.xlsx"`,
    },
  });
});
