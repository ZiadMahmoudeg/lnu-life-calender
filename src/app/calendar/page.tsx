"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ARABIC_DAYS,
  ARABIC_MONTHS,
  formatDateArabic,
  formatTime12,
  CATEGORY_MAP,
  MODE_MAP,
} from "@/lib/ui-helpers";

type EventItem = {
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
  mode: string;
  canRegister: boolean;
  closedReason: string | null;
  closedMessage: string | null;
  organizer?: { name: string };
  supervisor?: string;
  regEndDate?: string | null;
  regEndTime?: string | null;
};

type ViewMode = "month" | "week" | "list";

export default function CalendarPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>("month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState("");
  const [selectedDayEvents, setSelectedDayEvents] = useState<{ day: string; list: EventItem[] } | null>(null);

  useEffect(() => {
    fetch("/api/events")
      .then((r) => r.json())
      .then((json) => {
        const data = json?.data ?? json;
        if (Array.isArray(data)) setEvents(data);
      })
      .catch((err) => console.error("Error fetching events:", err))
      .finally(() => setLoading(false));
  }, []);

  // Filtered events
  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((a) => {
      const matchCat = !category || a.category?.toUpperCase() === category.toUpperCase() || (a.categories && a.categories.includes(category));
      const matchMode = !mode || a.mode?.toLowerCase() === "both" || a.mode?.toLowerCase() === mode.toLowerCase();
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        (a.place && a.place.toLowerCase().includes(q)) ||
        (a.organizer?.name && a.organizer.name.toLowerCase().includes(q));
      return matchCat && matchMode && matchQ;
    });
  }, [events, search, category, mode]);

  // Events mapped by ISO date (YYYY-MM-DD)
  const eventsByDate = useMemo(() => {
    const map: Record<string, EventItem[]> = {};
    filteredEvents.forEach((ev) => {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    });
    return map;
  }, [filteredEvents]);

  // Navigation handlers
  const handleNav = (direction: -1 | 1 | 0) => {
    if (direction === 0) {
      setCurrentDate(new Date());
      return;
    }
    const d = new Date(currentDate);
    if (view === "week") {
      d.setDate(d.getDate() + direction * 7);
    } else {
      d.setMonth(d.getMonth() + direction);
    }
    setCurrentDate(d);
  };

  const toIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const todayIso = toIso(new Date());

  // Date Range Header Label
  const headerLabel = useMemo(() => {
    const y = currentDate.getFullYear();
    const m = currentDate.getMonth();
    if (view === "week") {
      const dayOfWeek = (currentDate.getDay() + 1) % 7; // Saturday as 0
      const start = new Date(currentDate);
      start.setDate(start.getDate() - dayOfWeek);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return `${start.getDate()} ${ARABIC_MONTHS[start.getMonth()]} - ${end.getDate()} ${ARABIC_MONTHS[end.getMonth()]} ${end.getFullYear()}`;
    }
    return `${ARABIC_MONTHS[m]} ${y}`;
  }, [currentDate, view]);

  // Render an event card
  const renderEventCard = (a: EventItem, isFull = false) => {
    const color = a.color || CATEGORY_MAP[a.category]?.color || "#298084";
    const isPast = a.closedReason === "PAST" || a.date < todayIso;

    return (
      <div
        key={a.id}
        className="cd rw"
        style={{
          borderInlineStart: `4px solid ${color}`,
          opacity: isPast ? 0.92 : 1,
          marginBottom: 8,
        }}
      >
        <div className="fx" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <b>{a.title}</b> <span className="bd">{MODE_MAP[a.mode] || a.mode}</span>{" "}
            <span className="bd" style={{ opacity: 0.85, fontSize: "11px" }}>
              {a.categoryLabel || CATEGORY_MAP[a.category]?.label}
            </span>{" "}
            {isPast && (
              <span className="bd" style={{ background: "rgba(107,114,128,0.12)", color: "#4b5563" }}>
                نشاط منتهٍ
              </span>
            )}
          </div>
        </div>

        <div className="mu sm">
          {formatTime12(a.startTime)} - {formatTime12(a.endTime)} • {a.place}
          {isFull ? ` • ${formatDateArabic(a.date)}` : ""}
        </div>

        {isFull && (
          <>
            <p className="mu sm">{a.description}</p>
            <p className="mu sm">
              تنظيم: {a.organizer?.name} — {a.supervisor}
            </p>
          </>
        )}

        {a.regEndDate && (
          <div className="mu sm" style={{ color: "var(--primary-container)", fontWeight: 600 }}>
            آخر موعد للتسجيل: {formatDateArabic(a.regEndDate)}
            {a.regEndTime ? ` الساعة ${formatTime12(a.regEndTime)}` : ""}
          </div>
        )}

        <div className="fx" style={{ marginTop: 6 }}>
          {a.canRegister ? (
            <>
              <Link className="bt sb" href={`/register?id=${a.id}`}>
                سجّل
              </Link>
              <span className="mu sm">متبقي {a.seatsLeft} مقعد</span>
            </>
          ) : (
            <span
              className="mu sm"
              style={{ fontWeight: 600, color: isPast ? "#6b7280" : "#e11d48" }}
            >
              {a.closedMessage || (isPast ? "انتهى موعد الحدث" : "التسجيل مغلق")}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Month grid calculations
  const monthDays = useMemo(() => {
    const y = currentDate.getFullYear();
    const mo = currentDate.getMonth();
    const firstDay = new Date(y, mo, 1);
    const dayOfWeek = (firstDay.getDay() + 1) % 7; // Sat = 0
    const totalDaysInMonth = new Date(y, mo + 1, 0).getDate();
    const totalSlots = Math.ceil((dayOfWeek + totalDaysInMonth) / 7) * 7;

    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - dayOfWeek);

    const days = [];
    for (let i = 0; i < totalSlots; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const iso = toIso(d);
      days.push({
        date: d,
        iso,
        dayNum: d.getDate(),
        isOtherMonth: d.getMonth() !== mo,
        isToday: iso === todayIso,
        items: eventsByDate[iso] || [],
      });
    }
    return days;
  }, [currentDate, eventsByDate, todayIso]);

  // Week days
  const weekDays = useMemo(() => {
    const dayOfWeek = (currentDate.getDay() + 1) % 7;
    const start = new Date(currentDate);
    start.setDate(start.getDate() - dayOfWeek);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const iso = toIso(d);
      days.push({
        date: d,
        iso,
        dayNum: d.getDate(),
        dayName: ARABIC_DAYS[d.getDay()],
        monthName: ARABIC_MONTHS[d.getMonth()],
        isToday: iso === todayIso,
        items: eventsByDate[iso] || [],
      });
    }
    return days;
  }, [currentDate, eventsByDate, todayIso]);

  // List view items
  const monthPrefix = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
  const listEvents = useMemo(() => {
    return filteredEvents.filter((ev) => ev.date.startsWith(monthPrefix));
  }, [filteredEvents, monthPrefix]);

  return (
    <div className="view" data-view="calendar" id="view-calendar">
      <div className="pg">
        <h1>تقويم الفعاليات والأنشطة الطلابية</h1>
        <p className="mu">اضغط على أي يوم لعرض أنشطته والتسجيل فيها.</p>

        {/* أزرار التحكم في طريقة العرض والتنقل */}
        <div className="fx" style={{ justifyContent: "space-between", margin: "14px 0" }}>
          {/* نمط العرض: شهري / أسبوعي / قائمة */}
          <div className="seg">
            <button
              type="button"
              className={view === "month" ? "on" : ""}
              onClick={() => setView("month")}
            >
              شهري
            </button>
            <button
              type="button"
              className={view === "week" ? "on" : ""}
              onClick={() => setView("week")}
            >
              أسبوعي
            </button>
            <button
              type="button"
              className={view === "list" ? "on" : ""}
              onClick={() => setView("list")}
            >
              قائمة
            </button>
          </div>

          {/* أزرار التنقل: السابق / التالي / اليوم */}
          <div className="fx">
            <button
              aria-label="السابق"
              type="button"
              className="bt b2 sb"
              onClick={() => handleNav(-1)}
            >
              ‹ السابق
            </button>
            <b id="cal-l" style={{ minWidth: 160, textAlign: "center" }}>
              {headerLabel}
            </b>
            <button
              aria-label="التالي"
              type="button"
              className="bt b2 sb"
              onClick={() => handleNav(1)}
            >
              التالي ›
            </button>
            <button type="button" className="bt sb" onClick={() => handleNav(0)}>
              اليوم
            </button>
          </div>
        </div>

        {/* شريط الفلترة والبحث السريع */}
        <div className="cd g4" style={{ padding: 12, marginBottom: 14 }}>
          <input
            className="in"
            id="cal-q"
            placeholder="البحث عن الفعاليات بالاسم أو المكان أو المنظم..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="in"
            id="cal-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">كل التصنيفات</option>
            {Object.entries(CATEGORY_MAP).map(([key, item]) => (
              <option key={key} value={key}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            className="in"
            id="cal-md"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="">كل أنواع المشاركة</option>
            <option value="individual">فردي</option>
            <option value="team">فريق</option>
          </select>
        </div>

        {/* عرض محتوى التقويم حسب النمط المحدد */}
        {loading ? (
          <div className="page-loader">
            <span className="spinner lg" />
            <span className="mu">جاري تحميل الفعاليات والأنشطة...</span>
          </div>
        ) : (
          <div id="cal-b">
            {/* عرض الشهر (Month View) */}
            {view === "month" && (
              <div>
                <div className="g7">
                  {["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"].map(
                    (d) => (
                      <div key={d} className="mu hd">
                        {d}
                      </div>
                    )
                  )}
                </div>
                <div className="g7" style={{ marginTop: 6 }}>
                  {monthDays.map((slot) => (
                    <button
                      key={slot.iso}
                      type="button"
                      className={`cd cell ${slot.isOtherMonth ? "oth" : ""} ${
                        slot.isToday ? "tod" : ""
                      }`}
                      onClick={() =>
                        setSelectedDayEvents({ day: slot.iso, list: slot.items })
                      }
                    >
                      <b>{slot.dayNum}</b>
                      {slot.items.slice(0, 2).map((ev) => (
                        <i
                          key={ev.id}
                          className="chip"
                          style={{
                            background: `${ev.color || CATEGORY_MAP[ev.category]?.color || "#298084"}22`,
                            color: ev.color || CATEGORY_MAP[ev.category]?.color || "#298084",
                          }}
                        >
                          {ev.title}
                        </i>
                      ))}
                      {slot.items.length > 2 && (
                        <i className="mu sm">+{slot.items.length - 2} المزيد</i>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* عرض الأسبوع (Week View) */}
            {view === "week" && (
              <div className="gw">
                {weekDays.map((w) => (
                  <div key={w.iso} className="col">
                    <button
                      type="button"
                      className={`cd dh ${w.isToday ? "tod" : ""}`}
                      onClick={() =>
                        setSelectedDayEvents({ day: w.iso, list: w.items })
                      }
                    >
                      <b>{w.dayName}</b>{" "}
                      <span className="mu">
                        {w.dayNum} {w.monthName}
                      </span>
                    </button>
                    <div className="col">
                      {w.items.length === 0 ? (
                        <span className="mu sm">لا أنشطة</span>
                      ) : (
                        w.items.map((ev) => renderEventCard(ev, false))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* عرض القائمة (List View) */}
            {view === "list" && (
              <div className="col">
                {listEvents.length === 0 ? (
                  <p className="mu">لا توجد فعاليات في هذا الشهر.</p>
                ) : (
                  listEvents.map((ev) => renderEventCard(ev, true))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* نافذة عرض فعاليات اليوم المنبثقة (Day Modal) */}
      {selectedDayEvents && (
        <div id="mdl" onClick={() => setSelectedDayEvents(null)}>
          <div className="cd mb" onClick={(e) => e.stopPropagation()}>
            <button
              className="x"
              type="button"
              onClick={() => setSelectedDayEvents(null)}
            >
              ✕
            </button>
            <h3>{formatDateArabic(selectedDayEvents.day, true)}</h3>
            {selectedDayEvents.list.length === 0 ? (
              <p className="mu">لا توجد فعاليات مسجلة في هذا اليوم.</p>
            ) : (
              <div className="col" style={{ marginTop: 12 }}>
                {selectedDayEvents.list.map((ev) => renderEventCard(ev, true))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
