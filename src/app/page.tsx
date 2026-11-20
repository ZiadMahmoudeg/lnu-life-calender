import Link from "next/link";
import { prisma } from "@/lib/db";
import { todayCairo, toDate } from "@/lib/dates";
import { eventInclude, serializeEvent, withOwner, serializeNews, serializeGroup } from "@/lib/serialize";
import { formatDateArabic, formatTime12, CATEGORY_MAP, MODE_MAP } from "@/lib/ui-helpers";
import ContactForm from "@/components/ContactForm";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [eventsData, newsData, groupsData] = await Promise.all([
    prisma.event.findMany({
      where: { date: { gte: toDate(todayCairo()) } },
      include: eventInclude,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 3,
    }),
    prisma.news.findMany({
      include: withOwner,
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.group.findMany({
      include: withOwner,
      orderBy: { name: "asc" },
      take: 6,
    }),
  ]);

  const upcomingEvents = eventsData.map(serializeEvent);
  const latestNews = newsData.map(serializeNews);
  const groups = groupsData.map(serializeGroup);

  return (
    <div className="view" data-view="home" id="view-home">
      {/* ── 1. واجهة البداية والترحيب (Hero Section) ── */}
      <section className="hero-section lnu-dots" id="hero">
        <div className="hero-inner">
          <div className="hero-content">
            <div className="badge-row">
              <div className="badge badge-university">
                <span className="material-symbols-outlined">school</span>
                جامعة الأقصر الأهلية • مستقبل له تاريخ
              </div>
              <div className="badge badge-slogan">
                <span className="material-symbols-outlined">campaign</span>
                « أنت في قلب الحدث »
              </div>
            </div>

            <h1 className="hero-title">مُلتقى</h1>
            <h2 className="hero-subtitle">منصة الفعاليات الطلابية بجامعة الأقصر الأهلية</h2>
            <p className="hero-desc">
              تجمع المنصة كل فعاليات الجامعة من مسابقات وورش عمل وأنشطة ثقافية ورياضية في تقويم
              واحد، لتتابع المواعيد وتقدّم طلب مشاركتك فردياً أو ضمن فريق وتتواصل مع المنظمين
              بسهولة.
            </p>

            <div className="hero-actions">
              <Link className="btn-hero-primary" href="/calendar">
                استعراض الفعاليات{" "}
                <span className="material-symbols-outlined">calendar_month</span>
              </Link>
              <Link className="btn-hero-secondary" href="/register">
                سجّل في نشاط <span className="material-symbols-outlined">edit_note</span>
              </Link>
              <a className="btn-hero-ghost" href="#how-it-works">
                كيف تعمل المنصة؟{" "}
                <span className="material-symbols-outlined">play_circle</span>
              </a>
            </div>
          </div>

          {/* بطاقة الصورة التفاعلية لجامعة الأقصر الأهلية */}
          <div className="hero-card">
            <div className="hero-card-img">
              <div
                aria-label="مبنى جامعة الأقصر الأهلية"
                className="ph-fallback"
                role="img"
              />
              <div className="hero-card-overlay">
                <div className="hero-overlay-tag">
                  <span className="dot-indicator" />
                  بوابة الأنشطة النشطة
                </div>
                <p className="hero-overlay-text">
                  تقويم موحد لكل فعاليات الجامعة، سجّل مشاركتك بخطوات بسيطة وتابع حالة طلبك.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. قسم الإحصائيات والأرقام (Stats Section) ── */}
      <section className="stats-section">
        <div className="stats-card">
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-icon">
                <span className="material-symbols-outlined">groups</span>
              </div>
              <span className="stat-num">+50</span>
              <span className="stat-label">نادٍ وأسرة طلابية نشطة</span>
            </div>

            <div className="stat-item">
              <div className="stat-icon">
                <span className="material-symbols-outlined">event</span>
              </div>
              <span className="stat-num">+120</span>
              <span className="stat-label">فعالية سنوية كبرى</span>
            </div>

            <div className="stat-item">
              <div className="stat-icon">
                <span className="material-symbols-outlined">school</span>
              </div>
              <span className="stat-num">+25,000</span>
              <span className="stat-label">طالب مشارك ومسجل</span>
            </div>

            <div className="stat-item">
              <div className="stat-icon">
                <span className="material-symbols-outlined">workspace_premium</span>
              </div>
              <span className="stat-num">100%</span>
              <span className="stat-label">شهادات وسجلات مهارية موثقة</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. الفعاليات القادمة (Upcoming Events) ── */}
      <section className="section" id="events">
        <div className="section-inner">
          <div className="section-header">
            <div>
              <p className="section-tag">الأجندة والتقويم الطلابي</p>
              <h2 className="section-title">الفعاليات القادمة</h2>
            </div>
            <Link className="section-link" href="/calendar">
              عرض كل الفعاليات ←
            </Link>
          </div>

          <div className="g3" id="home-events">
            {upcomingEvents.length === 0 ? (
              <p className="mu">لا توجد فعاليات قادمة حالياً.</p>
            ) : (
              upcomingEvents.map((a) => {
                const color = a.color || CATEGORY_MAP[a.category]?.color || "#298084";
                return (
                  <div
                    key={a.id}
                    className="cd rw"
                    style={{ borderInlineStart: `4px solid ${color}` }}
                  >
                    <div>
                      <b>{a.title}</b>{" "}
                      <span className="bd">{MODE_MAP[a.mode] || a.mode}</span>{" "}
                      <span className="bd" style={{ opacity: 0.85, fontSize: "11px" }}>
                        {a.categoryLabel}
                      </span>
                    </div>
                    <div className="mu sm">
                      {formatTime12(a.startTime)} - {formatTime12(a.endTime)} • {a.place} •{" "}
                      {formatDateArabic(a.date)}
                    </div>
                    <p className="mu sm">{a.description}</p>
                    <p className="mu sm">
                      تنظيم: {a.organizer?.name} — {a.supervisor}
                    </p>
                    {a.regEndDate && (
                      <div
                        className="mu sm"
                        style={{ color: "var(--primary-container)", fontWeight: 600 }}
                      >
                        آخر موعد للتسجيل: {formatDateArabic(a.regEndDate)}
                        {a.regEndTime ? ` الساعة ${formatTime12(a.regEndTime)}` : ""}
                      </div>
                    )}
                    <div className="fx">
                      {a.canRegister ? (
                        <>
                          <Link className="bt sb" href={`/register?id=${a.id}`}>
                            سجّل
                          </Link>
                          <span className="mu sm">متبقي {a.seatsLeft} مقعد</span>
                        </>
                      ) : (
                        <span className="mu sm" style={{ fontWeight: 600, color: "#e11d48" }}>
                          {a.closedMessage || "التسجيل غير متاح"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* ── 4. خطوات التسجيل في الأنشطة (How It Works) ── */}
      <section className="section section-bordered" id="how-it-works">
        <div className="section-inner">
          <div className="section-header-center">
            <h2 className="section-title">خطوات التسجيل في الأنشطة</h2>
            <p className="section-subtitle">
              صممنا عملية تسجيل إلكترونية مبسطة خالية من التعقيد، تتيح لك التسجيل والمتابعة خطوة
              بخطوة من أي مكان وفي أي وقت.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-icon-wrap">
                <div className="step-icon">
                  <span className="material-symbols-outlined">event_available</span>
                </div>
                <span className="step-number">1</span>
              </div>
              <h3 className="step-title">1. اختر النشاط</h3>
              <p className="step-desc">
                تصفح التقويم الشهري أو الأسبوعي أو القائمة، واختر النشاط المناسب لك.
              </p>
            </div>

            <div className="step-card">
              <div className="step-icon-wrap">
                <div className="step-icon">
                  <span className="material-symbols-outlined">groups</span>
                </div>
                <span className="step-number">2</span>
              </div>
              <h3 className="step-title">2. حدد نوع المشاركة</h3>
              <p className="step-desc">
                اعرف إن كان النشاط فردياً أو بفريق أو الاثنين، حسب ما تحدده إدارة الأنشطة.
              </p>
            </div>

            <div className="step-card">
              <div className="step-icon-wrap">
                <div className="step-icon">
                  <span className="material-symbols-outlined">edit_note</span>
                </div>
                <span className="step-number">3</span>
              </div>
              <h3 className="step-title">3. املأ بياناتك</h3>
              <p className="step-desc">
                أدخل بياناتك الجامعية (وبيانات فريقك إن لزم) وقدّم طلبك مباشرة.
              </p>
            </div>

            <div className="step-card">
              <div className="step-icon-wrap">
                <div className="step-icon">
                  <span className="material-symbols-outlined">task_alt</span>
                </div>
                <span className="step-number">4</span>
              </div>
              <h3 className="step-title">4. تأكيد الطلب</h3>
              <p className="step-desc">
                يصلك رقم الطلب فور التقديم، وتتولى إدارة الأنشطة مراجعته واعتماده.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. الأخبار والأندية والأسرة (News & Clubs) ── */}
      <section className="section" id="community">
        <div className="section-inner">
          <h2 className="section-title" style={{ marginBottom: 16 }}>
            آخر الأخبار
          </h2>
          <div className="g3 section-space-bottom" id="home-news">
            {latestNews.length === 0 ? (
              <p className="mu">لا توجد أخبار حالياً.</p>
            ) : (
              latestNews.map((n) => (
                <article key={n.id} className="cd rw">
                  <b>{n.title}</b>
                  <p className="mu sm">{n.body}</p>
                  <div className="mu sm">
                    {formatDateArabic(n.publishedAt)} • {n.organizer?.name} — {n.supervisor}
                  </div>
                </article>
              ))
            )}
          </div>

          <h2 className="section-title" style={{ marginBottom: 16 }}>
            الأندية والأسر الطلابية
          </h2>
          <div className="g3" id="home-clubs">
            {groups.length === 0 ? (
              <p className="mu">لا توجد أندية أو أسر حالياً.</p>
            ) : (
              groups.map((g) => (
                <article key={g.id} className="cd rw">
                  <div className="fx" style={{ justifyContent: "space-between" }}>
                    <b>{g.name}</b>
                    <span
                      className="bd"
                      style={{
                        background:
                          g.type === "CLUB"
                            ? "rgba(14,165,233,0.15)"
                            : "rgba(245,158,11,0.15)",
                        color: g.type === "CLUB" ? "#0284c7" : "#d97706",
                      }}
                    >
                      {g.type === "CLUB" ? "نادٍ طلابي" : "أسرة طلابية"}
                    </span>
                  </div>
                  <p className="mu sm">{g.description}</p>
                  <div className="mu sm">
                    الجهة: {g.organizer?.name}
                    {g.head ? ` • الرائد: ${g.head}` : ""} • المسؤول: {g.supervisor}
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <Link className="bt sb" href={`/join?id=${g.id}`}>
                      طلب انضمام لعضوية {g.type === "CLUB" ? "النادي" : "الأسرة"}
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ── 6. قسم التواصل المباشر (Contact Section) ── */}
      <section className="section section-bordered" id="contact">
        <div className="section-inner max-w-narrow">
          <div className="section-header-center">
            <h2 className="section-title">تواصل معنا</h2>
            <p className="section-subtitle">
              لديك أي سؤال أو استفسار؟ لا تتردد في مراسلتنا وسيكون فريق الأنشطة الطلابية سعيداً
              بمساعدتك.
            </p>
          </div>

          <div className="contact-layout">
            {/* بطاقة بيانات التواصل */}
            <div className="contact-info-card">
              <h3 className="contact-card-title">بيانات الاتصال المباشر</h3>
              <div className="contact-items">
                <div className="contact-item">
                  <div className="contact-icon">
                    <span className="material-symbols-outlined">mail</span>
                  </div>
                  <div>
                    <div className="contact-label">البريد الإلكتروني</div>
                    <div className="contact-val">info.lnu@luxor.edu.eg</div>
                  </div>
                </div>
                <div className="contact-item">
                  <div className="contact-icon">
                    <span className="material-symbols-outlined">location_on</span>
                  </div>
                  <div>
                    <div className="contact-label">العنوان</div>
                    <div className="contact-val">
                      جمهورية مصر العربية، مدينة طيبة الجديدة، محافظة الأقصر
                    </div>
                  </div>
                </div>
                <div className="contact-item">
                  <div className="contact-icon">
                    <span className="material-symbols-outlined">schedule</span>
                  </div>
                  <div>
                    <div className="contact-label">ساعات العمل</div>
                    <div className="contact-val">
                      من السبت إلى الخميس، من الساعة 9:00 صباحاً حتى 5:00 مساءً
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* نموذج إرسال رسالة تواصل */}
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
