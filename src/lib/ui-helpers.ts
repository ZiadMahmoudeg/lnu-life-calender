export const ARABIC_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

export const ARABIC_DAYS = [
  "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"
];

export function formatDateArabic(isoDate: string, includeYear = false): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-").map(Number);
  if (parts.length < 3) return isoDate;
  const [year, month, day] = parts;
  const d = new Date(year, month - 1, day);
  const dayName = ARABIC_DAYS[d.getDay()] || "";
  const monthName = ARABIC_MONTHS[month - 1] || "";
  return `${dayName} ${day} ${monthName}${includeYear ? ` ${year}` : ""}`;
}

export function formatTime12(t: string): string {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const m = mStr || "00";
  const ampm = h >= 12 ? "م" : "ص";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

export function validEgyptianNID(id: string): boolean {
  if (!/^\d{14}$/.test(id)) return false;
  const c = id[0];
  if (c !== "2" && c !== "3") return false;
  const y = Number((c === "2" ? "19" : "20") + id.slice(1, 3));
  const m = Number(id.slice(3, 5));
  const d = Number(id.slice(5, 7));
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
  if (dt > new Date()) return false;
  const gov = id.slice(7, 9);
  const govs = [
    "01", "02", "03", "04", "11", "12", "13", "14", "15", "16", "17",
    "18", "19", "21", "22", "23", "24", "25", "26", "27", "28", "29",
    "31", "32", "33", "34", "35", "88"
  ];
  return govs.includes(gov);
}

export const CATEGORY_MAP: Record<string, { label: string; color: string }> = {
  SCI: { label: "علمي وتكنولوجي", color: "#0EA5E9" },
  SPORT: { label: "رياضي وبدني", color: "#10B981" },
  CULT: { label: "ثقافي وأدبي", color: "#F59E0B" },
  ART: { label: "فني ومسرحي", color: "#A855F7" },
  VOL: { label: "تطوعي وتنموي", color: "#F43F5E" },
  BIZ: { label: "ريادة أعمال", color: "#0D9488" },
};

export const MODE_MAP: Record<string, string> = {
  individual: "فردي",
  team: "فريق",
  both: "فردي أو فريق",
  INDIVIDUAL: "فردي",
  TEAM: "فريق",
  BOTH: "فردي أو فريق",
};
