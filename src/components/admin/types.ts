export type AdminTabKey =
  | "dash"
  | "events"
  | "news"
  | "clubs"
  | "families"
  | "reqs"
  | "club_members"
  | "family_members"
  | "offices"
  | "colleges"
  | "users"
  | "profile";

export type AdminScope = {
  kind: "office" | "college" | "program";
  id: string;
  name: string;
};

export type AdminUser = {
  id: string;
  title: string;
  name: string;
  fullName: string;
  username: string;
  role: "LEADER" | "LEADER2" | "ADMIN";
  active?: boolean;
  pages: string[];
  global: boolean;
  scopes: AdminScope[];
};

export type OwnerOption = {
  kind: "office" | "college" | "program";
  id: string;
  name: string;
};

export type RegCounts = {
  total: number;
  NEW: number;
  ACCEPTED: number;
  REJECTED: number;
};

export type AdminEvent = {
  id: string;
  title: string;
  category: string;
  categories?: string[];
  categoryLabel?: string;
  color?: string;
  date: string;
  startTime: string;
  endTime: string;
  place: string;
  description: string;
  capacity: number;
  seatsTaken: number;
  seatsLeft: number;
  mode: "INDIVIDUAL" | "TEAM" | "BOTH";
  teamMin?: number | null;
  teamMax?: number | null;
  registrationOpen: boolean;
  regEndDate?: string | null;
  regEndTime?: string | null;
  canRegister: boolean;
  organizer: {
    kind: "office" | "college" | "program" | null;
    id: string | null;
    collegeId?: string | null;
    name: string;
  };
  supervisor: string;
  canManage?: boolean;
  registrations?: RegCounts;
};

export type AdminRegistration = {
  id: string;
  code: string;
  mode: "INDIVIDUAL" | "TEAM";
  name: string;
  studentId: string;
  nationalId: string;
  email: string;
  phone: string;
  college: string;
  year: string;
  teamName?: string | null;
  note?: string | null;
  status: "NEW" | "ACCEPTED" | "REJECTED";
  participants: number;
  members: { name: string; studentId: string }[];
  createdAt: string;
};

export type AdminNews = {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  organizer: { kind: string | null; id: string | null; name: string };
  supervisor: string;
  canManage?: boolean;
};

export type AdminGroup = {
  id: string;
  type: "CLUB" | "FAMILY";
  name: string;
  head?: string | null;
  description: string;
  organizer: { kind: string | null; id: string | null; name: string };
  supervisor: string;
  canManage?: boolean;
  memberCount?: number;
};

export type AdminMember = {
  id: string;
  groupId: string;
  groupName: string;
  groupType: "CLUB" | "FAMILY";
  fullName: string;
  studentId: string;
  nationalId: string;
  phone: string;
  whatsapp: string;
  college: string;
  department: string;
  role: "SUPERVISOR" | "MANAGER";
  managerScope?: "GLOBAL" | "COLLEGE" | null;
  managerCollege?: { id: string; name: string } | null;
  status: "NEW" | "ACCEPTED" | "REJECTED";
  createdAt: string;
};

export type AdminOffice = {
  id: string;
  name: string;
};

export type AdminCollege = {
  id: string;
  name: string;
  programs: { id: string; name: string }[];
};

export type AdminStats = {
  events: { total: number; upcoming: number };
  news: number;
  groups: { clubs: number; families: number };
  registrations: RegCounts;
  seatsTaken: number;
};

export const PAGE_MAP: Record<string, AdminTabKey> = {
  DASH: "dash",
  EVENTS: "events",
  NEWS: "news",
  CLUBS: "clubs",
  FAMILIES: "families",
  REQUESTS: "reqs",
  OFFICES: "offices",
  COLLEGES: "colleges",
  USERS: "users",
  PROFILE: "profile",
  MEMBERSHIPS: "club_members",
  CLUB_MEMBERS: "club_members",
  FAMILY_MEMBERS: "family_members",
};

export const PG: [AdminTabKey, string][] = [
  ["dash", "المؤشرات"],
  ["events", "الأحداث"],
  ["news", "الأخبار"],
  ["clubs", "الأندية"],
  ["families", "الأسر"],
  ["reqs", "الطلبات"],
  ["club_members", "عضويات الأندية"],
  ["family_members", "عضويات الأسر"],
  ["offices", "المكاتب"],
  ["colleges", "الكليات والبرامج"],
  ["users", "المستخدمون والصلاحيات"],
  ["profile", "الملف الشخصي"],
];

export const ICO: Record<AdminTabKey, string> = {
  dash: "dashboard",
  events: "event",
  news: "newspaper",
  clubs: "groups",
  families: "diversity_3",
  reqs: "how_to_reg",
  club_members: "groups",
  family_members: "diversity_3",
  offices: "apartment",
  colleges: "school",
  users: "manage_accounts",
  profile: "person",
};

export const GRP: [string, AdminTabKey[]][] = [
  ["", ["dash"]],
  ["المحتوى", ["events", "news", "clubs", "families"]],
  ["المتابعة", ["reqs", "club_members", "family_members"]],
  ["الإدارة", ["offices", "colleges", "users"]],
  ["الحساب", ["profile"]],
];

export const ROLES: Record<string, string> = {
  LEADER: "مسؤول النظام",
  LEADER2: "مسؤول",
  ADMIN: "مشرف",
};

export const REG_STATUS: Record<string, string> = {
  NEW: "جديد",
  ACCEPTED: "مقبول",
  REJECTED: "مرفوض",
};

export const MB_STATUS: Record<string, string> = {
  NEW: "قيد المراجعة",
  ACCEPTED: "مقبول",
  REJECTED: "مرفوض",
};

export const TITLES = ["د.", "أ.د.", "أ.م.د.", "أ.", "م."];
