import { REG_MODE_LABEL, STATUS_LABEL } from "@/lib/constants";
import type { RegRow } from "@/lib/serialize";

export const REG_HEADERS = [
  "#", "رقم الطلب", "الاسم", "الكود الجامعي", "الرقم القومي", "الكلية", "الفرقة", "البريد الإلكتروني", "الموبايل",
  "النوع", "اسم الفريق", "أعضاء الفريق", "الحالة", "تاريخ التقديم",
];

export const MEMBERSHIP_HEADERS = [
  "#",
  "اسم الطالب رباعي",
  "الكود الجامعي",
  "الرقم القومي",
  "الكلية",
  "القسم / البرنامج",
  "رقم الموبايل",
  "رقم الواتساب",
  "النوع",
  "اسم الكيان (النادي / الأسرة)",
  "الحالة",
  "تاريخ التقديم",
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

export type MembershipExportRow = {
  fullName: string;
  studentId: string;
  nationalId: string;
  college: string;
  department: string;
  phone: string;
  whatsapp: string;
  group: { name: string; type: string };
  status: string;
  createdAt: Date | string;
};

export function membershipRows(rows: MembershipExportRow[]): string[][] {
  const STATUS: Record<string, string> = { NEW: "قيد المراجعة", ACCEPTED: "مقبول", REJECTED: "مرفوض" };

  return rows.map((m, i) => [
    String(i + 1),
    m.fullName,
    m.studentId,
    m.nationalId ?? "",
    m.college,
    m.department ?? "",
    m.phone,
    m.whatsapp,
    m.group.type === "CLUB" ? "نادي طلابي" : "أسرة طلابية",
    m.group.name,
    STATUS[m.status] || m.status,
    when.format(new Date(m.createdAt)),
  ]);
}

// حماية من CSV/Excel injection: أي خلية تبدأ بـ = + - @ بنحط قبلها '
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(headers: string[], rows: string[][]) {
  const cell = (v: string) => `"${safe(v).replace(/"/g, '""')}"`;
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export const safeCell = safe;
