"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  formatDateArabic,
  formatTime12,
  validEgyptianNID,
  MODE_MAP,
} from "@/lib/ui-helpers";

type EventItem = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  place: string;
  mode: string;
  capacity: number;
  seatsLeft: number;
  canRegister: boolean;
  closedReason: string | null;
  closedMessage: string | null;
  teamMin?: number;
  teamMax?: number;
  organizer?: { name: string };
  supervisor?: string;
  regEndDate?: string | null;
  regEndTime?: string | null;
};

type CollegeItem = {
  id: string;
  name: string;
  programs?: { id: string; name: string }[];
};

function RegisterForm() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("id");

  const [events, setEvents] = useState<EventItem[]>([]);
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [years, setYears] = useState<string[]>([
    "الفرقة الأولى",
    "الفرقة الثانية",
    "الفرقة الثالثة",
    "الفرقة الرابعة",
  ]);

  const [selectedEventId, setSelectedEventId] = useState<string>(preselectedId || "");
  const [modeChoice, setModeChoice] = useState<"individual" | "team">("individual");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [year, setYear] = useState("");
  const [college, setCollege] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamMembers, setTeamMembers] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState<{ code: string; title: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/events").then((r) => r.json()),
      fetch("/api/meta").then((r) => r.json()),
    ])
      .then(([evJson, metaJson]) => {
        const evData = evJson?.data ?? evJson;
        if (Array.isArray(evData)) setEvents(evData);

        const mData = metaJson?.data ?? metaJson;
        if (mData?.colleges) setColleges(mData.colleges);
        if (mData?.years) setYears(mData.years);
      })
      .catch((err) => console.error("Error loading register data:", err));
  }, []);

  useEffect(() => {
    if (preselectedId) {
      setSelectedEventId(preselectedId);
    }
  }, [preselectedId]);

  const selectedEvent = useMemo(() => {
    return events.find((e) => e.id === selectedEventId);
  }, [events, selectedEventId]);

  const effectiveMode = useMemo(() => {
    if (!selectedEvent) return "individual";
    if (selectedEvent.mode?.toLowerCase() === "both") return modeChoice;
    return selectedEvent.mode?.toLowerCase() || "individual";
  }, [selectedEvent, modeChoice]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return; // bot detection

    const er: string[] = [];
    if (!selectedEvent) er.push("اختر النشاط أولاً");
    else if (!selectedEvent.canRegister) er.push(selectedEvent.closedMessage || "التسجيل مغلق لهذا النشاط");

    if (fullName.trim().split(/\s+/).filter(Boolean).length < 4) {
      er.push("الاسم يجب أن يكون رباعياً على الأقل كما هو مدون بالبطاقة");
    }
    if (!/^\d{6,14}$/.test(studentId.trim())) {
      er.push("الكود الجامعي غير صحيح (أرقام فقط)");
    }
    if (!validEgyptianNID(nationalId.trim())) {
      er.push("الرقم القومي غير صحيح (يجب أن يتكون من 14 رقماً مصرياً صالحاً)");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      er.push("البريد الإلكتروني غير صحيح");
    }
    if (!/^01[0125]\d{8}$/.test(phone.trim())) {
      er.push("رقم الهاتف غير صحيح (11 رقماً يبدأ بـ 01)");
    }
    if (!year) er.push("اختر الفرقة الدراسية");
    if (!college) er.push("اختر الكلية");

    let membersList: { name: string; studentId: string }[] = [];
    if (selectedEvent && effectiveMode === "team") {
      if (teamName.trim().length < 2) er.push("اكتب اسم الفريق");
      membersList = teamMembers
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => {
          const p = x.split(/\s*[-—,]\s*/);
          return { name: (p[0] || "").trim(), studentId: (p[1] || "").trim() };
        });

      const tmin = selectedEvent.teamMin ?? 2;
      const tmax = selectedEvent.teamMax ?? 5;
      if (membersList.length < tmin - 1 || membersList.length > tmax - 1) {
        er.push(`عدد الأعضاء الإضافيين يجب أن يكون من ${tmin - 1} إلى ${tmax - 1}`);
      }
      if (membersList.some((x) => !x.name || !/^\d{6,14}$/.test(x.studentId))) {
        er.push("اكتب كل عضو في سطر بالصيغة: الاسم - الكود الجامعي");
      }
      if (new Set([studentId, ...membersList.map((x) => x.studentId)]).size < membersList.length + 1) {
        er.push("الأكواد الجامعية يجب ألا تتكرر");
      }
    }

    if (er.length > 0) {
      setErrors(er);
      return;
    }

    setErrors([]);
    setLoading(true);

    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEventId,
          mode: effectiveMode,
          fullName: fullName.trim(),
          studentId: studentId.trim(),
          nationalId: nationalId.trim(),
          email: email.trim(),
          phone: phone.trim(),
          year,
          college,
          teamName: effectiveMode === "team" ? teamName.trim() : undefined,
          members: effectiveMode === "team" ? membersList : undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "حدث خطأ أثناء إرسال طلب التسجيل");
      }
      const data = json?.data ?? json;
      setSuccessData({ code: data.code, title: selectedEvent?.title || "" });
    } catch (err: any) {
      setErrors([err.message || "حدث خطأ أثناء التسجيل"]);
    } finally {
      setLoading(false);
    }
  };

  if (successData) {
    return (
      <div className="cd rw" style={{ textAlign: "center", padding: "40px 20px" }}>
        <span
          className="material-symbols-outlined"
          style={{ fontSize: 64, color: "var(--primary-container)", marginBottom: 12 }}
        >
          check_circle
        </span>
        <h2>تم تقديم طلبك بنجاح!</h2>
        <p className="mu" style={{ margin: "8px 0" }}>
          احتفظ برقم طلبك لمتابعة حالته لدى رعاية الشباب.
        </p>
        <div style={{ fontSize: 28, fontWeight: 700, margin: "16px 0", letterSpacing: 2 }}>
          {successData.code}
        </div>
        <div className="fx" style={{ justifyContent: "center", gap: 12, marginTop: 24 }}>
          <button className="bt" type="button" onClick={() => window.print()}>
            طباعة الطلب
          </button>
          <Link className="bt b2" href="/">
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>التسجيل في نشاط</h1>
      <p className="mu">سجّل بياناتك للمشاركة في أنشطة وفعاليات جامعة الأقصر الأهلية.</p>

      <form onSubmit={handleSubmit} noValidate className="cd fm" style={{ marginTop: 20 }}>
        {/* اختيار النشاط */}
        <label>
          النشاط
          <select
            className="in"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
          >
            <option value="">— اختر النشاط —</option>
            {events.map((a) => (
              <option key={a.id} value={a.id} disabled={!a.canRegister}>
                {a.title} - {formatDateArabic(a.date)} ({MODE_MAP[a.mode] || a.mode})
                {!a.canRegister ? ` - ${a.closedMessage || "مغلق"}` : ""}
              </option>
            ))}
          </select>
        </label>

        {/* بطاقة معلومات النشاط المحدد */}
        {selectedEvent && (
          <div className="cd rw" style={{ background: "rgba(41,128,132,0.04)" }}>
            <b>{selectedEvent.title}</b>
            <div className="mu sm">
              {formatDateArabic(selectedEvent.date)} • {formatTime12(selectedEvent.startTime)} -{" "}
              {formatTime12(selectedEvent.endTime)} • {selectedEvent.place}
            </div>
            <div className="mu sm">
              الجهة: {selectedEvent.organizer?.name} • المشرف: {selectedEvent.supervisor} • متبقي{" "}
              {selectedEvent.seatsLeft} مقعد
              {selectedEvent.regEndDate && (
                <span style={{ color: "var(--primary-container)", fontWeight: 600 }}>
                  {" "}
                  • آخر موعد: {formatDateArabic(selectedEvent.regEndDate)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* نوع المشاركة إذا كان النشاط يقبل الاثنين */}
        {selectedEvent?.mode?.toLowerCase() === "both" && (
          <div className="fx" style={{ gap: 20 }}>
            <span style={{ fontWeight: 700 }}>نوع المشاركة:</span>
            <label className="op">
              <input
                type="radio"
                name="rm"
                checked={modeChoice === "individual"}
                onChange={() => setModeChoice("individual")}
              />{" "}
              فردي
            </label>
            <label className="op">
              <input
                type="radio"
                name="rm"
                checked={modeChoice === "team"}
                onChange={() => setModeChoice("team")}
              />{" "}
              فريق
            </label>
          </div>
        )}

        {/* البيانات الشخصية والجامعية */}
        <div className="g2">
          <label>
            الاسم رباعي
            <input
              className="in"
              placeholder="اكتب اسمك رباعياً"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>
          <label>
            الكود الجامعي
            <input
              className="in"
              inputMode="numeric"
              placeholder="الكود الجامعي للأقصر الأهلية"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </label>
          <label>
            الرقم القومي (14 رقماً)
            <input
              className="in"
              inputMode="numeric"
              maxLength={14}
              placeholder="14 رقماً مصرياً صالحاً"
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
            />
          </label>
          <label>
            البريد الإلكتروني
            <input
              type="email"
              className="in"
              dir="ltr"
              placeholder="student@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            رقم الهاتف
            <input
              type="tel"
              className="in"
              placeholder="01xxxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label>
            الفرقة الدراسية
            <select className="in" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">— اختر الفرقة —</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          الكلية
          <select className="in" value={college} onChange={(e) => setCollege(e.target.value)}>
            <option value="">— اختر الكلية —</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        {/* بيانات الفريق إن كانت المشاركة جماعية */}
        {effectiveMode === "team" && selectedEvent && (
          <div id="r-team" style={{ borderTop: "1px dashed #E5E7EB", paddingTop: 16 }}>
            <label>
              اسم الفريق
              <input
                className="in"
                placeholder="اسم الفريق"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
            </label>
            <label style={{ marginTop: 12 }}>
              أعضاء الفريق
              <small className="mu">
                اكتب من {(selectedEvent.teamMin ?? 2) - 1} إلى {(selectedEvent.teamMax ?? 5) - 1} أعضاء
                إضافيين (سطر لكل عضو: الاسم - الكود الجامعي)
              </small>
              <textarea
                className="in"
                style={{ height: 100, padding: 10 }}
                placeholder="أحمد علي محمد - 20260012&#10;محمود حسن إبراهيم - 20260034"
                value={teamMembers}
                onChange={(e) => setTeamMembers(e.target.value)}
              />
            </label>
          </div>
        )}

        {/* حقل الحماية من الاسبام */}
        <input
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          style={{ display: "none" }}
          tabIndex={-1}
          autoComplete="off"
        />

        {/* عرض الأخطاء */}
        {errors.length > 0 && (
          <div className="er">
            {errors.map((msg, i) => (
              <div key={i}>• {msg}</div>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="bt"
          style={{ width: "100%", justifyContent: "center", gap: 8 }}
        >
          {loading ? (
            <>
              <span className="spinner" /> جاري إرسال الطلب...
            </>
          ) : (
            "تأكيد التسجيل"
          )}
        </button>
      </form>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="view" data-view="register" id="view-register">
      <div className="pg" style={{ maxWidth: 760 }}>
        <Suspense
          fallback={
            <div className="page-loader">
              <span className="spinner lg" />
              <span className="mu">جاري تحميل صفحة التسجيل...</span>
            </div>
          }
        >
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
