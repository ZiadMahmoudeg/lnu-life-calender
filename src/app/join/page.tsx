import type { Metadata } from "next";
import { getCachedGroups, getCachedMeta } from "@/lib/cached-data";
import JoinClient from "@/components/JoinClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "مُلتقى | الانضمام للأندية والأسر الطلابية",
};

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; type?: string }>;
}) {
  const [{ id, type }, groups, meta] = await Promise.all([
    searchParams,
    getCachedGroups(),
    getCachedMeta(),
  ]);

  return (
    <JoinClient
      initialGroups={groups}
      initialColleges={meta.colleges}
      initialId={id}
      initialType={type?.toLowerCase()}
    />
  );
}
