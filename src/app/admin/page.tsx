import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getUserFromToken } from "@/lib/auth";
import { getCachedMeta } from "@/lib/cached-data";
import { buildMe } from "@/lib/me";
import { COOKIE_NAME } from "@/lib/session";
import AdminDashboard from "@/components/admin/AdminDashboard";
import type { AdminUser } from "@/components/admin/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مُلتقى | لوحة الإدارة",
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  const [authUser, meta] = await Promise.all([
    getUserFromToken(token),
    getCachedMeta(),
  ]);

  const initialUser: AdminUser | null = authUser
    ? ((await buildMe(authUser)) as AdminUser)
    : null;

  return (
    <AdminDashboard
      initialUser={initialUser}
      initialColleges={meta.colleges}
    />
  );
}
