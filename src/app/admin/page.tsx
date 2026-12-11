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
  let initialUser: AdminUser | null = null;
  let colleges: { id: string; name: string }[] = [];
  let ssrFallback = false;

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    const [authUser, meta] = await Promise.all([
      token ? getUserFromToken(token).catch(() => { ssrFallback = true; return null; }) : Promise.resolve(null),
      getCachedMeta().catch(() => ({ colleges: [] as { id: string; name: string }[] })),
    ]);

    colleges = meta.colleges;
    if (authUser) {
      initialUser = (await buildMe(authUser)) as AdminUser;
    }
  } catch (err) {
    console.error("AdminPage SSR warning:", err);
    ssrFallback = true;
  }

  return (
    <AdminDashboard
      initialUser={initialUser}
      initialColleges={colleges}
      ssrFallback={ssrFallback}
    />
  );
}
