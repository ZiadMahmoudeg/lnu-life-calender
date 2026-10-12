import { REG_MODE_LABEL, STATUS_LABEL } from "@/lib/constants";
import type { RegRow } from "@/lib/serialize";

export const REG_HEADERS = [
  "#", "رقم الطلب", "الاسم", "الكود الجامعي", "الرقم القومي", "الكلية", "الفرقة", "البريد الإلكتروني", "الموبايل",
  "النوع", "اسم الفريق", "أعضاء الفريق", "الحالة", "تاريخ التقديم",
];

const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" });

export function registrationRows(regs: RegRow[]): string[][] {
  return regs.map((r, i) => [
    String(i + 1),
    r.code,
    r.name,
    r.studentId,
    r.nationalId ?? "",
    r.college,
    r.year,
    r.email,
    r.phone,
    REG_MODE_LABEL[r.mode],
    r.teamName ?? "",
    r.members.map((m) => `${m.name} (${m.studentId})`).join(" | "),
    STATUS_LABEL[r.status],
    when.format(r.createdAt),
  ]);
}

// حماية من CSV/Excel injection: أي خلية تبدأ بـ = + - @ بنحط قبلها '
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(headers: string[], rows: string[][]) {
  const cell = (v: string) => `"${safe(v).replace(/"/g, '""')}"`;
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export const safeCell = safe;
