/* ═══════════════════════════════════════════════════════
   api.js  –  HTTP wrapper + cache + UI shape mappers
   يتحمل قبل app.js في كل الصفحات الأربعة
   ═══════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────
   TTL Cache  –  بيمنع إعادة جلب نفس البيانات من Neon
   ───────────────────────────────────────────────────── */
const _cache = new Map(); // key → { data, expiresAt }

const TTL = {
  META:    60 * 60 * 1000, // ساعة   – تصنيفات / كليات (ما بتتغيرش)
  PUBLIC:       60 * 1000, // دقيقة  – أحداث / أخبار / أندية
  ADMIN:        30 * 1000, // 30 ثانية – قوائم الإدارة
};

function _ttlFor(path) {
  if (path.startsWith('/meta'))                        return TTL.META;
  if (/^\/(events|news|groups)/.test(path))            return TTL.PUBLIC;
  if (/^\/admin\/(events|news|groups|offices|colleges|users|owners|memberships)/.test(path))
                                                       return TTL.ADMIN;
  return 0; // لا cache – /me / stats / registrations
}

function _cacheGet(key) {
  const e = _cache.get(key);
  if (!e) return null;
  if (Date.now() > e.expiresAt) { _cache.delete(key); return null; }
  return e.data;
}

function _cacheSet(key, data, ttl) {
  if (ttl > 0) _cache.set(key, { data, expiresAt: Date.now() + ttl });
}

function _cacheBust(prefix) {
  for (const k of _cache.keys()) if (k.startsWith(prefix)) _cache.delete(k);
}

/**
 * الـ fetch wrapper الوحيد في المشروع.
 * GET  → يتحقق من الـ cache أولاً (يوفر وقت الـ round-trip لـ Neon)
 * POST/PATCH/DELETE → يمسح الـ cache المرتبط تلقائياً
 */
async function api(path, { method = 'GET', body } = {}) {
  // ── Cache read ──
  if (method === 'GET') {
    const hit = _cacheGet(path);
    if (hit !== null) return hit;
  }

  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  const res  = await fetch('/api' + path, opts);
  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const err = new Error(json?.error?.message || 'حصل خطأ، حاول تاني');
    err.status = res.status;
    err.code   = json?.error?.code;
    throw err;
  }

  const data = json?.data ?? json;

  // ── Cache write ──
  if (method === 'GET') _cacheSet(path, data, _ttlFor(path));

  // ── Cache bust بعد كل write ──
  if (method !== 'GET') {
    const seg = path.split('/').filter(Boolean);
    _cacheBust('/' + seg.slice(0, 2).join('/'));          // /admin/events مثلاً
    if (path.includes('/admin/events'))       _cacheBust('/events');
    if (path.includes('/admin/news'))         _cacheBust('/news');
    if (path.includes('/admin/groups'))       _cacheBust('/groups');
    if (path.includes('/admin/registrations'))_cacheBust('/admin/events');
  }

  return data;
}

/* ───────────────────────────────────────────
   Mappers: بيحوّلوا شكل السيرفر للشكل القديم
   اللي app.js بيفهمه (lowercase، اختصارات)
   ─────────────────────────────────────────── */

/**
 * Event من السيرفر → شكل UI القديم
 * category: SCI→sci, mode: INDIVIDUAL→individual, إلخ
 */
function toUiEvent(e) {
  return {
    // حقول بتبقى كما هي
    id:    e.id,
    title: e.title,
    date:  e.date,
    place: e.place,
    color: e.color,

    // تحويل enums لـ lowercase (الفرونت القديم كان يستخدمهم كده)
    cat:  (e.category || '').toLowerCase(),
    mode: (e.mode    || '').toLowerCase(),

    // إعادة تسمية
    start: e.startTime,
    end:   e.endTime,
    desc:  e.description,
    cap:   e.capacity,
    open:  e.registrationOpen,
    tmin:  e.teamMin,
    tmax:  e.teamMax,

    // حقول السيرفر الجاهزة (الفرونت هيستخدمها مباشرة)
    seatsTaken:    e.seatsTaken,
    seatsLeft:     e.seatsLeft,
    canRegister:   e.canRegister,
    closedReason:  e.closedReason,
    closedMessage: e.closedMessage,
    categoryLabel: e.categoryLabel,
    categories: (e.categories || (e.category ? [e.category] : [])).map(c => String(c).toLowerCase()),
    categoryLabels: e.categoryLabels || [e.categoryLabel],

    // منظم + مسؤول جاهزين من السيرفر
    org: e.organizer?.name || '',
    sup: e.supervisor      || '',

    // organizer كامل للإدارة
    organizer: e.organizer,

    // registrations (موجودة في admin list فقط)
    registrations: e.registrations,
    canManage: e.canManage !== undefined ? e.canManage : true,
    regEndDate: e.regEndDate || '',
    regEndTime: e.regEndTime || '',
  };
}

/**
 * News من السيرفر → شكل UI
 */
function toUiNews(n) {
  return {
    id:    n.id,
    title: n.title,
    body:  n.body,
    date:  n.publishedAt ? n.publishedAt.slice(0, 10) : '',
    org:   n.organizer?.name || '',
    sup:   n.supervisor      || '',
    organizer: n.organizer,
    canManage: n.canManage !== undefined ? n.canManage : true,
  };
}

/**
 * Group (نادي/أسرة) من السيرفر → شكل UI
 */
function toUiGroup(g) {
  return {
    id:   g.id,
    type: (g.type || '').toLowerCase(), // CLUB→club, FAMILY→family
    name: g.name,
    head: g.head || '',
    desc: g.description,
    org:  g.organizer?.name || '',
    sup:  g.supervisor      || '',
    organizer: g.organizer,
    canManage: g.canManage !== undefined ? g.canManage : true,
    memberCount: g.memberCount !== undefined ? g.memberCount : 0,
  };
}