import type { Metadata } from "next";
import { getCachedEvents } from "@/lib/cached-data";
import CalendarClient from "@/components/CalendarClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "مُلتقى | تقويم الفعاليات والأنشطة الطلابية",
};

export default async function CalendarPage() {
  const events = await getCachedEvents();
  return <CalendarClient initialEvents={events} />;
}
