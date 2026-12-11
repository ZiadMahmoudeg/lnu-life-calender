"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDateArabic, formatTime12, MODE_MAP } from "@/lib/ui-helpers";
import { showToast } from "@/components/Toast";
import { adminApi, printEventRegistrations } from "./admin-api";
import {
  ChangePasswordModal,
  CollegeFormModal,
  ConfirmDeleteModal,
  EventFormModal,
  GroupFormModal,
  ManualMemberModal,
  MembershipExportModal,
  NewsFormModal,
  OfficeFormModal,
  RequestsReportModal,
  ScopedReportModal,
  UserFormModal,
} from "./AdminModals";
import {
  GRP,
  ICO,
  MB_STATUS,
  PAGE_MAP,
  PG,
  REG_STATUS,
  ROLES,
  type AdminCollege,
  type AdminEvent,
  type AdminGroup,
  type AdminMember,
  type AdminNews,
  type AdminOffice,
  type AdminRegistration,
  type AdminStats,
  type AdminTabKey,
  type AdminUser,
  type OwnerOption,
} from "./types";

type ModalState =
  | null
  | { type: "event"; item?: AdminEvent | null }
  | { type: "news"; item?: AdminNews | null }
  | { type: "group"; groupType: "CLUB" | "FAMILY"; item?: AdminGroup | null }
  | { type: "office"; item?: AdminOffice | null }
  | { type: "college"; item?: AdminCollege | null }
  | { type: "user"; item?: AdminUser | null }
  | { type: "password" }
  | { type: "scoped_report" }
  | { type: "requests_report" }
  | { type: "manual_member"; memberType: "CLUB" | "FAMILY" }
  | { type: "export_members"; memberType: "CLUB" | "FAMILY" }
  | { type: "confirm_delete"; label: string; endpoint: string };

