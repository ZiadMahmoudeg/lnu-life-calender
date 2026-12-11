"use client";

import { useEffect, useState } from "react";
import { CATEGORY_MAP, validEgyptianNID } from "@/lib/ui-helpers";
import { showToast } from "@/components/Toast";
import {
  adminApi,
  buildScopedReportData,
  exportRequestsReport,
  exportScopedReport,
  printMembershipsReport,
} from "./admin-api";
import {
  PAGE_MAP,
  PG,
  TITLES,
  type AdminCollege,
  type AdminEvent,
  type AdminGroup,
  type AdminMember,
  type AdminNews,
  type AdminOffice,
  type AdminTabKey,
  type AdminUser,
  type OwnerOption,
} from "./types";

/* ── الإطار العام للنوافذ المنبثقة ── */
export function ModalShell({
  onClose,
  children,
}: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div id="mdl" onClick={onClose}>
      <div className="mb cd" onClick={(e) => e.stopPropagation()}>
        <button className="x" type="button" onClick={onClose} aria-label="إغلاق">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

/* ── نافذة تأكيد الحذف ── */
export function ConfirmDeleteModal({
  message,
  onConfirm,
  onClose,
}: {
  message: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <ModalShell onClose={onClose}>
      <h3>{message}</h3>
      <button
        type="button"
        className="bt"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <span className="spinner" /> : "تأكيد"}
      </button>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل حدث ── */
export function EventFormModal({
  event,
  owners,
  onSaved,
  onClose,
}: {
  event?: AdminEvent | null;
  owners: OwnerOption[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const cats = Object.entries(CATEGORY_MAP).map(([key, v]) => ({ key, ...v }));
  const defOwner = event?.organizer?.kind && event.organizer.id
    ? `${event.organizer.kind}:${event.organizer.id}`
    : owners[0]
      ? `${owners[0].kind}:${owners[0].id}`
      : "";
  const initCats = event?.categories?.length
    ? event.categories.map((c) => c.toUpperCase())
    : event?.category
      ? [event.category.toUpperCase()]
      : [cats[0].key];

  const [title, setTitle] = useState(event?.title || "");
  const [selectedCats, setSelectedCats] = useState<string[]>(initCats);
  const [date, setDate] = useState(event?.date || "");
  const [startTime, setStartTime] = useState(event?.startTime || "10:00");
  const [endTime, setEndTime] = useState(event?.endTime || "12:00");
  const [place, setPlace] = useState(event?.place || "");
  const [capacity, setCapacity] = useState(String(event?.capacity || 50));
  const [regEndDate, setRegEndDate] = useState(event?.regEndDate || "");
  const [regEndTime, setRegEndTime] = useState(event?.regEndTime || "");
  const [ownerVal, setOwnerVal] = useState(defOwner);
  const [mode, setMode] = useState<"INDIVIDUAL" | "TEAM" | "BOTH">(event?.mode || "INDIVIDUAL");
  const [teamMin, setTeamMin] = useState(String(event?.teamMin || 2));
  const [teamMax, setTeamMax] = useState(String(event?.teamMax || 4));
  const [description, setDescription] = useState(event?.description || "");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggleCat = (key: string) => {
    setSelectedCats((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSave = async () => {
    const er: string[] = [];
    if (!title.trim()) er.push("اكتب اسم الحدث");
    if (!date) er.push("اختر التاريخ");
    if (!startTime || !endTime || endTime <= startTime)
      er.push("وقت النهاية يجب أن يكون بعد البداية");
    if (!place.trim()) er.push("اكتب المكان");
    if (!(Number(capacity) > 0)) er.push("السعة غير صحيحة");
    if (mode !== "INDIVIDUAL") {
      if (!(Number(teamMin) >= 2) || Number(teamMax) < Number(teamMin))
        er.push("حدود الفريق غير صحيحة");
    }
    if (regEndDate && date && regEndDate > date) {
      er.push("تاريخ انتهاء التسجيل لا يمكن أن يكون بعد تاريخ الحدث");
    }
    if (!selectedCats.length) er.push("اختر تصنيفاً واحداً على الأقل");
    if (selectedCats.length > 3) er.push("الحد الأقصى للتصنيفات هو 3");
    if (!description.trim()) er.push("اكتب وصف الحدث");
    if (er.length) return setErrors(er);

    const [kind, id] = ownerVal.split(":");
    const body: Record<string, unknown> = {
      title: title.trim(),
      category: selectedCats[0],
      categories: selectedCats,
      date,
      startTime,
      endTime,
      place: place.trim(),
      description: description.trim(),
      capacity: Number(capacity),
      mode,
      regEndDate: regEndDate || null,
      regEndTime: regEndTime || null,
      owner: { kind, id },
      registrationOpen: event ? event.registrationOpen : true,
    };
    if (mode !== "INDIVIDUAL") {
      body.teamMin = Number(teamMin);
      body.teamMax = Number(teamMax);
    }

    setBusy(true);
    setErrors([]);
    try {
      if (event) await adminApi("/admin/events/" + event.id, { method: "PATCH", body });
      else await adminApi("/admin/events", { method: "POST", body });
      await onSaved();
      onClose();
    } catch (e: any) {
      setErrors([e.message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{event ? "تعديل حدث" : "إضافة حدث"}</h3>
      <div className="fm">
        <label>
          اسم الحدث
          <input className="in" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>

        <div className="fm" style={{ margin: "6px 0", padding: 0 }}>
          <label className="sm" style={{ fontWeight: 700 }}>
            التصنيفات (اختر من 1 إلى 3 تصنيفات كحد أقصى):
          </label>
          <div className="cb" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {cats.map((c) => (
              <label
                key={c.key}
                className="op"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  background: "rgba(128,128,128,0.06)",
                  padding: "6px 12px",
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedCats.includes(c.key)}
                  onChange={() => toggleCat(c.key)}
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="g2">
          <label>
            التاريخ
            <input type="date" className="in" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            من
            <input type="time" className="in" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </label>
          <label>
            إلى
            <input type="time" className="in" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </label>
          <label>
            المكان
            <input className="in" value={place} onChange={(e) => setPlace(e.target.value)} />
          </label>
          <label>
            السعة
            <input
              type="number"
              className="in"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </label>
        </div>

        <div className="g2">
          <label>
            تاريخ انتهاء التسجيل (اختياري)
            <input
              type="date"
              className="in"
              value={regEndDate}
              onChange={(e) => setRegEndDate(e.target.value)}
            />
          </label>
          <label>
            وقت انتهاء التسجيل (اختياري)
            <input
              type="time"
              className="in"
              value={regEndTime}
              onChange={(e) => setRegEndTime(e.target.value)}
            />
          </label>
        </div>

        <label>
          الجهة التابع لها (تظهر للجمهور تلقائياً)
          <select className="in" value={ownerVal} onChange={(e) => setOwnerVal(e.target.value)}>
            {owners.map((o) => (
              <option key={`${o.kind}:${o.id}`} value={`${o.kind}:${o.id}`}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          نوع المشاركة
          <select
            className="in"
            value={mode}
            onChange={(e) => setMode(e.target.value as "INDIVIDUAL" | "TEAM" | "BOTH")}
          >
            <option value="INDIVIDUAL">فردي</option>
            <option value="TEAM">فريق فقط</option>
            <option value="BOTH">فردي أو فريق</option>
          </select>
        </label>

        {mode !== "INDIVIDUAL" && (
          <div className="g2">
            <label>
              أقل عدد في الفريق
              <input
                type="number"
                className="in"
                value={teamMin}
                onChange={(e) => setTeamMin(e.target.value)}
              />
            </label>
            <label>
              أكبر عدد
              <input
                type="number"
                className="in"
                value={teamMax}
                onChange={(e) => setTeamMax(e.target.value)}
              />
            </label>
          </div>
        )}

        <label>
          الوصف
          <textarea
            className="in"
            rows={4}
            style={{ height: "auto", padding: 10 }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        {errors.length > 0 && (
          <div className="er">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}

        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل خبر ── */
export function NewsFormModal({
  item,
  owners,
  onSaved,
  onClose,
}: {
  item?: AdminNews | null;
  owners: OwnerOption[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const defOwner = item?.organizer?.kind && item.organizer.id
    ? `${item.organizer.kind}:${item.organizer.id}`
    : owners[0]
      ? `${owners[0].kind}:${owners[0].id}`
      : "";
  const [title, setTitle] = useState(item?.title || "");
  const [body, setBody] = useState(item?.body || "");
  const [ownerVal, setOwnerVal] = useState(defOwner);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!title.trim()) return setErr("اكتب عنوان الخبر");
    if (!body.trim()) return setErr("اكتب نص الخبر");
    const [kind, id] = ownerVal.split(":");
    setBusy(true);
    setErr("");
    try {
      const payload = { title: title.trim(), body: body.trim(), owner: { kind, id } };
      if (item) await adminApi("/admin/news/" + item.id, { method: "PATCH", body: payload });
      else await adminApi("/admin/news", { method: "POST", body: payload });
      await onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{item ? "تعديل خبر" : "نشر خبر"}</h3>
      <div className="fm">
        <label>
          عنوان الخبر
          <input className="in" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          نص الخبر
          <textarea
            className="in"
            rows={4}
            style={{ height: "auto", padding: 10 }}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <label>
          الجهة التابع لها (تظهر للجمهور تلقائياً)
          <select className="in" value={ownerVal} onChange={(e) => setOwnerVal(e.target.value)}>
            {owners.map((o) => (
              <option key={`${o.kind}:${o.id}`} value={`${o.kind}:${o.id}`}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        {err && <div className="er">{err}</div>}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل نادي أو أسرة ── */
export function GroupFormModal({
  type,
  group,
  owners,
  onSaved,
  onClose,
}: {
  type: "CLUB" | "FAMILY";
  group?: AdminGroup | null;
  owners: OwnerOption[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const lbl = type === "CLUB" ? "النادي" : "الأسرة";
  const defOwner = group?.organizer?.kind && group.organizer.id
    ? `${group.organizer.kind}:${group.organizer.id}`
    : owners[0]
      ? `${owners[0].kind}:${owners[0].id}`
      : "";
  const [name, setName] = useState(group?.name || "");
  const [head, setHead] = useState(group?.head || "");
  const [description, setDescription] = useState(group?.description || "");
  const [ownerVal, setOwnerVal] = useState(defOwner);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return setErr("اكتب الاسم");
    if (!description.trim()) return setErr("اكتب نبذة");
    const [kind, id] = ownerVal.split(":");
    setBusy(true);
    setErr("");
    try {
      const payload = {
        type,
        name: name.trim(),
        head: head.trim() || undefined,
        description: description.trim(),
        owner: { kind, id },
      };
      if (group) await adminApi("/admin/groups/" + group.id, { method: "PATCH", body: payload });
      else await adminApi("/admin/groups", { method: "POST", body: payload });
      await onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{group ? `تعديل ${lbl}` : `إضافة ${lbl}`}</h3>
      <div className="fm">
        <label>
          اسم {lbl}
          <input className="in" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          الرئيس
          <input className="in" value={head} onChange={(e) => setHead(e.target.value)} />
        </label>
        <label>
          نبذة
          <textarea
            className="in"
            rows={4}
            style={{ height: "auto", padding: 10 }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label>
          الجهة التابع لها (تظهر للجمهور تلقائياً)
          <select className="in" value={ownerVal} onChange={(e) => setOwnerVal(e.target.value)}>
            {owners.map((o) => (
              <option key={`${o.kind}:${o.id}`} value={`${o.kind}:${o.id}`}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        {err && <div className="er">{err}</div>}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل مكتب ── */
export function OfficeFormModal({
  office,
  onSaved,
  onClose,
}: {
  office?: AdminOffice | null;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(office?.name || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return setErr("اكتب اسم المكتب");
    setBusy(true);
    setErr("");
    try {
      if (office) await adminApi("/admin/offices/" + office.id, { method: "PATCH", body: { name: name.trim() } });
      else await adminApi("/admin/offices", { method: "POST", body: { name: name.trim() } });
      await onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{office ? "تعديل مكتب" : "إضافة مكتب"}</h3>
      <div className="fm">
        <label>
          اسم المكتب
          <input className="in" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {err && <div className="er">{err}</div>}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل كلية ── */
export function CollegeFormModal({
  college,
  onSaved,
  onClose,
}: {
  college?: AdminCollege | null;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(college?.name || "");
  const [programsText, setProgramsText] = useState(
    (college?.programs || []).map((p) => p.name).join("\n"),
  );
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return setErr("اكتب اسم الكلية");
    const programs = programsText
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    setBusy(true);
    setErr("");
    try {
      const body = { name: name.trim(), programs };
      if (college) await adminApi("/admin/colleges/" + college.id, { method: "PATCH", body });
      else await adminApi("/admin/colleges", { method: "POST", body });
      await onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{college ? "تعديل كلية" : "إضافة كلية"}</h3>
      <div className="fm">
        <label>
          اسم الكلية
          <input className="in" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          البرامج (كل برنامج في سطر)
          <textarea
            className="in"
            rows={4}
            style={{ height: "auto", padding: 10 }}
            value={programsText}
            onChange={(e) => setProgramsText(e.target.value)}
          />
        </label>
        {err && <div className="er">{err}</div>}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نموذج إضافة / تعديل مستخدم ── */
const UI_TO_DB_PAGE: Partial<Record<AdminTabKey, string>> = {
  dash: "DASH",
  events: "EVENTS",
  news: "NEWS",
  clubs: "CLUBS",
  families: "FAMILIES",
  reqs: "REQUESTS",
  club_members: "MEMBERSHIPS",
  family_members: "MEMBERSHIPS",
  offices: "OFFICES",
  colleges: "COLLEGES",
};

export function UserFormModal({
  editingUser,
  owners,
  onSaved,
  onClose,
}: {
  editingUser?: AdminUser | null;
  owners: OwnerOption[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const allPages = PG.filter(
    ([k]) => k !== "users" && k !== "profile" && k !== "family_members",
  ).map(([k, label]): [AdminTabKey, string] => [
    k,
    k === "club_members" ? "عضويات الأندية والأسر" : label,
  ]);

  const initScopes = (editingUser?.scopes || []).map((s) => `${s.kind}:${s.id}`);
  const defPages: AdminTabKey[] = ["dash", "events", "news", "clubs", "families", "club_members", "reqs"];
  const initPages: AdminTabKey[] = editingUser
    ? editingUser.role === "LEADER2" && (!editingUser.pages || editingUser.pages.length === 0)
      ? allPages.map(([k]) => k)
      : Array.from(
          new Set(
            (editingUser.pages || [])
              .map((p) => PAGE_MAP[p])
              .filter(
                (p): p is AdminTabKey =>
                  !!p && p !== "family_members" && p !== "users" && p !== "profile",
              ),
          ),
        )
    : defPages;

  const [title, setTitle] = useState(editingUser?.title || "د.");
  const [name, setName] = useState(editingUser?.name || "");
  const [username, setUsername] = useState(editingUser?.username || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"LEADER" | "LEADER2" | "ADMIN">(
    editingUser?.role || "LEADER2",
  );
  const [active, setActive] = useState<boolean>(editingUser?.active ?? true);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(initScopes);
  const [selectedPages, setSelectedPages] = useState<AdminTabKey[]>(initPages);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggleScope = (val: string) =>
    setSelectedScopes((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    );
  const togglePage = (val: AdminTabKey) =>
    setSelectedPages((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    );

  const handleSave = async () => {
    const er: string[] = [];
    if (!name.trim()) er.push("اكتب الاسم");
    if (!username.trim()) er.push("اكتب اسم المستخدم");
    if (!editingUser && !password) er.push("اكتب كلمة المرور للمستخدم الجديد");
    if (password && password.length < 8) er.push("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
    if (er.length) return setErrors(er);

    const scopes = selectedScopes.map((v) => {
      const [kind, id] = v.split(":");
      return { kind, id };
    });
    const pages = Array.from(
      new Set(
        selectedPages
          .map((p) => UI_TO_DB_PAGE[p])
          .filter((p): p is string => Boolean(p)),
      ),
    );

    const body: Record<string, unknown> = {
      title,
      name: name.trim(),
      username: username.trim().toLowerCase(),
      role,
      active,
      scopes,
      pages,
    };
    if (password) body.password = password;

    setBusy(true);
    setErrors([]);
    try {
      if (editingUser) {
        await adminApi("/admin/users/" + editingUser.id, { method: "PATCH", body });
      } else {
        await adminApi("/admin/users", { method: "POST", body });
      }
      await onSaved();
      onClose();
    } catch (e: any) {
      setErrors([e.message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>{editingUser ? "تعديل بيانات المستخدم" : "إضافة مستخدم إداري جديد"}</h3>
      <div className="fm">
        <div className="g2">
          <label>
            اللقب
            <select className="in" value={title} onChange={(e) => setTitle(e.target.value)}>
              {TITLES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            الاسم
            <input className="in" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            اسم المستخدم
            <input
              className="in"
              dir="ltr"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            {editingUser ? "كلمة مرور جديدة (اتركها فارغة للإبقاء)" : "كلمة المرور"}
            <input
              type="password"
              className="in"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </div>

        <label>
          الدور / الصفة
          <select
            className="in"
            value={role}
            onChange={(e) => setRole(e.target.value as "LEADER" | "LEADER2" | "ADMIN")}
          >
            {!editingUser && (
              <option value="LEADER">مسؤول النظام (كامل الصلاحيات — محمي من التعديل)</option>
            )}
            <option value="LEADER2">مسؤول (عام أو على كلية معينة)</option>
            <option value="ADMIN">مشرف (تحدد له الصلاحيات والصفحات بدقة)</option>
          </select>
        </label>

        <label className="op" style={{ marginTop: 4 }}>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />{" "}
          حساب مفعّل (يمكنه تسجيل الدخول)
        </label>

        {role !== "LEADER" && (
          <>
            <div style={{ marginTop: 6 }}>
              <b className="sm">نطاق المسؤول أو المشرف (مكتب / كلية / برنامج)</b>
              <p className="mu sm" style={{ marginBottom: 6 }}>
                إذا لم تحدد أي نطاق، سيعتبر المستخدم «مسؤولاً عاماً» بصلاحية شاملة على كافة الكليات.
              </p>
              <div className="cb">
                {owners.map((o) => {
                  const val = `${o.kind}:${o.id}`;
                  return (
                    <label key={val} className="op">
                      <input
                        type="checkbox"
                        checked={selectedScopes.includes(val)}
                        onChange={() => toggleScope(val)}
                      />{" "}
                      {o.name}
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ marginTop: 6 }}>
              <b className="sm">الصفحات المسموح له بدخولها</b>
              <div className="cb">
                {allPages.map(([val, label]) => (
                  <label key={val} className="op">
                    <input
                      type="checkbox"
                      checked={selectedPages.includes(val)}
                      onChange={() => togglePage(val)}
                    />{" "}
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}

        {errors.length > 0 && (
          <div className="er">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}

        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نافذة تغيير كلمة المرور ── */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    const er: string[] = [];
    if (!currentPassword) er.push("أدخل كلمة المرور الحالية");
    if (!newPassword || newPassword.length < 8)
      er.push("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل");
    if (newPassword !== confirmPassword) er.push("كلمتا المرور غير متطابقتين");
    if (er.length) return setErrors(er);

    setBusy(true);
    setErrors([]);
    try {
      const res = await adminApi<{ message?: string }>("/me/password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      showToast(res?.message || "تم تغيير كلمة المرور بنجاح");
      onClose();
    } catch (e: any) {
      setErrors([e.message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>تغيير كلمة المرور</h3>
      <div className="fm">
        <label>
          كلمة المرور الحالية
          <input
            type="password"
            className="in"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </label>
        <label>
          كلمة المرور الجديدة
          <input
            type="password"
            className="in"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </label>
        <label>
          تأكيد كلمة المرور الجديدة
          <input
            type="password"
            className="in"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </label>
        {errors.length > 0 && (
          <div className="er">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "حفظ كلمة المرور"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نافذة إضافة عضو يدوياً ── */
export function ManualMemberModal({
  type,
  groups,
  colleges,
  onSaved,
  onClose,
}: {
  type: "CLUB" | "FAMILY";
  groups: AdminGroup[];
  colleges: { id: string; name: string }[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const isClub = type === "CLUB";
  const [groupId, setGroupId] = useState(groups[0]?.id || "");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [college, setCollege] = useState(colleges[0]?.name || "");
  const [department, setDepartment] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    const er: string[] = [];
    if (!groupId) er.push("اختر الكيان");
    if (!fullName.trim()) er.push("اكتب الاسم");
    if (!studentId.trim()) er.push("اكتب الكود الجامعي");
    if (!validEgyptianNID(nationalId.trim())) er.push("الرقم القومي غير صحيح");
    if (!/^01[0125]\d{8}$/.test(phone.trim())) er.push("رقم الموبايل غير صحيح");
    if (!/^01[0125]\d{8}$/.test(whatsapp.trim())) er.push("رقم الواتساب غير صحيح");
    if (er.length) return setErrors(er);

    setBusy(true);
    setErrors([]);
    try {
      await adminApi("/admin/memberships", {
        method: "POST",
        body: {
          groupId,
          fullName: fullName.trim(),
          studentId: studentId.trim(),
          nationalId: nationalId.trim(),
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          college,
          department: department.trim() || "عام",
          status: "ACCEPTED",
        },
      });
      showToast("تمت إضافة العضو بنجاح ✓");
      await onSaved();
      onClose();
    } catch (e: any) {
      setErrors([e.message]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>إضافة عضو في {isClub ? "نادٍ طلابي" : "أسرة طلابية"} يدوياً</h3>
      <div className="fm">
        <label>
          {isClub ? "النادي الطلابي" : "الأسرة الطلابية"}
          <select className="in" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <div className="g2">
          <label>
            الاسم رباعي
            <input className="in" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label>
            الكود الجامعي
            <input
              className="in"
              inputMode="numeric"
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
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
            />
          </label>
          <label>
            رقم الموبايل
            <input
              className="in"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label>
            رقم الواتساب
            <input
              className="in"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
            />
          </label>
          <label>
            الكلية
            <select className="in" value={college} onChange={(e) => setCollege(e.target.value)}>
              {colleges.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          القسم / البرنامج
          <input className="in" value={department} onChange={(e) => setDepartment(e.target.value)} />
        </label>
        {errors.length > 0 && (
          <div className="er">
            {errors.map((e, i) => (
              <div key={i}>{e}</div>
            ))}
          </div>
        )}
        <button type="button" className="bt" disabled={busy} onClick={handleSave}>
          {busy ? <span className="spinner" /> : "إضافة العضو"}
        </button>
      </div>
    </ModalShell>
  );
}

/* ── نافذة تصدير تقارير العضويات ── */
export function MembershipExportModal({
  type,
  groups,
  defaultGroupId,
  defaultStatus,
  onClose,
}: {
  type: "CLUB" | "FAMILY";
  groups: AdminGroup[];
  defaultGroupId: string;
  defaultStatus: string;
  onClose: () => void;
}) {
  const isClub = type === "CLUB";
  const [gid, setGid] = useState(defaultGroupId);
  const [st, setSt] = useState(defaultStatus);
  const [busy, setBusy] = useState(false);

  const buildQuery = () => {
    const q = new URLSearchParams();
    if (gid) q.set("groupId", gid);
    else q.set("type", type);
    if (st) q.set("status", st);
    return q.toString();
  };

  const handlePrint = async () => {
    setBusy(true);
    try {
      const rows = await adminApi<AdminMember[]>("/admin/memberships?" + buildQuery());
      onClose();
      await printMembershipsReport(type, gid, st, groups, rows);
    } catch (e: any) {
      showToast(e.message || "تعذر إعداد التقرير", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <h3>📊 استخراج تقرير عضويات {isClub ? "الأندية الطلابية" : "الأسر الطلابية"}</h3>
      <div className="fm">
        <label>
          نطاق التقرير
          <select className="in" value={gid} onChange={(e) => setGid(e.target.value)}>
            <option value="">— {isClub ? "كل الأندية" : "كل الأسر"} —</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          حالة الطلبات
          <select className="in" value={st} onChange={(e) => setSt(e.target.value)}>
            <option value="">كل الحالات</option>
            <option value="ACCEPTED">المقبولين فقط</option>
            <option value="NEW">قيد المراجعة فقط</option>
            <option value="REJECTED">المرفوضين</option>
          </select>
        </label>
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            type="button"
            className="bt"
            style={{ justifyContent: "center", gap: 8 }}
            onClick={() =>
              window.open(`/api/admin/memberships/export?format=xlsx&${buildQuery()}`)
            }
          >
            <span className="material-symbols-outlined">table_view</span>تحميل تقرير Excel (.xlsx)
          </button>
          <button
            type="button"
            className="bt b2"
            style={{ justifyContent: "center", gap: 8 }}
            onClick={() =>
              window.open(`/api/admin/memberships/export?format=csv&${buildQuery()}`)
            }
          >
            <span className="material-symbols-outlined">description</span>تحميل تقرير CSV (.csv)
          </button>
          <button
            type="button"
            className="bt b2"
            disabled={busy}
            style={{ justifyContent: "center", gap: 8 }}
            onClick={handlePrint}
          >
            <span className="material-symbols-outlined">print</span>
            {busy ? "جاري التحضير..." : "معاينة وطباعة التقرير (PDF)"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ── نافذة تقارير الفعاليات حسب النطاق ── */
export function ScopedReportModal({
  user,
  onClose,
}: {
  user: AdminUser;
  onClose: () => void;
}) {
  const isGlobal = !!user.global;
  const [cols, setCols] = useState<{ id: string; name: string }[]>([]);
  const [offs, setOffs] = useState<{ id: string; name: string }[]>([]);
  const [scopeType, setScopeType] = useState<"all" | "c" | "o">(isGlobal ? "all" : "c");
  const [colId, setColId] = useState("");
  const [offId, setOffId] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isGlobal) {
      Promise.all([
        adminApi<AdminCollege[]>("/admin/colleges").catch(() => []),
        adminApi<AdminOffice[]>("/admin/offices").catch(() => []),
      ]).then(([cList, oList]) => {
        const mappedCols = cList.map((c) => ({ id: c.id, name: "كلية " + c.name }));
        const mappedOffs = oList.map((o) => ({ id: o.id, name: o.name }));
        setCols(mappedCols);
        setOffs(mappedOffs);
        if (mappedCols[0]) setColId(mappedCols[0].id);
        if (mappedOffs[0]) setOffId(mappedOffs[0].id);
      });
    } else {
      const cList = (user.scopes || []).filter(
        (s) => s.kind === "college" || s.kind === "program",
      );
      const oList = (user.scopes || []).filter((s) => s.kind === "office");
      setCols(cList);
      setOffs(oList);
      if (cList[0]) {
        setColId(cList[0].id);
        setScopeType("c");
      } else if (oList[0]) {
        setOffId(oList[0].id);
        setScopeType("o");
      }
    }
  }, [isGlobal, user.scopes]);

  const runExport = async (fmt: "pdf" | "docx") => {
    setErr("");
    if (!isGlobal) {
      if (scopeType === "all") return setErr("غير مصرح لك باستخراج تقرير على مستوى الجامعة.");
      if (scopeType === "c" && !cols.some((c) => c.id === colId))
        return setErr("هذه الكلية خارج نطاق صلاحياتك.");
      if (scopeType === "o" && !offs.some((o) => o.id === offId))
        return setErr("هذا المكتب خارج نطاق صلاحياتك.");
    }
    setBusy(true);
    try {
      const allEvents = await adminApi<AdminEvent[]>("/admin/events");
      const name =
        scopeType === "c"
          ? cols.find((c) => c.id === colId)?.name || ""
          : scopeType === "o"
            ? offs.find((o) => o.id === offId)?.name || ""
            : "الجامعة";
      const data = buildScopedReportData(
        user,
        { type: scopeType, id: scopeType === "c" ? colId : offId, name },
        allEvents,
      );
      if (!data.events.length) {
        setErr("لا توجد أحداث ضمن هذا النطاق.");
        return;
      }
      onClose();
      await exportScopedReport(fmt, data);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <div className="rp-box fm">
        <h3>استخراج تقرير</h3>
        <b className="sm">نطاق التقرير</b>
        <label className="op">
          <input
            type="radio"
            name="rp-sc"
            checked={scopeType === "all"}
            disabled={!isGlobal}
            onChange={() => setScopeType("all")}
          />
          الجامعة {!isGlobal && <span className="mu sm">(غير مصرح)</span>}
        </label>
        <label className="op">
          <input
            type="radio"
            name="rp-sc"
            checked={scopeType === "c"}
            disabled={cols.length === 0}
            onChange={() => setScopeType("c")}
          />
          الكلية
        </label>
        <select
          className="in"
          value={colId}
          disabled={scopeType !== "c"}
          onChange={(e) => setColId(e.target.value)}
        >
          {cols.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="op">
          <input
            type="radio"
            name="rp-sc"
            checked={scopeType === "o"}
            disabled={offs.length === 0}
            onChange={() => setScopeType("o")}
          />
          المكتب
        </label>
        <select
          className="in"
          value={offId}
          disabled={scopeType !== "o"}
          onChange={(e) => setOffId(e.target.value)}
        >
          {offs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>

        <b className="sm" style={{ marginTop: 10, display: "block" }}>
          صيغة التصدير
        </b>
        <div className="fx">
          <button
            type="button"
            className="bt"
            disabled={busy}
            onClick={() => runExport("pdf")}
          >
            تصدير PDF
          </button>
          <button
            type="button"
            className="bt b2"
            disabled={busy}
            onClick={() => runExport("docx")}
          >
            تصدير Word (.docx)
          </button>
        </div>
        {err && <div className="er">{err}</div>}
      </div>
    </ModalShell>
  );
}

/* ── نافذة تقرير الطلبات المجمّع ── */
export function RequestsReportModal({
  user,
  onClose,
}: {
  user: AdminUser;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const run = async (fmt: "pdf" | "docx") => {
    setBusy(true);
    try {
      const evs = await adminApi<AdminEvent[]>("/admin/events");
      onClose();
      await exportRequestsReport(fmt, user, evs);
    } catch (e: any) {
      showToast(e.message || "تعذر إنشاء التقرير", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell onClose={onClose}>
      <div className="fm">
        <h3>استخراج تقرير الطلبات</h3>
        <p className="mu sm">اختر صيغة التصدير:</p>
        <div className="fx">
          <button type="button" className="bt" disabled={busy} onClick={() => run("pdf")}>
            تصدير PDF
          </button>
          <button type="button" className="bt b2" disabled={busy} onClick={() => run("docx")}>
            تصدير Word (.docx)
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
