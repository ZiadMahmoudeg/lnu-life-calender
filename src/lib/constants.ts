export const CATEGORY_META = {
  SCI: { label: "علمي وتكنولوجي", color: "#0EA5E9" },
  SPORT: { label: "رياضي وبدني", color: "#10B981" },
  CULT: { label: "ثقافي وأدبي", color: "#F59E0B" },
  ART: { label: "فني ومسرحي", color: "#A855F7" },
  VOL: { label: "تطوعي وتنموي", color: "#F43F5E" },
  BIZ: { label: "ريادة أعمال", color: "#0D9488" },
} as const;

export const PARTICIPATION_LABEL = { INDIVIDUAL: "فردي", TEAM: "فريق", BOTH: "فردي أو فريق" } as const;
export const REG_MODE_LABEL = { INDIVIDUAL: "فردي", TEAM: "فريق" } as const;
export const STATUS_LABEL = { NEW: "جديد", ACCEPTED: "مقبول", REJECTED: "مرفوض" } as const;

export const YEARS = ["الفرقة الأولى", "الفرقة الثانية", "الفرقة الثالثة", "الفرقة الرابعة"] as const;
export const TITLES = ["د.", "أ.د.", "أ.م.د.", "أ.", "م."] as const;

export const CLOSED_MESSAGES = {
  PAST: "انتهى موعد الحدث",
  DEADLINE_PASSED: "انتهى موعد التسجيل",
  CLOSED: "التسجيل مغلق",
  FULL: "اكتمل العدد",
} as const;