export default function AdminDashboard({
  initialUser = null,
  initialColleges = [],
}: {
  initialUser?: AdminUser | null;
  initialColleges?: { id: string; name: string }[];
}) {
  const [user, setUser] = useState<AdminUser | null>(initialUser);
  const [checkingSession, setCheckingSession] = useState<boolean>(!initialUser);
  const [collegesMeta, setCollegesMeta] = useState<{ id: string; name: string }[]>(initialColleges);

  // Login form state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Layout state
  const [tab, setTab] = useState<AdminTabKey>("dash");
  const [miniSidebar, setMiniSidebar] = useState(false);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  // Tab data states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [news, setNews] = useState<AdminNews[]>([]);
  const [groups, setGroups] = useState<AdminGroup[]>([]);
  const [offices, setOffices] = useState<AdminOffice[]>([]);
  const [colleges, setColleges] = useState<AdminCollege[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [members, setMembers] = useState<AdminMember[]>([]);

  // Event Registrations View state
  const [evDetail, setEvDetail] = useState<AdminEvent | null>(null);
  const [evRegs, setEvRegs] = useState<AdminRegistration[]>([]);
  const [regSearch, setRegSearch] = useState("");
  const [regStatusFilter, setRegStatusFilter] = useState("");

  // Memberships Filter state
  const [mbGroupFilter, setMbGroupFilter] = useState("");
  const [mbStatusFilter, setMbStatusFilter] = useState("");

  // Active modal
  const [modal, setModal] = useState<ModalState>(null);

  // Compute allowed pages for current user matching backend auth.canPage()
  const allowedPages = useMemo(() => {
    if (!user) return [];
    if (user.role === "LEADER") return PG;

    const userPages = Array.isArray(user.pages) ? user.pages : [];
    const rawPages =
      user.role === "LEADER2" && userPages.length === 0
        ? Object.keys(PAGE_MAP).filter((p) => p !== "USERS")
        : userPages.filter((p) => p !== "USERS");

    const keys = new Set<AdminTabKey>(["profile"]);
    for (const p of rawPages) {
      if (p === "MEMBERSHIPS") {
        keys.add("club_members");
        keys.add("family_members");
      } else {
        const mapped = PAGE_MAP[p];
        if (mapped && mapped !== "users") keys.add(mapped);
      }
      if (p === "CLUBS") keys.add("club_members");
      if (p === "FAMILIES") keys.add("family_members");
    }
    return PG.filter(([k]) => keys.has(k));
  }, [user]);

  const canViewRegs = useMemo(
    () => allowedPages.some(([k]) => k === "reqs"),
    [allowedPages],
  );

  const activeTab: AdminTabKey = useMemo(() => {
    if (allowedPages.some(([k]) => k === tab)) return tab;
    return allowedPages[0]?.[0] || "profile";
  }, [allowedPages, tab]);

  const tabTitleMap = useMemo(() => Object.fromEntries(PG) as Record<AdminTabKey, string>, []);

  const ensureOwners = useCallback(async () => {
    if (owners.length > 0) return owners;
    try {
      const list = await adminApi<OwnerOption[]>("/admin/owners");
      setOwners(list);
      return list;
    } catch {
      return [];
    }
  }, [owners]);

  // Load current tab data
  const loadTabData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      if (selectedEventId) {
        const res = await adminApi<{ event: AdminEvent; registrations: AdminRegistration[] }>(
          `/admin/events/${selectedEventId}/registrations`,
        );
        setEvDetail(res?.event || null);
        setEvRegs(Array.isArray(res?.registrations) ? res.registrations : []);
      } else if (activeTab === "dash") {
        const [st, evs] = await Promise.all([
          adminApi<AdminStats>("/admin/stats"),
          adminApi<AdminEvent[]>("/admin/events?limit=20"),
        ]);
        setStats(st || null);
        setEvents(Array.isArray(evs) ? evs : []);
      } else if (activeTab === "events" || activeTab === "reqs") {
        const rows = await adminApi<AdminEvent[]>("/admin/events");
        setEvents(Array.isArray(rows) ? rows : []);
      } else if (activeTab === "news") {
        const rows = await adminApi<AdminNews[]>("/admin/news");
        setNews(Array.isArray(rows) ? rows : []);
      } else if (activeTab === "clubs" || activeTab === "families") {
        const type = activeTab === "clubs" ? "CLUB" : "FAMILY";
        const rows = await adminApi<AdminGroup[]>(`/admin/groups?type=${type}`);
        setGroups(Array.isArray(rows) ? rows : []);
      } else if (activeTab === "club_members" || activeTab === "family_members") {
        const type = activeTab === "club_members" ? "CLUB" : "FAMILY";
        const q = new URLSearchParams();
        if (mbGroupFilter) q.set("groupId", mbGroupFilter);
        else q.set("type", type);
        if (mbStatusFilter) q.set("status", mbStatusFilter);

        const [grpRows, mbRows] = await Promise.all([
          adminApi<AdminGroup[]>(`/admin/groups?type=${type}`),
          adminApi<AdminMember[]>(`/admin/memberships?${q.toString()}`),
        ]);
        setGroups(Array.isArray(grpRows) ? grpRows : []);
        setMembers(Array.isArray(mbRows) ? mbRows : []);
      } else if (activeTab === "offices") {
        const rows = await adminApi<AdminOffice[]>("/admin/offices");
        setOffices(Array.isArray(rows) ? rows : []);
      } else if (activeTab === "colleges") {
        const rows = await adminApi<AdminCollege[]>("/admin/colleges");
        setColleges(Array.isArray(rows) ? rows : []);
      } else if (activeTab === "users") {
        const rows = await adminApi<AdminUser[]>("/admin/users");
        setUsers(Array.isArray(rows) ? rows : []);
      }
    } catch (e: any) {
      if (e.status === 401) {
        setUser(null);
      } else {
        setError(e.message || "حدث خطأ أثناء تحميل البيانات");
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedEventId, activeTab, mbGroupFilter, mbStatusFilter]);

  useEffect(() => {
    if (user) {
      loadTabData();
    }
  }, [user, loadTabData]);

  useEffect(() => {
    if (!initialUser) {
      let active = true;
      Promise.all([
        adminApi<{ user: AdminUser } | AdminUser>("/me").catch(() => null),
        collegesMeta.length === 0
          ? adminApi<{ colleges: { id: string; name: string }[] }>("/meta").catch(() => null)
          : Promise.resolve(null),
      ])
        .then(([meRes, metaRes]) => {
          if (!active) return;
          if (meRes && typeof meRes === "object") {
            const u = "user" in meRes ? meRes.user : meRes;
            if (u && typeof u === "object" && "id" in u) setUser(u);
          }
          if (metaRes && Array.isArray(metaRes.colleges)) {
            setCollegesMeta(metaRes.colleges);
          }
        })
        .finally(() => {
          if (active) setCheckingSession(false);
        });
      return () => {
        active = false;
      };
    }
  }, [initialUser, collegesMeta.length]);

  // Background owners prefetch
  useEffect(() => {
    if (user && owners.length === 0) {
      adminApi<OwnerOption[]>("/admin/owners")
        .then(setOwners)
        .catch(() => {});
    }
  }, [user, owners.length]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginBusy) return;
    if (!loginUsername.trim() || !loginPassword.trim()) {
      setLoginError("يرجى إدخال اسم المستخدم وكلمة المرور");
      return;
    }
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await adminApi<{ user: AdminUser } | AdminUser>("/auth/login", {
        method: "POST",
        body: { username: loginUsername.trim(), password: loginPassword.trim() },
      });
      const loggedUser =
        res && typeof res === "object" && "user" in res
          ? (res as { user: AdminUser }).user
          : (res as AdminUser);
      if (loggedUser && typeof loggedUser === "object" && "id" in loggedUser) {
        setUser(loggedUser);
      } else {
        throw new Error("استجابة تسجيل الدخول غير صالحة");
      }
    } catch (err: any) {
      setLoginError(err.message || "بيانات الدخول غير صحيحة");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminApi("/auth/logout", { method: "POST" });
    } catch {}
    setUser(null);
    setSelectedEventId(null);
    setOwners([]);
  };

  const handleToggleReg = async (ev: AdminEvent) => {
    try {
      await adminApi(`/admin/events/${ev.id}`, {
        method: "PATCH",
        body: { registrationOpen: !ev.registrationOpen },
      });
      showToast(ev.registrationOpen ? "تم إغلاق التسجيل" : "تم فتح التسجيل");
      await loadTabData();
    } catch (e: any) {
      showToast(e.message, true);
    }
  };

  const handleRegStatus = async (id: string, status: "ACCEPTED" | "REJECTED") => {
    try {
      await adminApi(`/admin/registrations/${id}`, { method: "PATCH", body: { status } });
      await loadTabData();
    } catch (e: any) {
      showToast(e.message, true);
    }
  };

  const handleRegDelete = async (id: string) => {
    try {
      await adminApi(`/admin/registrations/${id}`, { method: "DELETE" });
      await loadTabData();
    } catch (e: any) {
      showToast(e.message, true);
    }
  };

  const handleMemberStatus = async (id: string, status: "ACCEPTED" | "REJECTED") => {
    try {
      await adminApi(`/admin/memberships/${id}`, { method: "PATCH", body: { status } });
      showToast(status === "ACCEPTED" ? "تم قبول طلب العضوية ✓" : "تم رفض طلب العضوية");
      await loadTabData();
    } catch (e: any) {
      showToast(e.message, true);
    }
  };

  const handleMemberDelete = async (id: string) => {
    try {
      await adminApi(`/admin/memberships/${id}`, { method: "DELETE" });
      showToast("تم حذف العضوية بنجاح");
      await loadTabData();
    } catch (e: any) {
      showToast(e.message, true);
    }
  };

  const openEventModal = async (item?: AdminEvent | null) => {
    const list = await ensureOwners();
    if (!item && list.length === 0) {
      showToast("ليس لديك صلاحية لإضافة أحداث في أي نطاق", true);
      return;
    }
    if (item) {
      try {
        const fresh = await adminApi<AdminEvent>(`/admin/events/${item.id}`);
        setModal({ type: "event", item: fresh });
      } catch (e: any) {
        showToast(e.message || "هذا الحدث خارج نطاق صلاحياتك", true);
      }
    } else {
      setModal({ type: "event", item: null });
    }
  };

  const openNewsModal = async (item?: AdminNews | null) => {
    const list = await ensureOwners();
    if (!item && list.length === 0) {
      showToast("ليس لديك صلاحية لنشر أخبار في أي نطاق", true);
      return;
    }
    setModal({ type: "news", item: item || null });
  };

  const openGroupModal = async (groupType: "CLUB" | "FAMILY", item?: AdminGroup | null) => {
    const list = await ensureOwners();
    if (!item && list.length === 0) {
      showToast("ليس لديك صلاحية لإضافة عناصر في أي نطاق", true);
      return;
    }
    setModal({ type: "group", groupType, item: item || null });
  };

  const openUserModal = async (item?: AdminUser | null) => {
    if (item && item.role === "LEADER") {
      showToast("لا يمكن تعديل حساب مسؤول النظام، الحساب محمي تماماً", true);
      return;
    }
    await ensureOwners();
    setModal({ type: "user", item: item || null });
  };

  const filteredEvRegs = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return evRegs.filter((x) => {
      const matchSt = !regStatusFilter || x.status === regStatusFilter;
      const matchQ =
        !q ||
        `${x.name} ${x.studentId} ${x.nationalId || ""} ${x.code}`.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  }, [evRegs, regSearch, regStatusFilter]);

  /* ── 1. شاشة تسجيل الدخول ── */
  if (checkingSession) {
    return (
      <div className="view" data-view="admin" id="view-admin">
        <div className="pg">
          <div className="page-loader">
            <span className="spinner lg" />
            <span className="mu sm">جاري التحقق من الجلسة...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="view" data-view="admin" id="view-admin">
        <div className="pg">
          <form onSubmit={handleLogin} className="cd fm" style={{ maxWidth: 380, margin: "40px auto" }}>
            <b>دخول فريق الإدارة</b>
            <input
              id="a-u"
              className="in"
              placeholder="اسم المستخدم"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
            />
            <input
              id="a-pw"
              type="password"
              className="in"
              placeholder="كلمة المرور"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
            <button
              type="submit"
              className="bt"
              disabled={loginBusy}
              style={{ width: "100%", justifyContent: "center", gap: 8 }}
            >
              {loginBusy ? (
                <>
                  <span className="spinner" /> جاري التحقق...
                </>
              ) : (
                "دخول"
              )}
            </button>
            {loginError && <span className="er">{loginError}</span>}
          </form>
        </div>
      </div>
    );
  }

  /* ── بطاقات الأحداث (Dash & Reqs) ── */
  const renderEventCards = (list: AdminEvent[]) => {
    if (!list.length) return <p className="mu">لا توجد أحداث.</p>;
    return (
      <div className="g3">
        {list.map((a) => {
          const rs = a.registrations || { total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 };
          return (
            <button
              key={a.id}
              type="button"
              className="cd rw ec"
              style={!canViewRegs ? { cursor: "default" } : undefined}
              onClick={() => {
                if (!canViewRegs) return;
                setSelectedEventId(a.id);
                setRegSearch("");
                setRegStatusFilter("");
                setOpenDrawer(false);
              }}
            >
              <b>{a.title}</b>
              <span className="mu sm">
                {formatDateArabic(a.date)} • {a.organizer?.name}
              </span>
              {a.regEndDate && (
                <span className="mu sm" style={{ fontSize: 11, color: "var(--primary-container)" }}>
                  آخر موعد: {formatDateArabic(a.regEndDate)}
                  {a.regEndTime ? ` ${formatTime12(a.regEndTime)}` : ""}
                </span>
              )}
              <span className="fx">
                <span className="bd">{rs.total ?? 0} طلب</span>
                {rs.NEW > 0 && <span className="bd nw">{rs.NEW} جديد</span>}
                <span className="bd">
                  {a.seatsTaken ?? 0}/{a.capacity} مقعد
                </span>
                <span className={`bd${a.registrationOpen ? "" : " cl"}`}>
                  {a.registrationOpen ? "التسجيل مفتوح" : "التسجيل مغلق"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  /* ── 2. واجهة لوحة التحكم الكاملة ── */
  return (
    <div className="view" data-view="admin" id="view-admin">
      <div className="pg">
        <div className={`adm${miniSidebar ? " mini" : ""}${openDrawer ? " open" : ""}`}>
          {/* الشريط الجانبي */}
          <aside className="sbar">
            <div
              className="uc"
              onClick={() => {
                setTab("profile");
                setSelectedEventId(null);
                setOpenDrawer(false);
              }}
              style={{ cursor: "pointer" }}
              title="عرض الملف الشخصي"
            >
              <b>{user.fullName || user.name}</b>
              <span className="bd">{ROLES[user.role] || user.role}</span>
            </div>

            {GRP.map(([grpName, keys]) => {
              const items = keys.filter((k) => allowedPages.some(([pk]) => pk === k));
              if (!items.length) return null;
              return (
                <div key={grpName || "main"} className="sg">
                  {grpName && <small className="mu lb">{grpName}</small>}
                  {items.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`si${activeTab === k && !selectedEventId ? " on" : ""}`}
                      onClick={() => {
                        setTab(k);
                        setSelectedEventId(null);
                        setMbGroupFilter("");
                        setMbStatusFilter("");
                        setOpenDrawer(false);
                      }}
                    >
                      <span className="material-symbols-outlined">{ICO[k]}</span>
                      <span className="lb">{tabTitleMap[k]}</span>
                    </button>
                  ))}
                </div>
              );
            })}

            <div className="sg" style={{ marginTop: "auto" }}>
              <button
                type="button"
                className="si"
                onClick={() => setMiniSidebar((v) => !v)}
              >
                <span className="material-symbols-outlined">menu_open</span>
                <span className="lb">تصغير القائمة</span>
              </button>
              <button type="button" className="si" onClick={handleLogout}>
                <span className="material-symbols-outlined">logout</span>
                <span className="lb">خروج</span>
              </button>
            </div>
          </aside>

          {/* المحتوى الرئيسي */}
          <div className="am">
            <div className="fx at">
              <button
                type="button"
                className="bt b2 sb2"
                onClick={() => setOpenDrawer((v) => !v)}
              >
                ☰ القائمة
              </button>
              <h1>{selectedEventId ? "مسجلو الحدث" : tabTitleMap[activeTab]}</h1>
            </div>

            <div id="adm-b">
              {loading ? (
                <div className="page-loader">
                  <span className="spinner lg" />
                  <span className="mu sm">جاري التحميل...</span>
                </div>
              ) : error ? (
                <p className="er">{error}</p>
              ) : selectedEventId ? (
                /* ─── عرض مسجلي حدث محدد ─── */
                <div>
                  <button
                    type="button"
                    className="bt b2 sb"
                    onClick={() => setSelectedEventId(null)}
                  >
                    ‹ رجوع
                  </button>

                  {evDetail && (
                    <div className="cd fm" style={{ margin: "12px 0" }}>
                      <div className="fx" style={{ justifyContent: "space-between" }}>
                        <div>
                          <h2 style={{ fontSize: 20, fontWeight: 700 }}>{evDetail.title}</h2>
                          <div className="mu sm">
                            {formatDateArabic(evDetail.date)} • {formatTime12(evDetail.startTime)} -{" "}
                            {formatTime12(evDetail.endTime)} • {evDetail.place}
                          </div>
                          <div className="mu sm">
                            {evDetail.organizer?.name} — {evDetail.supervisor}
                            {evDetail.regEndDate && (
                              <>
                                {" "}
                                •{" "}
                                <span style={{ color: "var(--primary-container)", fontWeight: 600 }}>
                                  آخر موعد للتسجيل: {formatDateArabic(evDetail.regEndDate)}
                                  {evDetail.regEndTime
                                    ? ` ${formatTime12(evDetail.regEndTime)}`
                                    : ""}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="fx">
                          <span className="sm">
                            التسجيل {evDetail.registrationOpen ? "مفتوح" : "مغلق"}
                          </span>
                          <button
                            type="button"
                            className={`tg${evDetail.registrationOpen ? " on" : ""}`}
                            onClick={() => handleToggleReg(evDetail)}
                            aria-label="تبديل التسجيل"
                          >
                            <i />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="fx" style={{ marginBottom: 10 }}>
                    <input
                      className="in"
                      style={{ maxWidth: 260 }}
                      placeholder="بحث بالاسم أو الرقم الجامعي"
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                    />
                    <select
                      className="in"
                      style={{ maxWidth: 170 }}
                      value={regStatusFilter}
                      onChange={(e) => setRegStatusFilter(e.target.value)}
                    >
                      <option value="">كل الحالات</option>
                      {Object.entries(REG_STATUS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <span style={{ flex: 1 }} />
                    <button
                      type="button"
                      className="bt"
                      onClick={() =>
                        window.open(`/api/admin/events/${selectedEventId}/export?format=xlsx`)
                      }
                    >
                      تصدير Excel
                    </button>
                    <button
                      type="button"
                      className="bt b2"
                      onClick={() =>
                        printEventRegistrations(evDetail?.title || "", filteredEvRegs)
                      }
                    >
                      تصدير PDF
                    </button>
                    <button
                      type="button"
                      className="bt b2"
                      onClick={() =>
                        window.open(`/api/admin/events/${selectedEventId}/export?format=csv`)
                      }
                    >
                      CSV
                    </button>
                  </div>

                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>مقدّم الطلب</th>
                          <th>الكلية / الفرقة</th>
                          <th>التواصل</th>
                          <th>النوع</th>
                          <th>الحالة</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEvRegs.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="mu">
                              لا يوجد مسجلون بعد.
                            </td>
                          </tr>
                        ) : (
                          filteredEvRegs.map((x, i) => (
                            <tr key={x.id}>
                              <td>{i + 1}</td>
                              <td>
                                {x.name}
                                <br />
                                <span className="mu sm" dir="ltr">
                                  كود: {x.studentId}
                                  {x.nationalId ? ` • قومي: ${x.nationalId}` : ""}
                                </span>
                                {x.mode === "TEAM" && (
                                  <>
                                    <br />
                                    <span className="mu sm">
                                      الفريق: {x.teamName} —{" "}
                                      {(x.members || []).map((m) => m.name).join("، ")}
                                    </span>
                                  </>
                                )}
                              </td>
                              <td>
                                {x.college}
                                <br />
                                <span className="mu sm">{x.year}</span>
                              </td>
                              <td className="sm" dir="ltr">
                                {x.phone}
                                <br />
                                {x.email}
                              </td>
                              <td>{x.mode === "TEAM" ? `فريق (${x.participants})` : "فردي"}</td>
                              <td>{REG_STATUS[x.status] || x.status}</td>
                              <td className="ac">
                                <button
                                  type="button"
                                  onClick={() => handleRegStatus(x.id, "ACCEPTED")}
                                >
                                  قبول
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRegStatus(x.id, "REJECTED")}
                                >
                                  رفض
                                </button>
                                <button type="button" onClick={() => handleRegDelete(x.id)}>
                                  حذف
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : activeTab === "dash" ? (
                /* ─── لوحة المؤشرات ─── */
                <>
                  <div className="st">
                    <div className="cd">
                      <b>{stats?.events?.total ?? 0}</b>
                      <span className="mu sm">حدث</span>
                    </div>
                    <div className="cd">
                      <b>{stats?.news ?? 0}</b>
                      <span className="mu sm">خبر</span>
                    </div>
                    <div className="cd">
                      <b>{stats?.registrations?.NEW ?? 0}</b>
                      <span className="mu sm">طلب جديد</span>
                    </div>
                    <div className="cd">
                      <b>{stats?.seatsTaken ?? 0}</b>
                      <span className="mu sm">مقعد محجوز</span>
                    </div>
                  </div>
                  <h3 style={{ margin: "18px 0 8px", fontWeight: 700 }}>
                    {canViewRegs ? "أحداثك والمسجلون فيها (اضغط على حدث)" : "أحداثك"}
                  </h3>
                  {renderEventCards(events.filter((e) => e.canManage !== false))}
                </>
              ) : activeTab === "events" ? (
                /* ─── إدارة الأحداث ─── */
                <>
                  <div className="fx" style={{ margin: "12px 0", gap: 8 }}>
                    <button type="button" className="bt" onClick={() => openEventModal(null)}>
                      + إضافة حدث
                    </button>
                    <button
                      type="button"
                      className="bt b2"
                      onClick={() => setModal({ type: "scoped_report" })}
                    >
                      استخراج تقرير
                    </button>
                  </div>
                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>الحدث</th>
                          <th>التاريخ</th>
                          <th>الجهة</th>
                          <th>المسؤول</th>
                          <th>النوع</th>
                          <th>المقاعد</th>
                          <th>التسجيل</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {events.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="mu">
                              لا توجد بيانات
                            </td>
                          </tr>
                        ) : (
                          [...events]
                            .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
                            .map((a) => (
                              <tr key={a.id}>
                                <td>{a.title}</td>
                                <td>{formatDateArabic(a.date)}</td>
                                <td>{a.organizer?.name}</td>
                                <td>{a.supervisor}</td>
                                <td>
                                  <span className="bd">{MODE_MAP[a.mode] || a.mode}</span>
                                </td>
                                <td>
                                  {a.seatsTaken ?? 0}/{a.capacity}
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className={`tg${a.registrationOpen ? " on" : ""}`}
                                    disabled={a.canManage === false}
                                    style={
                                      a.canManage === false
                                        ? { opacity: 0.5, cursor: "not-allowed" }
                                        : undefined
                                    }
                                    title={a.canManage === false ? "عرض فقط" : "تبديل التسجيل"}
                                    onClick={() => a.canManage !== false && handleToggleReg(a)}
                                    aria-label="تبديل التسجيل"
                                  >
                                    <i />
                                  </button>{" "}
                                  <span className="sm">
                                    {a.registrationOpen ? "مفتوح" : "مغلق"}
                                  </span>
                                </td>
                                <td className="ac">
                                  {a.canManage !== false ? (
                                    <>
                                      {canViewRegs && (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedEventId(a.id)}
                                        >
                                          المسجلون
                                        </button>
                                      )}
                                      <button type="button" onClick={() => openEventModal(a)}>
                                        تعديل
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setModal({
                                            type: "confirm_delete",
                                            label: "تأكيد الحذف؟",
                                            endpoint: `/admin/events/${a.id}?force=true`,
                                          })
                                        }
                                      >
                                        حذف
                                      </button>
                                    </>
                                  ) : (
                                    <span className="mu sm">عرض فقط</span>
                                  )}
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : activeTab === "news" ? (
                /* ─── إدارة الأخبار ─── */
                <>
                  <div className="fx" style={{ margin: "12px 0" }}>
                    <button type="button" className="bt" onClick={() => openNewsModal(null)}>
                      + نشر خبر
                    </button>
                  </div>
                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>الخبر</th>
                          <th>التاريخ</th>
                          <th>نُشر بواسطة</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {news.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="mu">
                              لا توجد بيانات
                            </td>
                          </tr>
                        ) : (
                          [...news]
                            .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
                            .map((n) => (
                              <tr key={n.id}>
                                <td>{n.title}</td>
                                <td>{formatDateArabic((n.publishedAt || "").slice(0, 10))}</td>
                                <td>
                                  {n.organizer?.name} — {n.supervisor}
                                </td>
                                <td className="ac">
                                  {n.canManage !== false ? (
                                    <>
                                      <button type="button" onClick={() => openNewsModal(n)}>
                                        تعديل
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setModal({
                                            type: "confirm_delete",
                                            label: "تأكيد الحذف؟",
                                            endpoint: `/admin/news/${n.id}`,
                                          })
                                        }
                                      >
                                        حذف
                                      </button>
                                    </>
                                  ) : (
                                    <span className="mu sm">عرض فقط</span>
                                  )}
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : activeTab === "clubs" || activeTab === "families" ? (
                /* ─── إدارة الأندية والأسر ─── */
                (() => {
                  const type = activeTab === "clubs" ? "CLUB" : "FAMILY";
                  const lbl = type === "CLUB" ? "نادي" : "أسرة";
                  return (
                    <>
                      <div className="fx" style={{ margin: "12px 0" }}>
                        <button
                          type="button"
                          className="bt"
                          onClick={() => openGroupModal(type, null)}
                        >
                          + إضافة {lbl}
                        </button>
                      </div>
                      <div className="ow">
                        <table>
                          <thead>
                            <tr>
                              <th>الاسم</th>
                              <th>الرئيس</th>
                              <th>الجهة</th>
                              <th>المسؤول</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {groups.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="mu">
                                  لا توجد بيانات
                                </td>
                              </tr>
                            ) : (
                              groups.map((g) => (
                                <tr key={g.id}>
                                  <td>{g.name}</td>
                                  <td>{g.head || ""}</td>
                                  <td>{g.organizer?.name}</td>
                                  <td>{g.supervisor}</td>
                                  <td className="ac">
                                    {g.canManage !== false ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setMbGroupFilter(g.id);
                                            setTab(type === "CLUB" ? "club_members" : "family_members");
                                          }}
                                        >
                                          الأعضاء ({g.memberCount || 0})
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openGroupModal(type, g)}
                                        >
                                          تعديل
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setModal({
                                              type: "confirm_delete",
                                              label: "تأكيد الحذف؟",
                                              endpoint: `/admin/groups/${g.id}`,
                                            })
                                          }
                                        >
                                          حذف
                                        </button>
                                      </>
                                    ) : (
                                      <span className="mu sm">عرض فقط</span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()
              ) : activeTab === "reqs" ? (
                /* ─── صفحة الطلبات ─── */
                <>
                  <div
                    className="fx"
                    style={{
                      marginBottom: 12,
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <p className="mu" style={{ margin: 0 }}>
                      اختر حدثاً لعرض المسجلين فيه وتصدير بياناتهم.
                    </p>
                    <button
                      type="button"
                      className="bt b2"
                      onClick={() => setModal({ type: "requests_report" })}
                    >
                      استخراج تقرير الطلبات
                    </button>
                  </div>
                  {renderEventCards(events.filter((e) => e.canManage !== false))}
                </>
              ) : activeTab === "club_members" || activeTab === "family_members" ? (
                /* ─── صفحة عضويات الأندية والأسر ─── */
                (() => {
                  const type = activeTab === "club_members" ? "CLUB" : "FAMILY";
                  const isClub = type === "CLUB";
                  const entityTitle = isClub ? "عضويات الأندية الطلابية" : "عضويات الأسر الطلابية";
                  const entitySingular = isClub ? "نادي" : "أسرة";
                  const entityPlural = isClub ? "الأندية" : "الأسر";
                  const manageableGroups = groups.filter((g) => g.canManage !== false);

                  return (
                    <>
                      <div style={{ marginBottom: 16 }}>
                        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
                          {entityTitle}
                        </h2>
                        <p className="mu sm">
                          إدارة ومتابعة طلبات الانضمام واعتماد العضويات وتحديد الصلاحيات واستخراج
                          التقارير الرسمية.
                        </p>
                      </div>
                      <div
                        className="fx"
                        style={{
                          marginBottom: 14,
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <select
                          className="in"
                          style={{ maxWidth: 280 }}
                          value={mbGroupFilter}
                          onChange={(e) => setMbGroupFilter(e.target.value)}
                        >
                          <option value="">— كل {entityPlural} الطلابية —</option>
                          {manageableGroups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {entitySingular}: {g.name}
                            </option>
                          ))}
                        </select>
                        <select
                          className="in"
                          style={{ maxWidth: 160 }}
                          value={mbStatusFilter}
                          onChange={(e) => setMbStatusFilter(e.target.value)}
                        >
                          <option value="">كل الحالات</option>
                          <option value="NEW">قيد المراجعة</option>
                          <option value="ACCEPTED">مقبول</option>
                          <option value="REJECTED">مرفوض</option>
                        </select>
                        <span style={{ flex: 1 }} />
                        <button
                          type="button"
                          className="bt b2"
                          style={{ gap: 6 }}
                          onClick={() => setModal({ type: "export_members", memberType: type })}
                        >
                          <span className="material-symbols-outlined text-sm">print</span>استخراج
                          تقرير
                        </button>
                        <button
                          type="button"
                          className="bt"
                          onClick={() => setModal({ type: "manual_member", memberType: type })}
                        >
                          + إضافة عضو يدوي
                        </button>
                      </div>

                      <div className="ow">
                        <table>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>العضو</th>
                              <th>الكود / القومي</th>
                              <th>الكلية / القسم</th>
                              <th>التواصل</th>
                              <th>{isClub ? "النادي الطلابي" : "الأسرة الطلابية"}</th>
                              <th>الحالة</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {members.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="mu">
                                  لا توجد طلبات عضوية حتى الآن.
                                </td>
                              </tr>
                            ) : (
                              members.map((m, idx) => (
                                <tr key={m.id}>
                                  <td>{idx + 1}</td>
                                  <td>
                                    <b>{m.fullName}</b>
                                  </td>
                                  <td className="sm" dir="ltr">
                                    كود: {m.studentId}
                                    <br />
                                    <span className="mu sm">قومي: {m.nationalId}</span>
                                  </td>
                                  <td>
                                    {m.college}
                                    <br />
                                    <span className="mu sm">{m.department}</span>
                                  </td>
                                  <td className="sm" dir="ltr">
                                    موبايل: {m.phone}
                                    <br />
                                    واتساب:{" "}
                                    <a
                                      href={`https://wa.me/2${m.whatsapp}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{ color: "#10B981", fontWeight: 700 }}
                                    >
                                      {m.whatsapp}
                                    </a>
                                  </td>
                                  <td>
                                    <b>{m.groupName}</b>
                                  </td>
                                  <td>
                                    <span
                                      className={`bd ${
                                        m.status === "NEW"
                                          ? "nw"
                                          : m.status === "ACCEPTED"
                                            ? ""
                                            : "cl"
                                      }`}
                                    >
                                      {MB_STATUS[m.status] || m.status}
                                    </span>
                                  </td>
                                  <td className="ac">
                                    <button
                                      type="button"
                                      onClick={() => handleMemberStatus(m.id, "ACCEPTED")}
                                    >
                                      قبول
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMemberStatus(m.id, "REJECTED")}
                                    >
                                      رفض
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMemberDelete(m.id)}
                                    >
                                      حذف
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  );
                })()
              ) : activeTab === "offices" ? (
                /* ─── المكاتب ─── */
                <>
                  <div className="fx" style={{ margin: "12px 0" }}>
                    <button
                      type="button"
                      className="bt"
                      onClick={() => setModal({ type: "office", item: null })}
                    >
                      + إضافة مكتب
                    </button>
                  </div>
                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>المكتب</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {offices.length === 0 ? (
                          <tr>
                            <td colSpan={2} className="mu">
                              لا توجد بيانات
                            </td>
                          </tr>
                        ) : (
                          offices.map((o) => (
                            <tr key={o.id}>
                              <td>{o.name}</td>
                              <td className="ac">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: "office", item: o })}
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModal({
                                      type: "confirm_delete",
                                      label: "تأكيد الحذف؟",
                                      endpoint: `/admin/offices/${o.id}`,
                                    })
                                  }
                                >
                                  حذف
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : activeTab === "colleges" ? (
                /* ─── الكليات والبرامج ─── */
                <>
                  <div className="fx" style={{ margin: "12px 0" }}>
                    <button
                      type="button"
                      className="bt"
                      onClick={() => setModal({ type: "college", item: null })}
                    >
                      + إضافة كلية
                    </button>
                  </div>
                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>الكلية</th>
                          <th>البرامج</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {colleges.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="mu">
                              لا توجد بيانات
                            </td>
                          </tr>
                        ) : (
                          colleges.map((c) => (
                            <tr key={c.id}>
                              <td>{c.name}</td>
                              <td>
                                {(c.programs || []).length > 0
                                  ? c.programs.map((p) => (
                                      <span key={p.id} className="bd" style={{ marginInlineEnd: 4 }}>
                                        {p.name}
                                      </span>
                                    ))
                                  : "—"}
                              </td>
                              <td className="ac">
                                <button
                                  type="button"
                                  onClick={() => setModal({ type: "college", item: c })}
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModal({
                                      type: "confirm_delete",
                                      label: "تأكيد الحذف؟",
                                      endpoint: `/admin/colleges/${c.id}`,
                                    })
                                  }
                                >
                                  حذف
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : activeTab === "users" ? (
                /* ─── المستخدمون والصلاحيات ─── */
                <>
                  <div className="fx" style={{ margin: "12px 0" }}>
                    <button type="button" className="bt" onClick={() => openUserModal(null)}>
                      + إضافة مستخدم جديد
                    </button>
                  </div>
                  <div className="ow">
                    <table>
                      <thead>
                        <tr>
                          <th>المستخدم</th>
                          <th>اسم الدخول</th>
                          <th>الدور / الصفة</th>
                          <th>النطاق الصلاحي</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {users.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="mu">
                              لا توجد بيانات
                            </td>
                          </tr>
                        ) : (
                          users.map((u) => (
                            <tr key={u.id}>
                              <td>
                                <b>
                                  {u.title} {u.name}
                                </b>
                                {u.active === false && (
                                  <>
                                    {" "}
                                    <span className="bd cl">معطّل</span>
                                  </>
                                )}
                              </td>
                              <td dir="ltr" className="sm">
                                {u.username}
                              </td>
                              <td>
                                <span className={`bd ${u.role === "LEADER" ? "pr" : ""}`}>
                                  {ROLES[u.role] || u.role}
                                </span>
                              </td>
                              <td>
                                {u.role === "LEADER" ? (
                                  <span
                                    className="bd"
                                    style={{
                                      background: "#dbeafe",
                                      color: "#1e40af",
                                      fontWeight: 600,
                                    }}
                                  >
                                    كامل الصلاحيات (مسؤول النظام)
                                  </span>
                                ) : u.global ? (
                                  <span
                                    className="bd"
                                    style={{
                                      background: "#e0f2fe",
                                      color: "#0369a1",
                                      fontWeight: 600,
                                    }}
                                  >
                                    مسؤول عام
                                  </span>
                                ) : (u.scopes || []).length > 0 ? (
                                  u.scopes.map((s) => (
                                    <span key={`${s.kind}:${s.id}`} className="bd" style={{ marginInlineEnd: 4 }}>
                                      {s.name}
                                    </span>
                                  ))
                                ) : (
                                  <span className="mu sm">—</span>
                                )}
                              </td>
                              <td className="ac">
                                {u.role !== "LEADER" ? (
                                  <>
                                    <button type="button" onClick={() => openUserModal(u)}>
                                      تعديل
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setModal({
                                          type: "confirm_delete",
                                          label: "تأكيد الحذف؟",
                                          endpoint: `/admin/users/${u.id}`,
                                        })
                                      }
                                    >
                                      حذف
                                    </button>
                                  </>
                                ) : (
                                  <span className="mu sm">عرض فقط</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                /* ─── الملف الشخصي ─── */
                (() => {
                  const roleName = ROLES[user.role] || user.role;
                  const myPages = allowedPages
                    .map(([k]) => k)
                    .filter((p) => p !== "profile");

                  return (
                    <div className="cd fm" style={{ maxWidth: 760, margin: "12px 0", padding: 24 }}>
                      <div
                        className="fx"
                        style={{
                          alignItems: "center",
                          gap: 16,
                          marginBottom: 20,
                          borderBottom: "1px solid rgba(128,128,128,0.16)",
                          paddingBottom: 16,
                        }}
                      >
                        <div
                          style={{
                            width: 56,
                            height: 56,
                            borderRadius: "50%",
                            background: "var(--primary-container)",
                            color: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 32 }}>
                            person
                          </span>
                        </div>
                        <div>
                          <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700 }}>
                            {user.fullName || `${user.title} ${user.name}`}
                          </h2>
                          <div className="fx" style={{ gap: 8, alignItems: "center" }}>
                            <span className="mu sm" dir="ltr">
                              @{user.username}
                            </span>
                            <span
                              className="bd"
                              style={{ background: "#fef3c7", color: "#92400e", fontSize: 12 }}
                            >
                              {roleName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: 16,
                          marginBottom: 20,
                        }}
                      >
                        <div className="cd rw" style={{ margin: 0, background: "rgba(128,128,128,0.04)" }}>
                          <span
                            className="mu sm"
                            style={{ fontWeight: 700, display: "block", marginBottom: 4 }}
                          >
                            الاسم الكامل واللقب
                          </span>
                          <b>
                            {user.title} {user.name}
                          </b>
                        </div>
                        <div className="cd rw" style={{ margin: 0, background: "rgba(128,128,128,0.04)" }}>
                          <span
                            className="mu sm"
                            style={{ fontWeight: 700, display: "block", marginBottom: 4 }}
                          >
                            اسم المستخدم
                          </span>
                          <b dir="ltr">{user.username}</b>
                        </div>
                        <div className="cd rw" style={{ margin: 0, background: "rgba(128,128,128,0.04)" }}>
                          <span
                            className="mu sm"
                            style={{ fontWeight: 700, display: "block", marginBottom: 4 }}
                          >
                            الدور الإداري
                          </span>
                          <b>{roleName}</b>
                        </div>
                      </div>

                      <div style={{ marginBottom: 20 }}>
                        <b className="sm" style={{ display: "block", marginBottom: 8, fontWeight: 700 }}>
                          النطاق والجهات التابع لها:
                        </b>
                        <div className="fx" style={{ flexWrap: "wrap", gap: 8 }}>
                          {user.global ? (
                            <span
                              className="bd"
                              style={{
                                background: "#e0f2fe",
                                color: "#0369a1",
                                fontSize: 13,
                                padding: "4px 10px",
                                fontWeight: 700,
                              }}
                            >
                              صلاحية عامة (كامل الجامعة والوحدات التابعة)
                            </span>
                          ) : user.scopes?.length ? (
                            user.scopes.map((s) => (
                              <span
                                key={`${s.kind}:${s.id}`}
                                className="bd"
                                style={{ fontSize: 13, padding: "4px 10px" }}
                              >
                                {s.name}
                              </span>
                            ))
                          ) : (
                            <span className="mu">لا توجد نطاقات محددة</span>
                          )}
                        </div>
                      </div>

                      <div style={{ marginBottom: 24 }}>
                        <b className="sm" style={{ display: "block", marginBottom: 8, fontWeight: 700 }}>
                          الصفحات والصلاحيات المسموح بها:
                        </b>
                        <div className="fx" style={{ flexWrap: "wrap", gap: 8 }}>
                          {myPages.length > 0 ? (
                            myPages.map((p) => (
                              <span
                                key={p}
                                className="bd"
                                style={{ fontSize: 13, padding: "4px 10px" }}
                              >
                                {tabTitleMap[p] || p}
                              </span>
                            ))
                          ) : (
                            <span className="mu">لا توجد صفحات مخصصة</span>
                          )}
                        </div>
                      </div>

                      <div
                        className="fx"
                        style={{
                          borderTop: "1px solid rgba(128,128,128,0.16)",
                          paddingTop: 16,
                        }}
                      >
                        <button
                          type="button"
                          className="bt"
                          style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                          onClick={() => setModal({ type: "password" })}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            key
                          </span>
                          تغيير كلمة المرور
                        </button>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      </div>

      {/* النوافذ المنبثقة */}
      {modal?.type === "event" && (
        <EventFormModal
          event={modal.item}
          owners={owners}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "news" && (
        <NewsFormModal
          item={modal.item}
          owners={owners}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "group" && (
        <GroupFormModal
          type={modal.groupType}
          group={modal.item}
          owners={owners}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "office" && (
        <OfficeFormModal
          office={modal.item}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "college" && (
        <CollegeFormModal
          college={modal.item}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "user" && (
        <UserFormModal
          editingUser={modal.item}
          owners={owners}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "password" && <ChangePasswordModal onClose={() => setModal(null)} />}
      {modal?.type === "scoped_report" && (
        <ScopedReportModal user={user} onClose={() => setModal(null)} />
      )}
      {modal?.type === "requests_report" && (
        <RequestsReportModal user={user} onClose={() => setModal(null)} />
      )}
      {modal?.type === "manual_member" && (
        <ManualMemberModal
          type={modal.memberType}
          groups={groups.filter((g) => g.canManage !== false)}
          colleges={collegesMeta}
          onSaved={loadTabData}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "export_members" && (
        <MembershipExportModal
          type={modal.memberType}
          groups={groups.filter((g) => g.canManage !== false)}
          defaultGroupId={mbGroupFilter}
          defaultStatus={mbStatusFilter}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "confirm_delete" && (
        <ConfirmDeleteModal
          message={modal.label}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            try {
              await adminApi(modal.endpoint, { method: "DELETE" });
              if (selectedEventId && modal.endpoint.startsWith("/admin/events/")) {
                setSelectedEventId(null);
              }
              setModal(null);
              await loadTabData();
            } catch (e: any) {
              setModal(null);
              showToast(e.message, true);
            }
          }}
        />
      )}
    </div>
  );
}
