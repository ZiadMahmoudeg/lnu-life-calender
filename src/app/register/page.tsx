import type { Metadata } from "next";
import { getCachedEvents, getCachedMeta } from "@/lib/cached-data";
import RegisterClient from "@/components/RegisterClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "مُلتقى | التسجيل في نشاط",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const [{ id }, events, meta] = await Promise.all([
    searchParams,
    getCachedEvents(),
    getCachedMeta(),
  ]);

  return (
    <RegisterClient
      initialEvents={events}
      initialColleges={meta.colleges}
      initialYears={meta.years}
      initialEventId={id}
    />
  );
}
