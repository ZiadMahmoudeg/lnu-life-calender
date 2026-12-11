import type { Metadata } from "next";
import AdminDashboard from "@/components/admin/AdminDashboard";

export const metadata: Metadata = {
  title: "مُلتقى | لوحة الإدارة",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
