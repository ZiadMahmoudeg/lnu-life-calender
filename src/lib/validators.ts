import { z } from "zod";
import { Category, GroupType, Page, Participation, RegStatus, Role } from "@/generated/prisma/enums";
import { TITLES, YEARS } from "@/lib/constants";
import { ApiError } from "@/lib/http";

const req = (msg: string, max = 200) => z.string().trim().min(1, msg).max(max);

export const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "التاريخ غير صحيح")
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "التاريخ غير صحيح");
export const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "الوقت غير صحيح");

export const studentIdSchema = z.string().trim().regex(/^\d{6,14}$/, "الكود الجامعي غير صحيح (أرقام فقط)");

const EGYPT_GOVS = new Set([
  "01", "02", "03", "04", "11", "12", "13", "14", "15", "16", "17", "18", "19",
  "21", "22", "23", "24", "25", "26", "27", "28", "29", "31", "32", "33", "34", "35", "88",
]);

export function isValidEgyptianNationalId(id: string): boolean {
  if (!/^\d{14}$/.test(id)) return false;
  const century = id[0];
  if (century !== "2" && century !== "3") return false;
  const year = Number((century === "2" ? "19" : "20") + id.slice(1, 3));
  const month = Number(id.slice(3, 5));
  const day = Number(id.slice(5, 7));
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return false;
  if (d > new Date()) return false;
  const gov = id.slice(7, 9);
  if (!EGYPT_GOVS.has(gov)) return false;
  return true;
}

export const nationalIdSchema = z
  .string()
  .trim()
  .refine(isValidEgyptianNationalId, "الرقم القومي غير صحيح (يجب أن يتكون من 14 رقماً مصرياً صالحاً)");

export const personName = z
  .string()
  .trim()
  .max(120, "الاسم طويل جداً")
  .refine((v) => v.split(/\s+/).filter(Boolean).length >= 3, "اكتب الاسم ثلاثياً على الأقل");
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "البريد الإلكتروني غير صحيح");
const phone = z.string().trim().regex(/^01[0125]\d{8}$/, "رقم الموبايل غير صحيح (11 رقماً يبدأ بـ 01)");

export const ownerSchema = z.object({
  kind: z.enum(["office", "college", "program"], "نوع الجهة غير صحيح"),
  id: z.string().min(1, "اختر الجهة"),
});

// ───── public ─────
export const registrationSchema = z.object({
  eventId: z.string().min(1, "اختر الحدث"),
  mode: z.enum(["INDIVIDUAL", "TEAM"]).optional(),
  name: personName,
  studentId: studentIdSchema,
  nationalId: nationalIdSchema,
  email,
  phone,
  college: req("اختر الكلية", 100),
  year: z.enum(YEARS, "اختر الفرقة"),
  teamName: z.string().trim().max(80).optional(),
  members: z
    .array(z.object({ name: z.string().trim().min(3, "اسم العضو قصير").max(120), studentId: studentIdSchema }))
    .max(20)
    .optional(),
  note: z.string().trim().max(500).optional(),
  website: z.string().max(200).optional(), // honeypot: لازم يفضل فاضي
});
export type RegistrationInput = z.infer<typeof registrationSchema>;

export const contactSchema = z.object({
  name: req("اكتب اسمك", 100),
  email,
  phone: z.string().trim().max(30).optional(),
  message: req("اكتب رسالتك", 2000),
  website: z.string().max(200).optional(),
});

// ───── admin: events / news / groups ─────
export const eventBase = z.object({
  title: req("اكتب اسم الحدث", 150),
  category: z.enum(Category, "التصنيف غير صحيح").optional(),
  categories: z.array(z.enum(Category, "التصنيف غير صحيح")).min(1, "اختر تصنيفاً واحداً على الأقل").max(3, "الحد الأقصى للتصنيفات هو 3").optional(),
  date: dateStr,
  startTime: timeStr,
  endTime: timeStr,
  place: req("اكتب المكان", 150),
  description: req("اكتب وصف الحدث", 3000),
  capacity: z.number("السعة غير صحيحة").int().min(1, "السعة غير صحيحة").max(100000),
  mode: z.enum(Participation, "نوع المشاركة غير صحيح"),
  teamMin: z.number().int().min(2).max(50).nullable().optional(),
  teamMax: z.number().int().min(2).max(50).nullable().optional(),
  registrationOpen: z.boolean(),
  regEndDate: dateStr.nullable().optional(),
  regEndTime: timeStr.nullable().optional(),
  owner: ownerSchema,
});
export const eventCreate = eventBase.partial({ mode: true, registrationOpen: true, teamMin: true, teamMax: true, regEndDate: true, regEndTime: true });
export const eventPatch = eventBase.partial();

export function checkEventRules(e: {
  startTime: string;
  endTime: string;
  mode: string;
  teamMin?: number | null;
  teamMax?: number | null;
  date?: string;
  regEndDate?: string | null;
}) {
  if (e.endTime <= e.startTime) throw new ApiError(400, "BAD_TIME", "وقت النهاية يجب أن يكون بعد البداية");
  if (e.date && e.regEndDate && e.regEndDate > e.date) {
    throw new ApiError(400, "BAD_DEADLINE", "تاريخ انتهاء التسجيل لا يمكن أن يكون بعد تاريخ الحدث");
  }
  if (e.mode !== "INDIVIDUAL") {
    if (!e.teamMin || !e.teamMax || e.teamMax < e.teamMin) {
      throw new ApiError(400, "BAD_TEAM_LIMITS", "حدود الفريق غير صحيحة (الأدنى 2 والأقصى ≥ الأدنى)");
    }
  }
}

export const newsInput = z.object({ title: req("اكتب عنوان الخبر", 150), body: req("اكتب نص الخبر", 5000), owner: ownerSchema });
export const newsPatch = newsInput.partial();

export const groupInput = z.object({
  type: z.enum(GroupType, "النوع غير صحيح"),
  name: req("اكتب الاسم", 100),
  head: z.string().trim().max(100).nullable().optional(),
  description: req("اكتب نبذة", 1000),
  owner: ownerSchema,
});
export const groupPatch = groupInput.partial();

// ───── admin: structure & users ─────
export const officeInput = z.object({ name: req("اكتب اسم المكتب", 100) });
export const collegeInput = z.object({
  name: req("اكتب اسم الكلية", 100),
  programs: z.array(req("اسم البرنامج فارغ", 100)).max(50).optional(),
});
export const collegePatch = collegeInput.partial();

export const userInput = z.object({
  title: z.enum(TITLES, "اللقب غير صحيح"),
  name: req("اكتب الاسم", 100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,32}$/, "اسم المستخدم 3-32 حرف إنجليزي أو أرقام"),
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(100),
  role: z.enum(Role, "الدور غير صحيح"),
  scopes: z.array(ownerSchema).max(50).optional(),
  pages: z.array(z.enum(Page)).optional(),
  active: z.boolean().optional(),
});
export const userPatch = userInput.partial();

export const statusInput = z.object({ status: z.enum(RegStatus, "الحالة غير صحيحة") });
