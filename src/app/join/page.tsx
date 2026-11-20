"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { validEgyptianNID } from "@/lib/ui-helpers";

type GroupItem = {
  id: string;
  type: "CLUB" | "FAMILY";
  name: string;
  head?: string | null;
  description?: string | null;
  organizer?: { name: string };
  supervisor?: string | null;
};

type CollegeItem = {
  id: string;
  name: string;
};

function JoinForm() {
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("id");
  const queryType = (searchParams.get("type") || "").toLowerCase();

  const [joinType, setJoinType] = useState<"club" | "family">("club");
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(preselectedId || "");

  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [college, setCollege] = useState("");
  const [department, setDepartment] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/groups").then((r) => r.json()),
      fetch("/api/meta").then((r) => r.json()),
    ])
      .then(([grpJson, metaJson]) => {
        const grpData = grpJson?.data ?? grpJson;
        if (Array.isArray(grpData)) setGroups(grpData);

        const mData = metaJson?.data ?? metaJson;
        if (mData?.colleges) setColleges(mData.colleges);
      })
      .catch((err) => console.error("Error loading join data:", err));
  }, []);

  // Set initial join type from query or preselected id
  useEffect(() => {
    if (queryType === "family" || queryType === "club") {
      setJoinType(queryType);
    } else if (preselectedId && groups.length > 0) {
      const found = groups.find((g) => g.id === preselectedId);
      if (found) {
        setJoinType(found.type === "FAMILY" ? "family" : "club");
        setSelectedGroupId(found.id);
      }
    }
  }, [queryType, preselectedId, groups]);

  const currentList = useMemo(() => {
    const targetType = joinType === "club" ? "CLUB" : "FAMILY";
    return groups.filter((g) => g.type === targetType);
  }, [groups, joinType]);

  const selectedGroup = useMemo(() => {
    return currentList.find((g) => g.id === selectedGroupId);
  }, [currentList, selectedGroupId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return;

    const er: string[] = [];
    if (!selectedGroupId) er.push(joinType === "club" ? "اختر النادي الطلابي أولاً" : "اختر الأسرة الطلابية أولاً");
    if (fullName.trim().split(/\s+/).filter(Boolean).length < 4) {
      er.push("الاسم يجب أن يكون رباعياً على الأقل كما هو مدون بالبطاقة");
    }
    if (!/^\d{6,14}$/.test(studentId.trim())) er.push("الكود الجامعي غير صحيح (أرقام فقط)");
    if (!validEgyptianNID(nationalId.trim())) {
      er.push("الرقم القومي غير صحيح (يجب أن يتكون من 14 رقماً مصرياً صالحاً)");
    }
    if (!/^01[0125]\d{8}$/.test(phone.trim())) er.push("رقم الموبايل غير صحيح (11 رقماً يبدأ بـ 01)");
    if (!/^01[0125]\d{8}$/.test(whatsapp.trim())) er.push("رقم الواتساب غير صحيح (11 رقماً يبدأ بـ 01)");
    if (!college) er.push("اختر الكلية");
    if (!department.trim()) er.push("اكتب القسم أو البرنامج الأكاديمي");

    if (er.length > 0) {
      setErrors(er);
      return;
    }

    setErrors([]);
    setLoading(true);

    try {
      const res = await fetch("/api/club-memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: selectedGroupId,
          fullName: fullName.trim(),
          studentId: studentId.trim(),
          nationalId: nationalId.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          college,
          department: department.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "تعذر إرسال طلب الانضمام، حاول مرة أخرى");
      }
      setSuccess(true);
    } catch (err: any) {
      setErrors([err.message || "حدث خطأ أثناء إرسال الطلب"]);
    } finally {
      setLoading(false);
    }
  };

  const isClub = joinType === "club";

  if (success) {
    return (
      <div className="cd rw" style={{ textAlign: "center", padding: "40px 20px" }}>
        <span
          className="material-symbols-outlined"
          style={{ fontSize: 64, color: "var(--primary-container)", marginBottom: 12 }}
        >
          check_circle
        </span>
        <h2>تم تقديم طلب الانضمام بنجاح!</h2>
        <p className="mu" style={{ margin: "12px 0 24px" }}>
          سيتم مراجعة طلبك والتواصل معك عبر الواتساب والموبايل لاعتماد عضويتك.
        </p>
        <div>
          <Link className="bt" href="/">
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* تبويبات التبديل بين الأندية والأسر */}
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 24,
          borderBottom: "2px solid #e5e7eb",
          paddingBottom: 12,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setJoinType("club");
            setSelectedGroupId("");
          }}
          className={`bt ${isClub ? "" : "b2"}`}
          style={{ flex: 1, justifyContent: "center", gap: 8, fontSize: 15, padding: 10 }}
        >
          <span className="material-symbols-outlined text-base">groups</span>
          الانضمام لنادٍ طلابي
        </button>
        <button
          type="button"
          onClick={() => {
            setJoinType("family");
            setSelectedGroupId("");
          }}
          className={`bt ${!isClub ? "" : "b2"}`}
          style={{ flex: 1, justifyContent: "center", gap: 8, fontSize: 15, padding: 10 }}
        >
          <span className="material-symbols-outlined text-base">diversity_3</span>
          الانضمام لأسرة طلابية
        </button>
      </div>

      <div style={{ marginBottom: 20 }}>
        <div
          className={`inline-flex items-center gap-2 h-7 px-3 rounded-full ${
            isClub ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-700"
          } text-xs font-bold mb-3`}
        >
          <span className="material-symbols-outlined text-sm">
            {isClub ? "badge" : "diversity_3"}
          </span>
          {isClub ? "عضويات الأندية الطلابية" : "عضويات الأسر الطلابية"}
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8 }}>
          {isClub ? "طلب انضمام لعضوية نادٍ طلابي" : "طلب انضمام لأسرة طلابية"}
        </h1>
        <p className="mu" style={{ fontSize: 14, lineHeight: 1.7 }}>
          {isClub
            ? "الأندية الطلابية هي مساحتك لاكتساب المهارات والقيادة وتنفيذ المبادرات والأنشطة التخصصية. اختر النادي الذي تود الانضمام إليه وسجّل بياناتك ليتم اعتماد عضويتك."
            : "الأسر الطلابية هي مجتمعك الجامعي للمشاركة في الأنشطة الاجتماعية والثقافية والترفيهية والخدمة العامة. اختر الأسرة وسجّل بياناتك ليتم التواصل معك."}
        </p>
      </div>

      {currentList.length === 0 ? (
        <div className="cd fm" style={{ textAlign: "center", padding: "32px 20px" }}>
          <span
            className="material-symbols-outlined"
            style={{ fontSize: 48, color: "#9ca3af", marginBottom: 8 }}
          >
            {isClub ? "groups" : "diversity_3"}
          </span>
          <p className="mu" style={{ fontSize: 16 }}>
            لا توجد {isClub ? "أندية طلابية" : "أسر طلابية"} متاحة للتسجيل حالياً.
          </p>
          <div style={{ marginTop: 16 }}>
            <Link className="bt" href="/">
              العودة للرئيسية
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="cd fm">
          <label>
            ١. اختيار {isClub ? "النادي الطلابي" : "الأسرة الطلابية"}
            <select
              className="in"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
            >
              <option value="">— اختر {isClub ? "النادي" : "الأسرة"} —</option>
              {currentList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {item.organizer?.name}
                </option>
              ))}
            </select>
          </label>

          {/* بطاقة معلومات النادي أو الأسرة */}
          {selectedGroup && (
            <div
              className="cd rw"
              style={{
                background: "rgba(41,128,132,0.05)",
                borderInlineStart: `4px solid ${isClub ? "var(--primary-container)" : "#d97706"}`,
              }}
            >
              <div className="fx" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <b>{selectedGroup.name}</b>
                <span
                  className="bd"
                  style={{
                    background: isClub ? "#e0f2fe" : "#fef3c7",
                    color: isClub ? "#0369a1" : "#92400e",
                  }}
                >
                  {isClub ? "نادي طلابي معتمد" : "أسرة طلابية معتمدة"}
                </span>
              </div>
              <p className="mu sm">{selectedGroup.description}</p>
              <div className="mu sm">
                الجهة: {selectedGroup.organizer?.name}
                {selectedGroup.head ? ` • الرئيس / الرائد: ${selectedGroup.head}` : ""} • المسؤول:{" "}
                {selectedGroup.supervisor}
              </div>
            </div>
          )}

          <div className="g2">
            <label>
              الاسم رباعي (كما هو مدون بالبطاقة)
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
              رقم الموبايل
              <input
                type="tel"
                className="in"
                inputMode="tel"
                placeholder="01xxxxxxxxx"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label>
              رقم الواتساب للتواصل
              <input
                type="tel"
                className="in"
                inputMode="tel"
                placeholder="01xxxxxxxxx"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </label>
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
          </div>

          <label>
            القسم / البرنامج الأكاديمي
            <input
              className="in"
              placeholder="مثال: علوم الحاسب، الذكاء الاصطناعي، طب وجراحة، تكنولوجيا المعلومات..."
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
          </label>

          {/* حقل الحماية من الاسبام */}
          <input
            name="website"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            style={{ display: "none" }}
            tabIndex={-1}
            autoComplete="off"
          />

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
                <span className="spinner" /> جاري إرسال طلب العضوية...
              </>
            ) : (
              `تقديم طلب الانضمام ${isClub ? "للنادي" : "للأسرة"}`
            )}
          </button>
        </form>
      )}
    </div>
  );
}

export default function JoinPage() {
  return (
    <div className="view" data-view="join" id="view-join">
      <div className="pg" style={{ maxWidth: 760 }}>
        <Suspense
          fallback={
            <div className="page-loader">
              <span className="spinner lg" />
              <span className="mu">جاري تحميل صفحة الانضمام...</span>
            </div>
          }
        >
          <JoinForm />
        </Suspense>
      </div>
    </div>
  );
}
