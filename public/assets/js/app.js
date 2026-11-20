/* ════════════════════════════════════════════════════════════════
   app.js  –  Luxor National University – Student Activities Portal
   بيتحمل بعد api.js
   ════════════════════════════════════════════════════════════════ */
(() => {

/* ═══════════════════════ Utilities ═══════════════════════ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const E = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const M  = ['يناير','فبراير','مارس','أبريل','مايو','يونيو',
            'يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const D  = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];

// category meta مؤقتة (هتتعوّض من /api/meta)
const CT = {
  sci:   ['علمي وتكنولوجي',  '#0EA5E9'],
  sport: ['رياضي وبدني',     '#10B981'],
  cult:  ['ثقافي وأدبي',     '#F59E0B'],
  art:   ['فني ومسرحي',      '#A855F7'],
  vol:   ['تطوعي وتنموي',    '#F43F5E'],
  biz:   ['ريادة أعمال',     '#0D9488'],
};
const MD = { individual: 'فردي', team: 'فريق', both: 'فردي أو فريق' };

const DEFAULT_CATEGORIES = [
  { key: 'SCI',   label: 'علمي وتكنولوجي', color: '#0EA5E9' },
  { key: 'SPORT', label: 'رياضي وبدني',    color: '#10B981' },
  { key: 'CULT',  label: 'ثقافي وأدبي',    color: '#F59E0B' },
  { key: 'ART',   label: 'فني ومسرحي',     color: '#A855F7' },
  { key: 'VOL',   label: 'تطوعي وتنموي',   color: '#F43F5E' },
  { key: 'BIZ',   label: 'ريادة أعمال',    color: '#0D9488' },
];

// حقول تتملى من السيرفر
let ACTS  = [];  // events
let NEWS  = [];  // news
let GR    = [];  // groups
let META  = { categories: DEFAULT_CATEGORIES, participation: [], years: [], colleges: [] };
let ME    = null; // المستخدم المسجل (admin)

/* ═══════════════════════ Date helpers ═══════════════════════ */
const p2  = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const pd  = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };

const td  = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const ad  = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wi  = d => (d.getDay() + 1) % 7;

const fl  = s => { const d = pd(s); return D[wi(d)] + ' ' + d.getDate() + ' ' + M[d.getMonth()]; };
const t12 = t => {
  const [h, m] = t.split(':').map(Number);
  return (h % 12 || 12) + ':' + p2(m) + ' ' + (h >= 12 ? 'م' : 'ص');
};
const srt = (a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''));

/* ═══════════════════════ Server-side seat helpers ═══════════════════════
   الحسابات دي جاية من السيرفر مباشرة، مش بنحسبها محلياً
   ════════════════════════════════════════════════════════════════════════ */
const can = a => !!a.canRegister;
const why = a => a.closedMessage || '';
const at  = a => ({ org: a.org || '', sup: a.sup || '' });

/* ═══════════════════════ Event card helpers ═══════════════════════ */
const badge = a => {
  const label = MD[a.mode] || a.mode;
  const extra  = a.mode !== 'individual' && a.tmin && a.tmax
    ? ` (${a.tmin}-${a.tmax} أعضاء)` : '';
  return `<span class="bd">${label}${extra}</span>`;
};

const row = (a, full) => {
  const color = a.color || (CT[a.cat] ? CT[a.cat][1] : '#999');
  const catBadges = (a.categoryLabels || [a.categoryLabel || CT[a.cat]?.[0]])
    .filter(Boolean)
    .map(lbl => `<span class="bd" style="opacity:0.85;font-size:11px">${E(lbl)}</span>`)
    .join(' ');

  const deadlineHtml = a.regEndDate
    ? `<div class="mu sm" style="color:var(--primary, #006a72);font-weight:600">آخر موعد للتسجيل: ${fl(a.regEndDate)}${a.regEndTime ? ' الساعة ' + t12(a.regEndTime) : ''}</div>`
    : '';

  const isPast = a.closedReason === 'PAST' || pd(a.date) < td();
  const statusBadge = isPast
    ? `<span class="bd" style="background:rgba(107,114,128,0.12);color:#4b5563">نشاط منتهٍ</span>`
    : '';

  return `<div class="cd rw" style="border-inline-start:4px solid ${color};${isPast ? 'opacity:0.92;' : ''}">
    <div><b>${E(a.title)}</b> ${badge(a)} ${catBadges} ${statusBadge}</div>
    <div class="mu sm">${t12(a.start)} - ${t12(a.end)} • ${E(a.place)}${full ? ' • ' + fl(a.date) : ''}</div>
    ${full ? `<p class="mu sm">${E(a.desc)}</p>
    <p class="mu sm">تنظيم: ${E(at(a).org)} — ${E(at(a).sup)}</p>` : ''}
    ${deadlineHtml}
    <div class="fx">
      ${can(a)
        ? `<a class="bt sb" href="register.html?id=${a.id}">سجّل</a>
           <span class="mu sm">متبقي ${a.seatsLeft} مقعد</span>`
        : `<span class="mu sm" style="font-weight:600;color:${isPast ? '#6b7280' : '#e11d48'}">${why(a) || (isPast ? 'انتهى موعد الحدث' : '')}</span>`}
    </div>
  </div>`;
};

/* ═══════════════════════ Modal / Toast ═══════════════════════ */
let mdl = null;
const close = () => { mdl && mdl.remove(); mdl = null; };
function modal(h) {
  close();
  mdl = document.createElement('div');
  mdl.id = 'mdl';
  mdl.innerHTML = `<div class="mb cd"><button class="x" data-x>✕</button>${h}</div>`;
  mdl.onclick = e => { if (e.target === mdl) close(); };
  document.body.appendChild(mdl);
}
function toast(m, isErr) {
  const t = $('#toast');
  t.textContent = m;
  t.style.display = 'block';
  if (isErr) t.style.background = '#dc2626';
  else t.style.background = '';
  setTimeout(() => { t.style.display = 'none'; t.style.background = ''; }, 3000);
}

/* ════════════════════════════════════════
   CALENDAR PAGE
   ════════════════════════════════════════ */
const C = { v: 'month', cur: td(), q: '', cat: '', md: '' };

const fa = () => ACTS.filter(a =>
  (!C.cat || a.cat === C.cat) &&
  (!C.md  || a.mode === 'both' || a.mode === C.md) &&
  (!C.q   || (a.title + at(a).org + a.place).includes(C.q))
).sort(srt);

const by = () => {
  const m = {};
  fa().forEach(a => (m[a.date] = m[a.date] || []).push(a));
  return m;
};

function mon() {
  const y = C.cur.getFullYear(), mo = C.cur.getMonth();
  const f = new Date(y, mo, 1);
  const n = Math.ceil((wi(f) + new Date(y, mo + 1, 0).getDate()) / 7) * 7;
  const s = ad(f, -wi(f));
  const mp = by(), T = iso(td());
  let h = '<div class="g7">' + D.map(x => `<div class="mu hd">${x}</div>`).join('');
  for (let i = 0; i < n; i++) {
    const d = ad(s, i), k = iso(d), it = mp[k] || [];
    h += `<button type="button" data-day="${k}" class="cd cell${d.getMonth() !== mo ? ' oth' : ''}${k === T ? ' tod' : ''}">
      <b>${d.getDate()}</b>
      ${it.slice(0, 2).map(a => `<i class="chip" style="background:${(a.color || CT[a.cat]?.[1] || '#999')}22;color:${a.color || CT[a.cat]?.[1] || '#999'}">${E(a.title)}</i>`).join('')}
      ${it.length > 2 ? `<i class="mu sm">+${it.length - 2}</i>` : ''}
    </button>`;
  }
  return h + '</div>';
}

function wk() {
  const s = ad(C.cur, -wi(C.cur)), mp = by(), T = iso(td());
  return '<div class="gw">' + D.map((x, i) => {
    const d = ad(s, i), k = iso(d);
    return `<div>
      <button type="button" data-day="${k}" class="cd dh${k === T ? ' tod' : ''}">
        <b>${x}</b> <span class="mu">${d.getDate()} ${M[d.getMonth()]}</span>
      </button>
      <div class="col">${(mp[k] || []).map(a => row(a)).join('') || '<span class="mu sm">لا أنشطة</span>'}</div>
    </div>`;
  }).join('') + '</div>';
}

function lst() {
  const p = C.cur.getFullYear() + '-' + p2(C.cur.getMonth() + 1);
  const l = fa().filter(a => a.date.startsWith(p));
  return '<div class="col">' + (l.map(a => row(a, 1)).join('') || '<p class="mu">لا توجد أنشطة في هذا الشهر.</p>') + '</div>';
}

function drawCal() {
  $$('[data-cv]').forEach(b => b.classList.toggle('on', b.dataset.cv === C.v));
  const s = ad(C.cur, -wi(C.cur)), e = ad(s, 6);
  $('#cal-l').textContent = C.v === 'week'
    ? s.getDate() + (s.getMonth() !== e.getMonth() ? ' ' + M[s.getMonth()] : '') + ' - ' + e.getDate() + ' ' + M[e.getMonth()] + ' ' + e.getFullYear()
    : M[C.cur.getMonth()] + ' ' + C.cur.getFullYear();
  $('#cal-b').innerHTML = C.v === 'month' ? mon() : C.v === 'week' ? wk() : lst();
}

async function calInit() {
  $('#cal-cat').innerHTML = '<option value="">كل التصنيفات</option>' +
    META.categories.map(c => `<option value="${c.key.toLowerCase()}">${E(c.label)}</option>`).join('');
  $('#cal-cat').value = C.cat;
  $('#cal-md').value  = C.md;
  $('#cal-q').value   = C.q;
  drawCal();
}

function dayModal(k) {
  const l = by()[k] || [];
  modal(`<h3>${fl(k)} ${pd(k).getFullYear()}</h3>` +
    (l.length ? `<div class="col">${l.map(a => row(a, 1)).join('')}</div>` : '<p class="mu">لا توجد أنشطة في هذا اليوم.</p>'));
}

/* ════════════════════════════════════════
   REGISTRATION PAGE
   ════════════════════════════════════════ */
const mode = () => {
  const a = ACTS.find(x => x.id === $('#r-a').value);
  if (!a) return '';
  return a.mode === 'both' ? (($('[name=rm]:checked') || {}).value || 'individual') : a.mode;
};

function regInfo() {
  const a = ACTS.find(x => x.id === $('#r-a')?.value);
  const i = $('#r-info'), m = $('#r-mode');
  if (!a) { if(i) i.innerHTML = ''; if(m) m.innerHTML = ''; $('#r-team') && ($('#r-team').hidden = true); return; }
  const deadlineInfo = a.regEndDate ? ` • <span style="color:var(--primary, #006a72);font-weight:600">آخر موعد للتسجيل: ${fl(a.regEndDate)}${a.regEndTime ? ' ' + t12(a.regEndTime) : ''}</span>` : '';
  if(i) i.innerHTML = `<div class="cd rw"><b>${E(a.title)}</b> ${badge(a)}
    <div class="mu sm">${fl(a.date)} • ${t12(a.start)} - ${t12(a.end)} • ${E(a.place)}</div>
    <div class="mu sm">المنظم: ${E(at(a).org)} • المسؤول: ${E(at(a).sup)} • متبقي ${a.seatsLeft} مقعد${deadlineInfo}</div>
  </div>`;
  if(m) m.innerHTML = a.mode === 'both'
    ? `<div class="mu sm">نوع المشاركة (هذا النشاط يقبل الاثنين):</div>
       <label class="op"><input type="radio" name="rm" value="individual" checked> فردي</label>
       <label class="op"><input type="radio" name="rm" value="team"> فريق (${a.tmin}-${a.tmax} أعضاء بمن فيهم أنت)</label>`
    : a.mode === 'team'
      ? `<p class="bd">هذا النشاط بفريق فقط: من ${a.tmin} إلى ${a.tmax} أعضاء بمن فيهم أنت (قائد الفريق)</p>`
      : '<p class="bd">هذا النشاط فردي فقط</p>';
  teamVis();
}

function validEgyptianNID(id) {
  if (!/^\d{14}$/.test(id)) return false;
  const c = id[0];
  if (c !== '2' && c !== '3') return false;
  const y = Number((c === '2' ? '19' : '20') + id.slice(1, 3));
  const m = Number(id.slice(3, 5));
  const d = Number(id.slice(5, 7));
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
  if (dt > new Date()) return false;
  const gov = id.slice(7, 9);
  const govs = ['01','02','03','04','11','12','13','14','15','16','17','18','19','21','22','23','24','25','26','27','28','29','31','32','33','34','35','88'];
  return govs.includes(gov);
}

function teamVis() {
  const a = ACTS.find(x => x.id === $('#r-a')?.value);
  if (!$('#r-team')) return;
  $('#r-team').hidden = !(a && mode() === 'team');
  if (a && $('#r-hint')) $('#r-hint').textContent = `أضف ${a.tmin - 1} إلى ${a.tmax - 1} عضواً آخرين، كل عضو في سطر بصيغة: الاسم - الكود الجامعي`;
}

function reg(id) {
  const up = ACTS.filter(a => can(a) || pd(a.date) >= td()).sort(srt);
  const yearsOpts = META.years.map(y => `<option>${E(y)}</option>`).join('');
  const collegesOpts = META.colleges.map(c => `<option>${E(c.name)}</option>`).join('');

  $('#reg-root').innerHTML = `
    <h1>تسجيل في نشاط</h1>
    <p class="mu">اختر النشاط أولاً، ثم أكمل بياناتك وقدّم طلبك.</p>
    <form id="rf" novalidate class="cd fm">
      <label>١. النشاط
        <select id="r-a" class="in">
          <option value="">— اختر النشاط —</option>
          ${up.map(a => `<option value="${a.id}"${can(a) ? '' : ' disabled'}>${E(a.title)} — ${fl(a.date)} (${MD[a.mode] || a.mode})${can(a) ? '' : ' - ' + why(a)}</option>`).join('')}
        </select>
      </label>
      <div id="r-info"></div>
      <div id="r-mode"></div>
      <div class="g2">
        <label>الاسم الثلاثي<input id="r-n" class="in"></label>
        <label>الكود الجامعي<input id="r-s" class="in" inputmode="numeric"></label>
        <label>الرقم القومي (14 رقماً)<input id="r-nid" class="in" inputmode="numeric" maxlength="14"></label>
        <label>البريد الإلكتروني<input id="r-e" type="email" class="in"></label>
        <label>رقم الموبايل<input id="r-p" class="in" inputmode="tel"></label>
        <label>الكلية<select id="r-c" class="in">${collegesOpts}</select></label>
        <label>الفرقة<select id="r-y" class="in">${yearsOpts}</select></label>
      </div>
      <div id="r-team" hidden class="fm">
        <label>اسم الفريق<input id="r-tn" class="in"></label>
        <label>أعضاء الفريق<textarea id="r-tm" class="in" rows="4" style="height:auto;padding:10px"></textarea></label>
        <span id="r-hint" class="mu sm"></span>
      </div>
      <!-- honeypot: يجب أن يظل فارغاً -->
      <input name="website" style="display:none" tabindex="-1" autocomplete="off">
      <div id="r-err" class="er"></div>
      <button class="bt">تقديم الطلب</button>
    </form>`;

  if (id) {
    const found = ACTS.find(a => a.id === id);
    if (found && can(found)) { $('#r-a').value = id; regInfo(); }
  }
}

async function submit() {
  const a = ACTS.find(x => x.id === $('#r-a').value);
  const v = i => $('#' + i).value.trim();
  const er = [];

  if (!a) { er.push('اختر النشاط أولاً'); }
  else if (!can(a)) { er.push(why(a)); }

  const m   = a ? mode() : '';
  const n   = v('r-n');
  const s   = v('r-s');
  const nid = v('r-nid');
  const em  = v('r-e');
  const ph  = v('r-p');

  if (n.split(/\s+/).filter(Boolean).length < 3) er.push('اكتب الاسم ثلاثياً على الأقل');
  if (!/^\d{6,14}$/.test(s))                      er.push('الكود الجامعي غير صحيح (أرقام فقط)');
  if (!validEgyptianNID(nid))                     er.push('الرقم القومي غير صحيح (يجب أن يتكون من 14 رقماً مصرياً صالحاً)');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))     er.push('البريد الإلكتروني غير صحيح');
  if (!/^01[0125]\d{8}$/.test(ph))                er.push('رقم الموبايل غير صحيح (11 رقماً يبدأ بـ 01)');

  let members = [], tn = '';
  if (a && m === 'team') {
    tn = v('r-tn');
    if (tn.length < 2) er.push('اكتب اسم الفريق');
    members = v('r-tm').split('\n').map(x => x.trim()).filter(Boolean).map(x => {
      const p = x.split(/\s*[-–,]\s*/);
      return { name: (p[0] || '').trim(), studentId: (p[1] || '').trim() };
    });
    if (members.length < a.tmin - 1 || members.length > a.tmax - 1)
      er.push(`عدد الأعضاء الآخرين يجب أن يكون من ${a.tmin - 1} إلى ${a.tmax - 1}`);
    if (members.some(x => !x.name || !/^\d{6,14}$/.test(x.studentId)))
      er.push('اكتب كل عضو بصيغة: الاسم - الكود الجامعي (أرقام صحيحة)');
    if (new Set([s, ...members.map(x => x.studentId)]).size < members.length + 1)
      er.push('الأكواد الجامعية مكررة داخل الفريق');
  }

  if (er.length) { $('#r-err').innerHTML = er.map(x => '• ' + E(x)).join('<br>'); return; }

  // بناء الـ body للسيرفر
  const body = {
    eventId:    a.id,
    name:       n,
    studentId:  s,
    nationalId: nid,
    email:      em,
    phone:      ph,
    college:    v('r-c'),
    year:       v('r-y'),
    website:    '', // honeypot فاضي دايماً
  };
  // نبعت mode بس لو الحدث BOTH
  if (a.mode === 'both') body.mode = m.toUpperCase();
  if (m === 'team') {
    body.teamName = tn;
    body.members  = members;
  }

  try {
    const result = await api('/registrations', { method: 'POST', body });
    $('#reg-root').innerHTML = `
      <div class="cd fm" style="text-align:center">
        <h1>تم استلام طلبك ✓</h1>
        <p>رقم الطلب: <b dir="ltr">${E(result.code)}</b></p>
        <p class="mu">${E(result.eventTitle)} — ${MD[result.mode?.toLowerCase()] || result.mode}<br>ستراجع إدارة الأنشطة طلبك وتتواصل معك.</p>
        <div class="fx" style="justify-content:center">
          <a class="bt" href="index.html">الرئيسية</a>
          <a class="bt b2" href="register.html">تسجيل في نشاط آخر</a>
        </div>
      </div>`;
  } catch (err) {
    $('#r-err').innerHTML = '• ' + E(err.message);
  }
}

/* ════════════════════════════════════════
   CLUB MEMBERSHIP PAGE (join.html)
   ════════════════════════════════════════ */
let JOIN_TYPE = 'club';

async function joinClub(preselectedId) {
  const root = $('#join-root');
  if (!root) return;

  if (!GR || !GR.length) {
    try {
      const grpRes = await api('/groups');
      GR = (Array.isArray(grpRes) ? grpRes : []).map(toUiGroup);
    } catch (e) {
      console.error(e);
    }
  }

  if (!META || !META.colleges || !META.colleges.length) {
    try {
      const metaRes = await api('/meta');
      if (metaRes) META = metaRes;
    } catch (e) {
      console.error(e);
    }
  }

  // تحديد النوع الابتدائي من الـ URL إن وجد
  const urlParams = new URLSearchParams(location.search);
  const qType = (urlParams.get('type') || '').toLowerCase();
  if (qType === 'family' || qType === 'club') {
    JOIN_TYPE = qType;
  } else if (preselectedId) {
    const found = GR.find(g => g.id === preselectedId);
    if (found) JOIN_TYPE = found.type === 'family' ? 'family' : 'club';
  }

  renderJoinForm(preselectedId);
}

function renderJoinForm(preselectedId) {
  const root = $('#join-root');
  if (!root) return;

  const isClub = JOIN_TYPE === 'club';
  const currentList = GR.filter(g => g.type === (isClub ? 'club' : 'family'));

  const collegesOpts = (META.colleges && META.colleges.length)
    ? META.colleges.map(c => `<option value="${E(c.name)}">${E(c.name)}</option>`).join('')
    : '<option value="">اختر الكلية</option>';

  const entityOpts = currentList.map(item =>
    `<option value="${item.id}"${item.id === preselectedId ? ' selected' : ''}>${E(item.name)} — ${E(at(item).org)}</option>`
  ).join('');

  root.innerHTML = `
    <!-- تبويبات التبديل الواضحة بين الأندية والأسر -->
    <div style="display:flex;gap:10px;margin-bottom:24px;border-bottom:2px solid #e5e7eb;padding-bottom:12px">
      <button type="button" id="tab-btn-club" class="bt ${isClub ? '' : 'b2'}" style="flex:1;justify-content:center;gap:8px;font-size:15px;padding:10px">
        <span class="material-symbols-outlined text-base">groups</span>الانضمام لنادٍ طلابي
      </button>
      <button type="button" id="tab-btn-family" class="bt ${!isClub ? '' : 'b2'}" style="flex:1;justify-content:center;gap:8px;font-size:15px;padding:10px">
        <span class="material-symbols-outlined text-base">diversity_3</span>الانضمام لأسرة طلابية
      </button>
    </div>

    <div style="margin-bottom:20px">
      <div class="inline-flex items-center gap-2 h-7 px-3 rounded-full ${isClub ? 'bg-primary/10 text-primary' : 'bg-amber-500/10 text-amber-700'} text-xs font-bold mb-3">
        <span class="material-symbols-outlined text-sm">${isClub ? 'badge' : 'diversity_3'}</span>
        ${isClub ? 'عضويات الأندية الطلابية' : 'عضويات الأسر الطلابية'}
      </div>
      <h1 style="font-size:26px;font-weight:700;margin-bottom:8px">
        ${isClub ? 'طلب انضمام لعضوية نادٍ طلابي' : 'طلب انضمام لأسرة طلابية'}
      </h1>
      <p class="mu" style="font-size:14px;line-height:1.7">
        ${isClub
          ? 'الأندية الطلابية هي مساحتك لاكتساب المهارات والقيادة وتنفيذ المبادرات والأنشطة التخصصية. اختر النادي الذي تود الانضمام إليه وسجّل بياناتك ليتم اعتماد عضويتك.'
          : 'الأسر الطلابية هي مجتمعك الجامعي للمشاركة في الأنشطة الاجتماعية والثقافية والترفيهية والخدمة العامة. اختر الأسرة وسجّل بياناتك ليتم التواصل معك.'}
      </p>
    </div>

    ${currentList.length === 0 ? `
      <div class="cd fm" style="text-align:center;padding:32px 20px">
        <span class="material-symbols-outlined" style="font-size:48px;color:#9ca3af;margin-bottom:8px">${isClub ? 'groups' : 'diversity_3'}</span>
        <p class="mu" style="font-size:16px">لا توجد ${isClub ? 'أندية طلابية' : 'أسر طلابية'} متاحة للتسجيل حالياً.</p>
        <div style="margin-top:16px"><a class="bt" href="index.html">العودة للرئيسية</a></div>
      </div>
    ` : `
      <form id="jf" novalidate class="cd fm">
        <label>١. اختيار ${isClub ? 'النادي الطلابي' : 'الأسرة الطلابية'}
          <select id="j-g" class="in">
            <option value="">— اختر ${isClub ? 'النادي' : 'الأسرة'} —</option>
            ${entityOpts}
          </select>
        </label>

        <div id="j-g-info"></div>

        <div class="g2">
          <label>الاسم رباعي (كما هو مدون بالبطاقة)<input id="j-n" class="in" placeholder="اكتب اسمك رباعياً"></label>
          <label>الكود الجامعي<input id="j-s" class="in" inputmode="numeric" placeholder="الكود الجامعي للأقصر الأهلية"></label>
          <label>الرقم القومي (14 رقماً)<input id="j-nid" class="in" inputmode="numeric" maxlength="14" placeholder="14 رقماً مصرياً صالحاً"></label>
          <label>رقم الموبايل<input id="j-p" class="in" inputmode="tel" placeholder="01xxxxxxxxx"></label>
          <label>رقم الواتساب للتواصل والجروبات<input id="j-w" class="in" inputmode="tel" placeholder="01xxxxxxxxx"></label>
          <label>الكلية<select id="j-c" class="in"><option value="">— اختر الكلية —</option>${collegesOpts}</select></label>
        </div>

        <label>القسم / البرنامج الأكاديمي
          <input id="j-d" class="in" placeholder="مثال: علوم الحاسب، الذكاء الاصطناعي، طب وجراحة، تكنولوجيا المعلومات...">
        </label>

        <!-- honeypot: حماية من السبام -->
        <input name="website" id="j-web" style="display:none" tabindex="-1" autocomplete="off">
        <div id="j-err" class="er"></div>
        <button class="bt" id="j-btn" style="width:100%;justify-content:center;gap:8px">
          تقديم طلب الانضمام ${isClub ? 'للنادي' : 'للأسرة'}
        </button>
      </form>
    `}
  `;

  function updateEntityCard() {
    const cid = $('#j-g')?.value;
    const item = currentList.find(c => c.id === cid);
    const infoBox = $('#j-g-info');
    if (item && infoBox) {
      const borderCol = isClub ? 'var(--primary, #006a72)' : '#d97706';
      const tagBg = isClub ? 'background:#e0f2fe;color:#0369a1' : 'background:#fef3c7;color:#92400e';
      const tagText = isClub ? 'نادي طلابي معتمد' : 'أسرة طلابية معتمدة';

      infoBox.innerHTML = `
        <div class="cd rw" style="background:rgba(41,128,132,0.05);border-inline-start:4px solid ${borderCol}">
          <div class="fx" style="justify-content:space-between;align-items:center">
            <b>${E(item.name)}</b>
            <span class="bd" style="${tagBg}">${tagText}</span>
          </div>
          <p class="mu sm">${E(item.desc)}</p>
          <div class="mu sm">الجهة التابع لها: ${E(at(item).org)}${item.head ? ' • الرئيس / الرائد: ' + E(item.head) : ''} • المسؤول: ${E(at(item).sup)}</div>
        </div>`;
    } else if (infoBox) {
      infoBox.innerHTML = '';
    }
  }

  $('#tab-btn-club')?.addEventListener('click', () => {
    JOIN_TYPE = 'club';
    renderJoinForm();
  });

  $('#tab-btn-family')?.addEventListener('click', () => {
    JOIN_TYPE = 'family';
    renderJoinForm();
  });

  const sel = $('#j-g');
  if (sel) {
    sel.addEventListener('change', updateEntityCard);
    if (preselectedId && currentList.some(c => c.id === preselectedId)) {
      sel.value = preselectedId;
      updateEntityCard();
    }
  }
}

async function submitClubMembership() {
  const v = id => ($('#' + id) || {}).value?.trim() || '';
  const er = [];

  const gid = v('j-g');
  const n   = v('j-n');
  const s   = v('j-s');
  const nid = v('j-nid');
  const ph  = v('j-p');
  const wa  = v('j-w');
  const c   = v('j-c');
  const d   = v('j-d');

  if (!gid) er.push('اختر النادي أو الأسرة أولاً');
  if (n.split(/\s+/).filter(Boolean).length < 4) er.push('الاسم يجب أن يكون رباعياً على الأقل كما هو بالبطاقة');
  if (!/^\d{6,14}$/.test(s)) er.push('الكود الجامعي غير صحيح (أرقام فقط)');
  if (!validEgyptianNID(nid)) er.push('الرقم القومي غير صحيح (يجب أن يتكون من 14 رقماً مصرياً صالحاً)');
  if (!/^01[0125]\d{8}$/.test(ph)) er.push('رقم الموبايل غير صحيح (11 رقماً يبدأ بـ 01)');
  if (!/^01[0125]\d{8}$/.test(wa)) er.push('رقم الواتساب غير صحيح (11 رقماً يبدأ بـ 01)');
  if (!c) er.push('اختر الكلية');
  if (!d) er.push('اكتب القسم أو البرنامج الأكاديمي');

  if (er.length) {
    const errBox = $('#j-err');
    if (errBox) errBox.innerHTML = er.map(x => '• ' + E(x)).join('<br>');
    return;
  }

  const btn = $('#j-btn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> جاري إرسال طلب العضوية...';
  }
  const errBox = $('#j-err');
  if (errBox) errBox.innerHTML = '';

  try {
    const res = await api('/club-memberships', {
      method: 'POST',
      body: {
        groupId: gid,
        fullName: n,
        studentId: s,
        nationalId: nid,
        phone: ph,
        whatsapp: wa,
        college: c,
        department: d,
        website: v('j-web'),
      },
    });

    $('#join-root').innerHTML = `
      <div class="cd fm" style="text-align:center;padding:40px 24px">
        <div style="width:64px;height:64px;border-radius:50%;background:#d1fae5;color:#059669;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:32px">
          ✓
        </div>
        <h1 style="margin-bottom:8px;font-size:24px;font-weight:700">تم استلام طلب عضويتك بنجاح</h1>
        <p style="font-size:16px;font-weight:600;color:var(--primary, #006a72);margin-bottom:6px">نادي ${E(res.clubName || '')}</p>
        <p class="mu" style="font-size:14px;max-width:480px;margin:0 auto 24px;line-height:1.7">
          ${E(res.message || 'ستقوم إدارة النادي بمراجعة بياناتك والتواصل معك عبر الواتساب لتأكيد العضوية.')}
        </p>
        <div class="fx" style="justify-content:center;gap:10px">
          <a class="bt" href="index.html">الرئيسية</a>
          <a class="bt b2" href="join.html">الانضمام لنادٍ آخر</a>
        </div>
      </div>`;
  } catch (err) {
    if (errBox) errBox.innerHTML = '• ' + E(err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = 'تقديم طلب العضوية';
    }
  }
}

/* ════════════════════════════════════════
   HOME PAGE
   ════════════════════════════════════════ */
function home() {
  const nw = [...NEWS].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  $('#home-news').innerHTML = nw.map(n => `
    <article class="cd rw">
      <b>${E(n.title)}</b>
      <p class="mu sm">${E((n.body || '').slice(0, 150))}${(n.body || '').length > 150 ? '…' : ''}</p>
      <div class="mu sm">${fl(n.date)} • نُشر بواسطة: ${E(at(n).org)} — ${E(at(n).sup)}</div>
    </article>`).join('') || '<p class="mu">لا توجد أخبار.</p>';

  $('#home-clubs').innerHTML = GR.map(g => `
    <article class="cd rw" style="border-inline-start:4px solid ${g.type === 'club' ? '#0284c7' : '#d97706'}">
      <div class="fx" style="justify-content:space-between;align-items:center">
        <b>${E(g.name)}</b>
        <span class="bd" style="${g.type === 'club' ? 'background:#e0f2fe;color:#0369a1' : 'background:#fef3c7;color:#92400e'}">
          ${g.type === 'club' ? 'نادي طلابي' : 'أسرة طلابية'}
        </span>
      </div>
      <p class="mu sm">${E(g.desc)}</p>
      <div class="mu sm">الجهة التابع لها: ${E(at(g).org)}${g.head ? ' • الرئيس: ' + E(g.head) : ''} • المسؤول: ${E(at(g).sup)}</div>
      ${g.type === 'club' ? `<div style="margin-top:8px"><a class="bt sb" href="join.html?id=${g.id}">طلب انضمام لعضوية النادي</a></div>` : ''}
    </article>`).join('') || '<p class="mu">لا توجد أندية أو أسر.</p>';

  const upcoming = ACTS.filter(a => pd(a.date) >= td()).sort(srt).slice(0, 3);
  $('#home-events').innerHTML = upcoming.map(a => row(a, 1)).join('') || '<p class="mu">لا توجد فعاليات قادمة.</p>';
}

/* ════════════════════════════════════════
   ADMIN – constants & helpers
   ════════════════════════════════════════ */
const PAGE_MAP = {
  DASH: 'dash', EVENTS: 'events', NEWS: 'news',
  CLUBS: 'clubs', FAMILIES: 'families',
  REQUESTS: 'reqs', OFFICES: 'offices',
  COLLEGES: 'colleges', USERS: 'users',
  PROFILE: 'profile',
  MEMBERSHIPS: 'club_members',
  CLUB_MEMBERS: 'club_members',
  FAMILY_MEMBERS: 'family_members',
};
const PG = [
  ['dash','المؤشرات'], ['events','الأحداث'], ['news','الأخبار'],
  ['clubs','الأندية'], ['families','الأسر'], ['reqs','الطلبات'],
  ['club_members','عضويات الأندية'],
  ['family_members','عضويات الأسر'],
  ['offices','المكاتب'], ['colleges','الكليات والبرامج'], ['users','المستخدمون والصلاحيات'],
  ['profile','الملف الشخصي'],
];
const ICO = {
  dash:'dashboard', events:'event', news:'newspaper',
  clubs:'groups', families:'diversity_3', reqs:'how_to_reg',
  club_members:'groups',
  family_members:'diversity_3',
  offices:'apartment', colleges:'school', users:'manage_accounts',
  profile:'person',
};
const GRP = [
  ['', ['dash']],
  ['المحتوى', ['events','news','clubs','families']],
  ['المتابعة', ['reqs','club_members','family_members']],
  ['الإدارة', ['offices','colleges','users']],
  ['الحساب', ['profile']],
];
const ROLES = { LEADER: 'مسؤول النظام', LEADER2: 'مسؤول', ADMIN: 'مشرف' };
const ST    = { NEW: 'جديد', ACCEPTED: 'مقبول', REJECTED: 'مرفوض' };
const TITLES = ['د.','أ.د.','أ.م.د.','أ.','م.'];

const S = { tab: 'dash', ev: '', q: '', st: '', mini: false, open: false };

const tbl = (h, r, e) =>
  `<div class="ow"><table><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>
  ${r.join('') || `<tr><td colspan="${h.length}" class="mu">${e || 'لا توجد بيانات'}</td></tr>`}
  </table></div>`;

const ac = l =>
  `<td class="ac">${l.length ? l.map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('') : '<span class="mu sm">عرض فقط</span>'}</td>`;

const fi  = (k, l, v = '', t = 'text') =>
  `<label>${l}<input id="f-${k}" type="${t}" class="in" value="${E(v)}"></label>`;
const fx  = (k, l, v = '') =>
  `<label>${l}<textarea id="f-${k}" class="in" rows="4" style="height:auto;padding:10px">${E(v)}</textarea></label>`;
const fs  = (k, l, o, v) =>
  `<label>${l}<select id="f-${k}" class="in">${o.map(([x, y]) =>
    `<option value="${x}"${x == v ? ' selected' : ''}>${E(y)}</option>`).join('')}</select></label>`;
const fv  = k => ($('#f-' + k) || {}).value?.trim() || '';

const form = (t, b, s) => modal(
  `<h3>${t}</h3><div class="fm">${b}<div id="f-er" class="er"></div><button class="bt" data-a="S:${s}">حفظ</button></div>`);
const bad  = er => { $('#f-er').innerHTML = er.join('<br>'); };
const ask  = (m, v, i) => modal(
  `<h3>${m}</h3><button class="bt" data-a="Y:${v}:${i}">تأكيد</button>`);

/* owner dropdown من السيرفر */
let OWNERS = [];
const foOwner = (v) => `<label>الجهة التابع لها (تظهر للجمهور تلقائياً)
  <select id="f-ow" class="in">
    ${OWNERS.map(o => `<option value="${o.kind}:${o.id}"${(o.kind + ':' + o.id) === v ? ' selected' : ''}>${E(o.name)}</option>`).join('')}
  </select></label>`;
const fvOwner = () => {
  const v = fv('ow');
  const [kind, id] = v.split(':');
  return { kind, id };
};

async function loadOwners() {
  try { OWNERS = await api('/admin/owners'); } catch { OWNERS = []; }
}

/* ════════════════════════════════════════
   ADMIN – render pages
   ════════════════════════════════════════ */
const PGS = {};

PGS.dash = async () => {
  try {
    // جلب الإحصائيات والأحداث بالتوازي (بدل بالتتابع) عشان السرعة
    const [st, evs] = await Promise.all([
      api('/admin/stats'),
      api('/admin/events?limit=20'),
    ]);
    const cards = evs.map(toUiEvent);
    $('#adm-b').innerHTML = `
      <div class="st">
        <div class="cd"><b>${st.events?.total ?? 0}</b><span class="mu sm">حدث</span></div>
        <div class="cd"><b>${st.news ?? 0}</b><span class="mu sm">خبر</span></div>
        <div class="cd"><b>${st.registrations?.NEW ?? 0}</b><span class="mu sm">طلب جديد</span></div>
        <div class="cd"><b>${st.seatsTaken ?? 0}</b><span class="mu sm">مقعد محجوز</span></div>
      </div>
      <h3 style="margin:18px 0 8px;font-weight:700">أحداثك والمسجلون فيها (اضغط على حدث)</h3>
      <div id="dash-ev-cards">${renderEvCards(cards)}</div>`;
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

function renderEvCards(evs) {
  if (!evs.length) return '<p class="mu">لا توجد أحداث.</p>';
  return `<div class="g3">${evs.map(a => {
    const rs = a.registrations || {};
    return `<button class="cd rw ec" data-a="ev:${a.id}">
      <b>${E(a.title)}</b>
      <span class="mu sm">${fl(a.date)} • ${E(at(a).org)}</span>
      ${a.regEndDate ? `<span class="mu sm" style="font-size:11px;color:var(--primary, #006a72)">آخر موعد: ${fl(a.regEndDate)}${a.regEndTime ? ' ' + t12(a.regEndTime) : ''}</span>` : ''}
      <span class="fx">
        <span class="bd">${rs.total ?? 0} طلب</span>
        ${rs.NEW ? `<span class="bd nw">${rs.NEW} جديد</span>` : ''}
        <span class="bd">${a.seatsTaken ?? 0}/${a.cap} مقعد</span>
        <span class="bd${a.open ? '' : ' cl'}">${a.open ? 'التسجيل مفتوح' : 'التسجيل مغلق'}</span>
      </span>
    </button>`;
  }).join('')}</div>`;
}

PGS.events = async () => {
  try {
    const rows = await api('/admin/events');
    const evs  = rows.map(toUiEvent);
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0;gap:8px">
        <button class="bt" data-a="ea:">+ إضافة حدث</button>
        <button type="button" class="bt b2" data-rp="open">استخراج تقرير</button>
      </div>` +
      tbl(
        ['الحدث','التاريخ','الجهة','المسؤول','النوع','المقاعد','التسجيل',''],
        evs.sort(srt).map(a =>
          `<tr>
            <td>${E(a.title)}</td>
            <td>${fl(a.date)}</td>
            <td>${E(at(a).org)}</td>
            <td>${E(at(a).sup)}</td>
            <td>${badge(a)}</td>
            <td>${a.seatsTaken ?? 0}/${a.cap}</td>
            <td><button class="tg${a.open ? ' on' : ''}" ${a.canManage ? `data-a="tg:${a.id}"` : 'disabled style="opacity:0.5;cursor:not-allowed" title="عرض فقط"'} aria-label="تبديل التسجيل"><i></i></button> <span class="sm">${a.open ? 'مفتوح' : 'مغلق'}</span></td>
            ${ac(a.canManage ? [['ev:' + a.id, 'المسجلون'], ['ea:' + a.id, 'تعديل'], ['ed:' + a.id, 'حذف']] : [])}
          </tr>`),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.news = async () => {
  try {
    const rows = await api('/admin/news');
    const nws  = rows.map(toUiNews);
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="na:">+ نشر خبر</button></div>` +
      tbl(
        ['الخبر','التاريخ','نُشر بواسطة',''],
        nws.sort((a, b) => b.date.localeCompare(a.date)).map(n =>
          `<tr>
            <td>${E(n.title)}</td>
            <td>${fl(n.date)}</td>
            <td>${E(at(n).org)} — ${E(at(n).sup)}</td>
            ${ac(n.canManage ? [['na:' + n.id, 'تعديل'], ['nd:' + n.id, 'حذف']] : [])}
          </tr>`),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.clubs    = () => PGS._grp('CLUB');
PGS.families = () => PGS._grp('FAMILY');
PGS._grp = async (type) => {
  const lbl = type === 'CLUB' ? 'نادي' : 'أسرة';
  const addKey = type === 'CLUB' ? 'gc:' : 'gf:';
  try {
    const rows = await api('/admin/groups?type=' + type);
    const grps = rows.map(toUiGroup);
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="${addKey}">+ إضافة ${lbl}</button></div>` +
      tbl(
        ['الاسم','الرئيس','الجهة','المسؤول',''],
        grps.map(g =>
          `<tr>
            <td>${E(g.name)}</td>
            <td>${E(g.head)}</td>
            <td>${E(at(g).org)}</td>
            <td>${E(at(g).sup)}</td>
            ${ac(g.canManage ? [['gmb:' + (type === 'CLUB' ? 'CLUB' : 'FAMILY') + ':' + g.id, 'الأعضاء (' + (g.memberCount || 0) + ')'], ['ga:' + g.id, 'تعديل'], ['gd:' + g.id, 'حذف']] : [['gmb:' + (type === 'CLUB' ? 'CLUB' : 'FAMILY') + ':' + g.id, 'الأعضاء (' + (g.memberCount || 0) + ')' ]])}
          </tr>`),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.reqs = async () => {
  try {
    const evs = await api('/admin/events');
    const myEvs = evs.filter(e => e.canManage !== false);
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin-bottom:12px;align-items:center;justify-content:space-between;gap:8px">
        <p class="mu" style="margin:0">اختر حدثاً لعرض المسجلين فيه وتصدير بياناتهم.</p>
        <button type="button" class="bt b2" data-rq="open">استخراج تقرير الطلبات</button>
      </div>` +
      renderEvCards(myEvs.map(toUiEvent));
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.offices = async () => {
  try {
    const rows = await api('/admin/offices');
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="oa:">+ إضافة مكتب</button></div>` +
      tbl(
        ['المكتب',''],
        rows.map(o =>
          `<tr><td>${E(o.name)}</td>${ac([['oa:' + o.id, 'تعديل'], ['od:' + o.id, 'حذف']])}</tr>`),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.colleges = async () => {
  try {
    const rows = await api('/admin/colleges');
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="ca:">+ إضافة كلية</button></div>` +
      tbl(
        ['الكلية','البرامج',''],
        rows.map(c =>
          `<tr>
            <td>${E(c.name)}</td>
            <td>${(c.programs || []).map(p => `<span class="bd">${E(p.name)}</span>`).join(' ') || '—'}</td>
            ${ac([['ca:' + c.id, 'تعديل'], ['cd:' + c.id, 'حذف']])}
          </tr>`),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

PGS.users = async () => {
  try {
    const rows = await api('/admin/users');
    $('#adm-b').innerHTML =
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="ua:">+ إضافة مستخدم جديد</button></div>` +
      tbl(
        ['المستخدم','اسم الدخول','الدور / الصفة','النطاق الصلاحي',''],
        rows.map(u => {
          const isTargetLeader = u.role === 'LEADER';
          const actions = [];
          // مسؤول النظام محمي تماماً ولا يمكن لأحد تعديله أو حذفه
          if (!isTargetLeader) {
            actions.push(['ua:' + u.id, 'تعديل']);
            actions.push(['ud:' + u.id, 'حذف']);
          }

          let scopeBadge = '';
          if (u.role === 'LEADER') {
            scopeBadge = '<span class="bd" style="background:#dbeafe;color:#1e40af;font-weight:600">كامل الصلاحيات (مسؤول النظام)</span>';
          } else if (u.global) {
            scopeBadge = '<span class="bd" style="background:#e0f2fe;color:#0369a1;font-weight:600">مسؤول عام</span>';
          } else {
            scopeBadge = (u.scopes || []).map(s => `<span class="bd">${E(s.name)}</span>`).join(' ') || '<span class="mu sm">—</span>';
          }

          return `<tr>
            <td><b>${E(u.title)} ${E(u.name)}</b></td>
            <td dir="ltr" class="sm">${E(u.username)}</td>
            <td><span class="bd ${u.role === 'LEADER' ? 'pr' : ''}">${ROLES[u.role] || u.role}</span></td>
            <td>${scopeBadge}</td>
            ${ac(actions)}
          </tr>`;
        }),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
};

let CURRENT_MB_TYPE = 'CLUB';
let CACHED_MEMBERSHIPS = [];

async function renderMembershipsView(type) {
  CURRENT_MB_TYPE = type;
  const isClub = type === 'CLUB';
  const entityTitle = isClub ? 'عضويات الأندية الطلابية' : 'عضويات الأسر الطلابية';
  const entitySingular = isClub ? 'نادي' : 'أسرة';
  const entityPlural = isClub ? 'الأندية' : 'الأسر';

  try {
    const groups = (await api('/admin/groups?type=' + type)) || [];
    const groupOpts = groups.map(g => `<option value="${g.id}">${entitySingular}: ${E(g.name)}</option>`).join('');

    $('#adm-b').innerHTML = `
      <div style="margin-bottom:16px">
        <h2 style="font-size:22px;font-weight:700;margin-bottom:4px">${entityTitle}</h2>
        <p class="mu sm">إدارة ومتابعة طلبات الانضمام واعتماد العضويات وتحديد الصلاحيات واستخراج التقارير الرسمية.</p>
      </div>
      <div class="fx" style="margin-bottom:14px;gap:8px;flex-wrap:wrap;align-items:center">
        <select id="mb-g" class="in" style="max-width:280px">
          <option value="">— كل ${entityPlural} الطلابية —</option>
          ${groupOpts}
        </select>
        <select id="mb-st" class="in" style="max-width:160px">
          <option value="">كل الحالات</option>
          <option value="NEW">قيد المراجعة</option>
          <option value="ACCEPTED">مقبول</option>
          <option value="REJECTED">مرفوض</option>
        </select>
        <span style="flex:1"></span>
        <button class="bt b2" data-a="mb-rpt:${type}" style="gap:6px">
          <span class="material-symbols-outlined text-sm">print</span>استخراج تقرير
        </button>
        <button class="bt" data-a="mba:${type}">+ إضافة عضو يدوي</button>
      </div>
      <div id="mb-t"><div class="page-loader"><span class="spinner lg"></span><span class="mu sm">جاري التحميل...</span></div></div>`;

    await loadMembershipsList(type);
    $('#mb-g').addEventListener('change', () => loadMembershipsList(type));
    $('#mb-st').addEventListener('change', () => loadMembershipsList(type));
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
}

PGS.club_members = async () => { await renderMembershipsView('CLUB'); };
PGS.family_members = async () => { await renderMembershipsView('FAMILY'); };
PGS.memberships = async () => { await renderMembershipsView('CLUB'); };

async function loadMembershipsList(type = CURRENT_MB_TYPE) {
  const gid = ($('#mb-g') || {}).value || '';
  const st  = ($('#mb-st') || {}).value || '';
  let url = '/admin/memberships';
  const qArr = [];
  if (gid) {
    qArr.push('groupId=' + encodeURIComponent(gid));
  } else {
    qArr.push('type=' + encodeURIComponent(type));
  }
  if (st) qArr.push('status=' + encodeURIComponent(st));
  if (qArr.length) url += '?' + qArr.join('&');

  try {
    const rows = await api(url);
    CACHED_MEMBERSHIPS = rows;
    renderMembershipsTable(rows, type);
  } catch (e) {
    $('#mb-t').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
}

function renderMembershipsTable(rows, type = CURRENT_MB_TYPE) {
  const ST_LABEL = { NEW: 'قيد المراجعة', ACCEPTED: 'مقبول', REJECTED: 'مرفوض' };
  const isClub = type === 'CLUB';

  $('#mb-t').innerHTML = tbl(
    ['#', 'العضو', 'الكود / القومي', 'الكلية / القسم', 'التواصل', isClub ? 'النادي الطلابي' : 'الأسرة الطلابية', 'الحالة', ''],
    rows.map((m, idx) => {
      return `<tr>
        <td>${idx + 1}</td>
        <td><b>${E(m.fullName)}</b></td>
        <td class="sm" dir="ltr">كود: ${E(m.studentId)}<br><span class="mu sm">قومي: ${E(m.nationalId)}</span></td>
        <td>${E(m.college)}<br><span class="mu sm">${E(m.department)}</span></td>
        <td class="sm" dir="ltr">موبايل: ${E(m.phone)}<br>واتساب: <a href="https://wa.me/2${E(m.whatsapp)}" target="_blank" style="color:#10B981;font-weight:700">${E(m.whatsapp)}</a></td>
        <td><b>${E(m.groupName)}</b></td>
        <td><span class="bd ${m.status === 'NEW' ? 'nw' : m.status === 'ACCEPTED' ? '' : 'cl'}">${ST_LABEL[m.status] || m.status}</span></td>
        ${ac([
          ['mbk:' + m.id, 'قبول'],
          ['mbn:' + m.id, 'رفض'],
          ['mbx:' + m.id, 'حذف']
        ])}
      </tr>`;
    }),
    'لا توجد طلبات عضوية حتى الآن.'
  );
}

async function membershipRoleModal(id) {
  const m = CACHED_MEMBERSHIPS.find(x => x.id === id);
  if (!m) return;

  let colleges = META.colleges || [];
  if (!colleges.length) {
    try { const metaRes = await api('/meta'); colleges = metaRes.colleges || []; } catch {}
  }
  const colOpts = colleges.map(c => `<option value="${c.id}"${(m.managerCollege && m.managerCollege.id === c.id) ? ' selected' : ''}>${E(c.name)}</option>`).join('');

  modal(`
    <h3>تحديد دور وصلاحيات العضو: ${E(m.fullName)}</h3>
    <div class="fm">
      <div class="cd rw" style="background:rgba(0,0,0,0.02);margin-bottom:8px">
        <b>${E(m.groupName)}</b>
        <span class="mu sm">${E(m.college)} — ${E(m.department)} | كود: ${E(m.studentId)}</span>
      </div>

      <label>الصفة
        <select id="f-mb-role" class="in">
          <option value="SUPERVISOR"${m.role === 'SUPERVISOR' ? ' selected' : ''}>مشرف (تحدد صلاحياته داخلياً)</option>
          <option value="MANAGER"${m.role === 'MANAGER' ? ' selected' : ''}>مسؤول</option>
        </select>
      </label>

      <div id="f-mb-mgr-box" ${m.role !== 'MANAGER' ? 'style="display:none"' : ''} class="fm" style="padding:0;gap:10px">
        <label>نطاق المسؤول
          <select id="f-mb-scope" class="in">
            <option value="GLOBAL"${m.managerScope === 'GLOBAL' ? ' selected' : ''}>مسؤول عام على كل الأنشطة بالجامعة</option>
            <option value="COLLEGE"${m.managerScope === 'COLLEGE' ? ' selected' : ''}>مسؤول في كلية معينة</option>
          </select>
        </label>

        <div id="f-mb-col-box" ${m.managerScope !== 'COLLEGE' ? 'style="display:none"' : ''}>
          <label>الكلية المسندة له
            <select id="f-mb-col" class="in">
              ${colOpts}
            </select>
          </label>
        </div>
      </div>

      <div id="f-mb-er" class="er"></div>
      <button class="bt" data-a="S:mbrole:${m.id}">حفظ التعديلات</button>
    </div>
  `);

  $('#f-mb-role').addEventListener('change', e => {
    const isMgr = e.target.value === 'MANAGER';
    $('#f-mb-mgr-box').style.display = isMgr ? 'grid' : 'none';
  });

  $('#f-mb-scope').addEventListener('change', e => {
    const isCol = e.target.value === 'COLLEGE';
    $('#f-mb-col-box').style.display = isCol ? 'block' : 'none';
  });
}

async function saveMembershipRole(id) {
  const role = $('#f-mb-role')?.value || 'SUPERVISOR';
  const scope = $('#f-mb-scope')?.value || 'GLOBAL';
  const colId = $('#f-mb-col')?.value || null;

  const body = { role };
  if (role === 'MANAGER') {
    body.managerScope = scope;
    body.managerCollegeId = scope === 'COLLEGE' ? colId : null;
  }

  try {
    await api('/admin/memberships/' + id, { method: 'PATCH', body });
    close();
    toast('تم تحديث صلاحية ودور العضو بنجاح ✓');
    await loadMembershipsList();
  } catch (e) {
    if ($('#f-mb-er')) $('#f-mb-er').textContent = e.message;
  }
}

async function membershipAddModal(type = CURRENT_MB_TYPE) {
  const isClub = type === 'CLUB';
  const groups = (await api('/admin/groups?type=' + type)) || [];
  const groupOpts = groups.map(g => `<option value="${g.id}">${E(g.name)}</option>`).join('');
  const colOpts = (META.colleges || []).map(c => `<option value="${E(c.name)}">${E(c.name)}</option>`).join('');

  modal(`
    <h3>إضافة عضو في ${isClub ? 'نادٍ طلابي' : 'أسرة طلابية'} يدوياً</h3>
    <div class="fm">
      <label>${isClub ? 'النادي الطلابي' : 'الأسرة الطلابية'}
        <select id="f-ma-g" class="in">${groupOpts}</select>
      </label>
      <div class="g2">
        <label>الاسم رباعي<input id="f-ma-n" class="in"></label>
        <label>الكود الجامعي<input id="f-ma-s" class="in" inputmode="numeric"></label>
        <label>الرقم القومي (14 رقماً)<input id="f-ma-nid" class="in" inputmode="numeric" maxlength="14"></label>
        <label>رقم الموبايل<input id="f-ma-p" class="in" inputmode="tel"></label>
        <label>رقم الواتساب<input id="f-ma-w" class="in" inputmode="tel"></label>
        <label>الكلية<select id="f-ma-c" class="in">${colOpts}</select></label>
      </div>
      <label>القسم / البرنامج<input id="f-ma-d" class="in"></label>
      <div id="f-ma-er" class="er"></div>
      <button class="bt" data-a="S:mba">إضافة العضو</button>
    </div>
  `);
}

async function saveManualMembership() {
  const v = id => ($('#' + id) || {}).value?.trim() || '';
  const er = [];
  if (!v('f-ma-n')) er.push('اكتب الاسم');
  if (!v('f-ma-s')) er.push('اكتب الكود الجامعي');
  if (!validEgyptianNID(v('f-ma-nid'))) er.push('الرقم القومي غير صحيح');
  if (!/^01[0125]\d{8}$/.test(v('f-ma-p'))) er.push('رقم الموبايل غير صحيح');
  if (!/^01[0125]\d{8}$/.test(v('f-ma-w'))) er.push('رقم الواتساب غير صحيح');
  if (er.length) {
    if ($('#f-ma-er')) $('#f-ma-er').innerHTML = er.join('<br>');
    return;
  }

  try {
    await api('/admin/memberships', {
      method: 'POST',
      body: {
        groupId: v('f-ma-g'),
        fullName: v('f-ma-n'),
        studentId: v('f-ma-s'),
        nationalId: v('f-ma-nid'),
        phone: v('f-ma-p'),
        whatsapp: v('f-ma-w'),
        college: v('f-ma-c'),
        department: v('f-ma-d'),
        role: v('f-ma-r'),
        status: 'ACCEPTED',
      },
    });
    close();
    toast('تمت إضافة العضو بنجاح ✓');
    await loadMembershipsList();
  } catch (e) {
    if ($('#f-ma-er')) $('#f-ma-er').textContent = e.message;
  }
}

/* ════════════════════════════════════════
   MEMBERSHIP REPORT SYSTEM (Excel / CSV / PDF)
   ════════════════════════════════════════ */
async function membershipExportModal(type = CURRENT_MB_TYPE) {
  const isClub = type === 'CLUB';
  const entityTitle = isClub ? 'الأندية الطلابية' : 'الأسر الطلابية';
  const entityPlural = isClub ? 'كل الأندية' : 'كل الأسر';

  const groups = (await api('/admin/groups?type=' + type)) || [];
  const currentGid = ($('#mb-g') || {}).value || '';
  const currentSt = ($('#mb-st') || {}).value || '';

  const groupOpts = groups.map(g =>
    `<option value="${g.id}"${g.id === currentGid ? ' selected' : ''}>${E(g.name)}</option>`
  ).join('');

  modal(`
    <h3>📊 استخراج تقرير عضويات ${entityTitle}</h3>
    <div class="fm">
      <label>نطاق التقرير
        <select id="rpt-mb-g" class="in">
          <option value="">— ${entityPlural} —</option>
          ${groupOpts}
        </select>
      </label>
      <label>حالة الطلبات
        <select id="rpt-mb-st" class="in">
          <option value="">كل الحالات</option>
          <option value="ACCEPTED"${currentSt === 'ACCEPTED' ? ' selected' : ''}>المقبولين فقط</option>
          <option value="NEW"${currentSt === 'NEW' ? ' selected' : ''}>قيد المراجعة فقط</option>
          <option value="REJECTED"${currentSt === 'REJECTED' ? ' selected' : ''}>المرفوضين</option>
        </select>
      </label>

      <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
        <button class="bt" id="rpt-mb-btn-xl" style="justify-content:center;gap:8px">
          <span class="material-symbols-outlined">table_view</span>تحميل تقرير Excel (.xlsx)
        </button>
        <button class="bt b2" id="rpt-mb-btn-csv" style="justify-content:center;gap:8px">
          <span class="material-symbols-outlined">description</span>تحميل تقرير CSV (.csv)
        </button>
        <button class="bt b2" id="rpt-mb-btn-print" style="justify-content:center;gap:8px">
          <span class="material-symbols-outlined">print</span>معاينة وطباعة التقرير (PDF)
        </button>
      </div>
    </div>
  `);

  const getExportParams = () => {
    const gid = $('#rpt-mb-g')?.value || '';
    const st = $('#rpt-mb-st')?.value || '';
    const q = [];
    if (gid) q.push('groupId=' + encodeURIComponent(gid));
    else q.push('type=' + encodeURIComponent(type));
    if (st) q.push('status=' + encodeURIComponent(st));
    return q.join('&');
  };

  $('#rpt-mb-btn-xl').addEventListener('click', () => {
    window.open('/api/admin/memberships/export?format=xlsx&' + getExportParams());
  });

  $('#rpt-mb-btn-csv').addEventListener('click', () => {
    window.open('/api/admin/memberships/export?format=csv&' + getExportParams());
  });

  $('#rpt-mb-btn-print').addEventListener('click', async () => {
    const gid = $('#rpt-mb-g')?.value || '';
    const st = $('#rpt-mb-st')?.value || '';
    close();
    await printMembershipsReport(type, gid, st);
  });
}

async function printMembershipsReport(type, gid, st) {
  const isClub = type === 'CLUB';
  let url = '/admin/memberships?';
  if (gid) url += 'groupId=' + encodeURIComponent(gid);
  else url += 'type=' + encodeURIComponent(type);
  if (st) url += '&status=' + encodeURIComponent(st);

  try {
    const rows = await api(url);
    const groups = (await api('/admin/groups?type=' + type)) || [];
    const entityName = gid ? (groups.find(g => g.id === gid)?.name || '') : (isClub ? 'كافة الأندية الطلابية' : 'كافة الأسر الطلابية');
    const MBROLES = { SUPERVISOR: 'مشرف', MANAGER: 'مسؤول' };
    const ST_LABEL = { NEW: 'قيد المراجعة', ACCEPTED: 'مقبول', REJECTED: 'مرفوض' };

    const printWin = window.open('', '_blank');
    if (!printWin) return toast('يرجى السماح بالنوافذ المنبثقة للطباعة', true);

    printWin.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>تقرير عضويات ${entityName} - جامعة الأقصر الأهلية</title>
        <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Readex Pro', sans-serif; margin: 24px; color: #111; direction: rtl; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #006a72; padding-bottom: 12px; margin-bottom: 20px; }
          .logo-box { text-align: right; }
          .logo-box h1 { font-size: 20px; margin: 0 0 4px 0; color: #006a72; }
          .logo-box p { margin: 0; font-size: 13px; color: #666; font-weight: 600; }
          .meta-box { text-align: left; font-size: 12px; color: #555; }
          .title { font-size: 18px; font-weight: 700; margin-bottom: 12px; }
          .summary { display: flex; gap: 16px; margin-bottom: 16px; }
          .summary-card { padding: 8px 16px; border: 1px solid #ddd; border-radius: 8px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
          th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: right; }
          th { background: #006a72; color: #fff; }
          tr:nth-child(even) { background: #f9f9f9; }
          @media print {
            body { margin: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo-box">
            <h1>جامعة الأقصر الأهلية</h1>
            <p>مُلتقى — منصة الأنشطة الطلابية | مستقبل له تاريخ</p>
          </div>
          <div class="meta-box">
            <div>تاريخ التقرير: ${new Date().toLocaleDateString('ar-EG')}</div>
            <div>إجمالي المسجلين: ${rows.length}</div>
          </div>
        </div>

        <div class="title">تقرير عضويات: ${entityName} ${st ? '(' + (ST_LABEL[st] || st) + ')' : ''}</div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>اسم الطالب</th>
              <th>الكود الجامعي</th>
              <th>الرقم القومي</th>
              <th>الكلية / البرنامج</th>
              <th>رقم الهاتف</th>
              <th>الكيان</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><b>${r.fullName}</b></td>
                <td>${r.studentId}</td>
                <td>${r.nationalId || '-'}</td>
                <td>${r.college} - ${r.department || '-'}</td>
                <td dir="ltr">${r.phone}</td>
                <td>${r.groupName}</td>
                <td>${ST_LABEL[r.status] || r.status}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="margin-top:30px;display:flex;justify-content:space-between;padding-top:20px;border-top:1px dashed #ccc">
          <div>مسؤول الأنشطة الطلابية: ....................</div>
          <div>رائد الشباب والأنشطة: ....................</div>
          <div>يعتمد،،</div>
        </div>

        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  } catch (e) {
    toast('تعذر إعداد التقرير: ' + e.message, true);
  }
}

PGS.profile = async () => {
  if (!ME) return;
  const isGlobal = !!ME.global;
  const roleName = ROLES[ME.role] || ME.role;
  const nm = Object.fromEntries(PG);

  const myPages = (ME.pages || []).map(p => PAGE_MAP[p] || p.toLowerCase()).filter(p => p !== 'profile');
  const pagesHtml = myPages.length
    ? myPages.map(p => `<span class="bd" style="font-size:13px;padding:4px 10px">${E(nm[p] || p)}</span>`).join(' ')
    : '<span class="mu">لا توجد صفحات مخصصة</span>';

  let scopesHtml = '';
  if (isGlobal) {
    scopesHtml = '<span class="bd" style="background:#e0f2fe;color:#0369a1;font-size:13px;padding:4px 10px;font-weight:700">صلاحية عامة (كامل الجامعة والوحدات التابعة)</span>';
  } else if (ME.scopes && ME.scopes.length) {
    scopesHtml = ME.scopes.map(s => `<span class="bd" style="font-size:13px;padding:4px 10px">${E(s.name)}</span>`).join(' ');
  } else {
    scopesHtml = '<span class="mu">لا توجد نطاقات محددة</span>';
  }

  $('#adm-b').innerHTML = `
    <div class="cd fm" style="max-width:760px;margin:12px 0;padding:24px">
      <div class="fx" style="align-items:center;gap:16px;margin-bottom:20px;border-bottom:1px solid rgba(0,0,0,0.08);padding-bottom:16px">
        <div style="width:56px;height:56px;border-radius:50%;background:var(--primary, #006a72);color:#fff;display:flex;align-items:center;justify-content:center">
          <span class="material-symbols-outlined" style="font-size:32px">person</span>
        </div>
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:700">${E(ME.fullName || (ME.title + ' ' + ME.name))}</h2>
          <div class="fx" style="gap:8px;align-items:center">
            <span class="mu sm" dir="ltr">@${E(ME.username)}</span>
            <span class="bd" style="background:#fef3c7;color:#92400e;font-size:12px">${roleName}</span>
          </div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:16px;margin-bottom:20px">
        <div class="cd rw" style="margin:0;background:rgba(0,0,0,0.02)">
          <span class="mu sm" style="font-weight:700;display:block;margin-bottom:4px">الاسم الكامل واللقب</span>
          <b>${E(ME.title || '')} ${E(ME.name || '')}</b>
        </div>
        <div class="cd rw" style="margin:0;background:rgba(0,0,0,0.02)">
          <span class="mu sm" style="font-weight:700;display:block;margin-bottom:4px">اسم المستخدم</span>
          <b dir="ltr">${E(ME.username)}</b>
        </div>
        <div class="cd rw" style="margin:0;background:rgba(0,0,0,0.02)">
          <span class="mu sm" style="font-weight:700;display:block;margin-bottom:4px">الدور الإداري</span>
          <b>${roleName}</b>
        </div>
      </div>

      <div style="margin-bottom:20px">
        <b class="sm" style="display:block;margin-bottom:8px;font-weight:700">النطاق والجهات التابع لها:</b>
        <div class="fx" style="flex-wrap:wrap;gap:8px">
          ${scopesHtml}
        </div>
      </div>

      <div style="margin-bottom:24px">
        <b class="sm" style="display:block;margin-bottom:8px;font-weight:700">الصفحات والصلاحيات المسموح بها:</b>
        <div class="fx" style="flex-wrap:wrap;gap:8px">
          ${pagesHtml}
        </div>
      </div>

      <div class="fx" style="border-top:1px solid rgba(0,0,0,0.08);padding-top:16px">
        <button class="bt" data-a="cpw" style="display:inline-flex;align-items:center;gap:6px">
          <span class="material-symbols-outlined" style="font-size:18px">key</span>
          تغيير كلمة المرور
        </button>
      </div>
    </div>`;
};

/* ════════════════════════════════════════
   ADMIN – evView (مسجلو الحدث)
   ════════════════════════════════════════ */
async function evView() {
  if (!S.ev) return adm();
  let evData, regs;
  try {
    const res = await api('/admin/events/' + S.ev + '/registrations');
    evData = res.event   ? toUiEvent(res.event)   : null;
    regs   = res.registrations || [];
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
    return;
  }

  const a = evData;
  $('#adm-b').innerHTML = `
    <button class="bt b2 sb" data-a="bk">‹ رجوع</button>
    <div class="cd fm" style="margin:12px 0">
      <div class="fx" style="justify-content:space-between">
        <div>
          <h2 style="font-size:20px;font-weight:700">${E(a?.title)}</h2>
          <div class="mu sm">${a ? fl(a.date) + ' • ' + t12(a.start) + ' - ' + t12(a.end) + ' • ' + E(a.place) : ''}</div>
          <div class="mu sm">${a ? E(at(a).org) + ' — ' + E(at(a).sup) : ''}${a?.regEndDate ? ` • <span style="color:var(--primary, #006a72);font-weight:600">آخر موعد للتسجيل: ${fl(a.regEndDate)}${a.regEndTime ? ' ' + t12(a.regEndTime) : ''}</span>` : ''}</div>
        </div>
        <div class="fx">
          <span class="sm">التسجيل ${a?.open ? 'مفتوح' : 'مغلق'}</span>
          <button class="tg${a?.open ? ' on' : ''}" data-a="tg:${S.ev}" aria-label="تبديل التسجيل"><i></i></button>
        </div>
      </div>
    </div>
    <div class="fx" style="margin-bottom:10px">
      <input id="ev-q" class="in" style="max-width:260px" placeholder="بحث بالاسم أو الرقم الجامعي" value="${E(S.q || '')}">
      <select id="ev-st" class="in" style="max-width:170px">
        <option value="">كل الحالات</option>
        ${Object.entries(ST).map(([k, v]) => `<option value="${k}"${S.st === k ? ' selected' : ''}>${v}</option>`).join('')}
      </select>
      <span style="flex:1"></span>
      <button class="bt" data-a="xl">تصدير Excel</button>
      <button class="bt b2" data-a="pd">تصدير PDF</button>
      <button class="bt b2" data-a="cs2">CSV</button>
    </div>
    <div id="ev-t"></div>`;

  evTbl(regs);
}

function evTbl(regs) {
  const q = (S.q || '').trim();
  const l = (regs || []).filter(x =>
    (!S.st || x.status === S.st) &&
    (!q    || (x.name + x.studentId + (x.nationalId || '') + x.code).includes(q)));

  const MD2 = { INDIVIDUAL: 'فردي', TEAM: 'فريق' };
  $('#ev-t').innerHTML = tbl(
    ['#','مقدّم الطلب','الكلية / الفرقة','التواصل','النوع','الحالة',''],
    l.map((x, i) =>
      `<tr>
        <td>${i + 1}</td>
        <td>${E(x.name)}<br><span class="mu sm" dir="ltr">كود: ${E(x.studentId)}${x.nationalId ? ` • قومي: ${E(x.nationalId)}` : ''}</span>
          ${x.mode === 'TEAM' ? `<br><span class="mu sm">الفريق: ${E(x.teamName)} — ${(x.members || []).map(m => E(m.name)).join('، ')}</span>` : ''}
        </td>
        <td>${E(x.college)}<br><span class="mu sm">${E(x.year)}</span></td>
        <td class="sm" dir="ltr">${E(x.phone)}<br>${E(x.email)}</td>
        <td>${x.mode === 'TEAM' ? 'فريق (' + x.participants + ')' : 'فردي'}</td>
        <td>${ST[x.status] || x.status}</td>
        ${ac([['rk:' + x.id, 'قبول'], ['rn:' + x.id, 'رفض'], ['rx:' + x.id, 'حذف']])}
      </tr>`),
    'لا يوجد مسجلون بعد.',
  );
}

/* PDF export (browser print) */
function exportPdf() {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentWindow.document;
  d.open();
  const evId = S.ev;
  // نجيب الـ table الموجودة في الصفحة ونطبعها
  const tblHtml = $('#ev-t')?.innerHTML || '';
  d.write(`<html dir="rtl" lang="ar"><head><meta charset="utf-8">
    <title>مسجلو الحدث</title>
    <style>body{font-family:Tahoma,Arial,sans-serif}table{border-collapse:collapse;width:100%;font-size:10px}th,td{border:1px solid #999;padding:4px;text-align:right}th{background:#e3f0f1}@page{size:A4 landscape;margin:10mm}.ac{display:none}</style>
    </head><body>${tblHtml}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 300);
}

/* ════════════════════════════════════════
   ADMIN – event & entity forms (Save)
   ════════════════════════════════════════ */
async function evForm(id) {
  await loadOwners();
  if (!META.categories || !META.categories.length) {
    try { const m = await api('/meta'); if (m) META = m; } catch {}
  }
  const cats = (META.categories && META.categories.length) ? META.categories : DEFAULT_CATEGORIES;

  let a = {};
  if (id) {
    try {
      const res = await api('/admin/events/' + id);
      a = toUiEvent(res);
      if (a.canManage === false) {
        toast('هذا الحدث خارج نطاق صلاحياتك ولا يمكنك تعديله', true);
        return;
      }
    } catch (e) {
      toast(e.message || 'هذا الحدث خارج نطاق صلاحياتك', true);
      return;
    }
  } else {
    if (!OWNERS.length) {
      toast('ليس لديك صلاحية لإضافة أحداث في أي نطاق', true);
      return;
    }
  }
  const defOwner = a.organizer ? (a.organizer.kind + ':' + a.organizer.id) : (OWNERS[0] ? OWNERS[0].kind + ':' + OWNERS[0].id : '');

  const curCats = (a.categories && a.categories.length)
    ? a.categories.map(c => String(c).toUpperCase())
    : (a.cat ? [String(a.cat).toUpperCase()] : [cats[0]?.key]);

  const catCheckboxes = `<div class="fm" style="margin: 6px 0;">
    <label class="sm" style="font-weight:700">التصنيفات (اختر من 1 إلى 3 تصنيفات كحد أقصى):</label>
    <div id="f-cats" class="cb" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px">
      ${cats.map(c => `
        <label class="op" style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.05);padding:6px 12px;border-radius:8px;cursor:pointer">
          <input type="checkbox" name="f-cat-item" value="${c.key}" ${curCats.includes(c.key) ? 'checked' : ''}>
          <span>${E(c.label)}</span>
        </label>
      `).join('')}
    </div>
  </div>`;

  form(id ? 'تعديل حدث' : 'إضافة حدث',
    fi('t', 'اسم الحدث', a.title || '') +
    catCheckboxes +
    '<div class="g2">' +
    fi('d', 'التاريخ', a.date || '', 'date') +
    fi('s', 'من', a.start || '10:00', 'time') +
    fi('e', 'إلى', a.end || '12:00', 'time') +
    fi('p', 'المكان', a.place || '') +
    fi('k', 'السعة', a.cap || 50, 'number') +
    '</div>' +
    '<div class="g2">' +
    fi('rd', 'تاريخ انتهاء التسجيل (اختياري)', a.regEndDate || '', 'date') +
    fi('re', 'وقت انتهاء التسجيل (اختياري)', a.regEndTime || '', 'time') +
    '</div>' +
    foOwner(defOwner) +
    fs('m', 'نوع المشاركة', [['INDIVIDUAL','فردي'],['TEAM','فريق فقط'],['BOTH','فردي أو فريق']], (a.mode || 'individual').toUpperCase()) +
    `<div id="f-tm" class="g2"${(a.mode || 'individual') === 'individual' ? ' hidden' : ''}>` +
    fi('a', 'أقل عدد في الفريق', a.tmin || 2, 'number') +
    fi('b', 'أكبر عدد', a.tmax || 4, 'number') +
    '</div>' +
    fx('x', 'الوصف', a.desc || ''),
    'e:' + (id || ''));
}

async function saveEvent(id) {
  const m = fv('m'), er = [];
  if (!fv('t')) er.push('اكتب اسم الحدث');
  if (!fv('d')) er.push('اختر التاريخ');
  if (!fv('s') || !fv('e') || fv('e') <= fv('s')) er.push('وقت النهاية يجب أن يكون بعد البداية');
  if (!(+fv('k') > 0)) er.push('السعة غير صحيحة');
  if (m !== 'INDIVIDUAL') {
    if (!(+fv('a') >= 2) || +fv('b') < +fv('a')) er.push('حدود الفريق غير صحيحة');
  }

  const regEndDate = fv('rd') || undefined;
  const regEndTime = fv('re') || undefined;
  if (regEndDate && fv('d') && regEndDate > fv('d')) {
    er.push('تاريخ انتهاء التسجيل لا يمكن أن يكون بعد تاريخ الحدث');
  }

  const selectedCats = $$('#f-cats input[type="checkbox"]:checked').map(x => x.value);
  if (!selectedCats.length) er.push('اختر تصنيفاً واحداً على الأقل');
  if (selectedCats.length > 3) er.push('الحد الأقصى للتصنيفات هو 3');

  if (er.length) return bad(er);

  const owner = fvOwner();
  const body = {
    title: fv('t'),
    category: selectedCats[0],
    categories: selectedCats,
    date: fv('d'),
    startTime: fv('s'), endTime: fv('e'), place: fv('p'),
    description: fv('x'), capacity: +fv('k'), mode: m,
    regEndDate: regEndDate || null,
    regEndTime: regEndTime || null,
    owner,
    registrationOpen: true,
  };
  if (m !== 'INDIVIDUAL') { body.teamMin = +fv('a'); body.teamMax = +fv('b'); }

  try {
    if (id) await api('/admin/events/' + id, { method: 'PATCH', body });
    else     await api('/admin/events',       { method: 'POST',  body });
    close(); S.tab = 'events'; await adm();
  } catch (e) { bad([e.message]); }
}

async function newsForm(id) {
  await loadOwners();
  let n = { title: '', body: '' };
  if (id) {
    try {
      const rows = await api('/admin/news');
      const found = rows.find(x => x.id === id);
      if (found) {
        n = toUiNews(found);
        if (n.canManage === false) {
          toast('هذا الخبر خارج نطاق صلاحياتك ولا يمكنك تعديله', true);
          return;
        }
      }
    } catch {}
  } else {
    if (!OWNERS.length) {
      toast('ليس لديك صلاحية لنشر أخبار في أي نطاق', true);
      return;
    }
  }
  const defOwner = n.organizer ? (n.organizer.kind + ':' + n.organizer.id) : (OWNERS[0] ? OWNERS[0].kind + ':' + OWNERS[0].id : '');
  form(id ? 'تعديل خبر' : 'نشر خبر',
    fi('t', 'عنوان الخبر', n.title) + fx('x', 'نص الخبر', n.body) + foOwner(defOwner),
    'n:' + (id || ''));
}

async function saveNews(id) {
  const er = [];
  if (!fv('t')) er.push('اكتب عنوان الخبر');
  if (!fv('x')) er.push('اكتب نص الخبر');
  if (er.length) return bad(er);
  const body = { title: fv('t'), body: fv('x'), owner: fvOwner() };
  try {
    if (id) await api('/admin/news/' + id, { method: 'PATCH', body });
    else     await api('/admin/news',       { method: 'POST',  body });
    close(); await adm();
  } catch (e) { bad([e.message]); }
}

async function grpForm(type, id) {
  await loadOwners();
  let g = { name: '', head: '', desc: '' };
  if (id) {
    try {
      const rows = await api('/admin/groups?type=' + type);
      const found = rows.find(x => x.id === id);
      if (found) {
        g = toUiGroup(found);
        if (g.canManage === false) {
          toast('هذا العنصر خارج نطاق صلاحياتك ولا يمكنك تعديله', true);
          return;
        }
      }
    } catch {}
  } else {
    if (!OWNERS.length) {
      toast('ليس لديك صلاحية لإضافة عناصر في أي نطاق', true);
      return;
    }
  }
  const lbl = type === 'CLUB' ? 'النادي' : 'الأسرة';
  const defOwner = g.organizer ? (g.organizer.kind + ':' + g.organizer.id) : (OWNERS[0] ? OWNERS[0].kind + ':' + OWNERS[0].id : '');
  form(id ? 'تعديل ' + lbl : 'إضافة ' + lbl,
    fi('t', 'اسم ' + lbl, g.name) +
    fi('h', 'الرئيس', g.head) +
    fx('x', 'نبذة', g.desc) +
    foOwner(defOwner),
    (type === 'CLUB' ? 'gc:' : 'gf:') + (id || ''));
}

async function saveGrp(type, id) {
  const er = [];
  if (!fv('t')) er.push('اكتب الاسم');
  if (er.length) return bad(er);
  const body = { type, name: fv('t'), head: fv('h') || undefined, description: fv('x'), owner: fvOwner() };
  try {
    if (id) await api('/admin/groups/' + id, { method: 'PATCH', body });
    else     await api('/admin/groups',       { method: 'POST',  body });
    close(); await adm();
  } catch (e) { bad([e.message]); }
}

async function offForm(id) {
  let o = { name: '' };
  if (id) {
    try {
      const rows = await api('/admin/offices');
      const found = rows.find(x => x.id === id);
      if (found) o = found;
    } catch {}
  }
  form(id ? 'تعديل مكتب' : 'إضافة مكتب', fi('t', 'اسم المكتب', o.name), 'o:' + (id || ''));
}

async function saveOff(id) {
  if (!fv('t')) return bad(['اكتب اسم المكتب']);
  try {
    if (id) await api('/admin/offices/' + id, { method: 'PATCH', body: { name: fv('t') } });
    else     await api('/admin/offices',       { method: 'POST',  body: { name: fv('t') } });
    close(); await adm();
  } catch (e) { bad([e.message]); }
}

async function colForm(id) {
  let c = { name: '', programs: [] };
  if (id) {
    try {
      const rows = await api('/admin/colleges');
      const found = rows.find(x => x.id === id);
      if (found) c = found;
    } catch {}
  }
  form(id ? 'تعديل كلية' : 'إضافة كلية',
    fi('t', 'اسم الكلية', c.name) +
    fx('x', 'البرامج (كل برنامج في سطر)', (c.programs || []).map(p => p.name).join('\n')),
    'c:' + (id || ''));
}

async function saveCol(id) {
  if (!fv('t')) return bad(['اكتب اسم الكلية']);
  const programs = fv('x').split('\n').map(x => x.trim()).filter(Boolean);
  try {
    const body = { name: fv('t'), programs };
    if (id) await api('/admin/colleges/' + id, { method: 'PATCH', body });
    else     await api('/admin/colleges',       { method: 'POST',  body });
    close(); await adm();
  } catch (e) { bad([e.message]); }
}

async function userForm(id) {
  let u = { title: 'د.', name: '', username: '', role: 'LEADER2', scopes: [], pages: [] };
  let owners = [];
  try { owners = await api('/admin/owners'); } catch {}
  if (id) {
    try {
      const rows = await api('/admin/users');
      const found = rows.find(x => x.id === id);
      if (found) u = found;
    } catch {}
  }

  // مسؤول النظام محمي تماماً ومحدش يقدر يعدل عليه
  if (id && u.role === 'LEADER') {
    return toast('لا يمكن تعديل حساب مسؤول النظام، الحساب محمي تماماً', true);
  }

  const allPages = PG.filter(p => p[0] !== 'users' && p[0] !== 'profile');
  const cb = (bid, items, selected) =>
    `<div id="${bid}" class="cb">${items.map(([v, t]) =>
      `<label class="op"><input type="checkbox" value="${v}"${selected.includes(v) ? ' checked' : ''}> ${E(t)}</label>`
    ).join('')}</div>`;

  const selScopes = (u.scopes || []).map(s => s.kind + ':' + s.id);
  const defPages = ['dash', 'events', 'news', 'clubs', 'families', 'club_members', 'family_members', 'reqs'];
  const selPages = (u.pages && u.pages.length) ? u.pages.map(p => PAGE_MAP[p] || p.toLowerCase()) : (id ? [] : defPages);

  const roleOpts = [
    ['LEADER2', 'مسؤول (عام أو على كلية معينة)'],
    ['ADMIN', 'مشرف (تحدد له الصلاحيات والصفحات بدقة)'],
  ];
  if (!id) {
    roleOpts.unshift(['LEADER', 'مسؤول النظام (كامل الصلاحيات — محمي من التعديل)']);
  }

  form(id ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم إداري جديد',
    '<div class="g2">' +
    fs('tt', 'اللقب', TITLES.map(t => [t, t]), u.title) +
    fi('n',  'الاسم', u.name) +
    fi('u',  'اسم المستخدم', u.username) +
    fi('w',  id ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء)' : 'كلمة المرور', '', 'password') +
    '</div>' +
    fs('r', 'الدور / الصفة', roleOpts, u.role) +
    '<div id="u-scope-box" style="margin-top:10px">' +
    '<b class="sm">نطاق المسؤول أو المشرف (مكتب / كلية / برنامج)</b>' +
    '<p class="mu sm" style="margin-bottom:6px">إذا لم تحدد أي نطاق، سيعتبر المستخدم «مسؤولاً عاماً» بصلاحية شاملة على كافة الكليات.</p>' +
    cb('f-sc', owners.map(o => [o.kind + ':' + o.id, o.name]), selScopes) +
    '</div>' +
    '<div id="u-pages-box" style="margin-top:10px">' +
    '<b class="sm">الصفحات المسموح له بدخولها</b>' +
    cb('f-pg', allPages, selPages) +
    '</div>',
    'u:' + (id || ''));

  function updateRoleUi() {
    const roleVal = $('#f-r')?.value;
    const scopeBox = $('#u-scope-box');
    const pagesBox = $('#u-pages-box');
    if (roleVal === 'LEADER') {
      if (scopeBox) scopeBox.style.display = 'none';
      if (pagesBox) pagesBox.style.display = 'none';
    } else {
      if (scopeBox) scopeBox.style.display = 'block';
      if (pagesBox) pagesBox.style.display = 'block';
    }
  }

  $('#f-r')?.addEventListener('change', updateRoleUi);
  updateRoleUi();
}

async function saveUser(id) {
  const er = [];
  if (!fv('n')) er.push('اكتب الاسم');
  if (!fv('u')) er.push('اكتب اسم المستخدم');
  const pw = fv('w');
  if (!id && !pw) er.push('اكتب كلمة المرور للمستخدم الجديد');
  if (pw && pw.length < 8) er.push('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
  if (er.length) return bad(er);

  const scopes = $$('#f-sc input:checked').map(x => {
    const [kind, id_] = x.value.split(':');
    return { kind, id: id_ };
  });
  const pages = $$('#f-pg input:checked').map(x => {
    // نرد الـ key للسيرفر uppercase
    const found = Object.entries(PAGE_MAP).find(([, v]) => v === x.value);
    return found ? found[0] : x.value.toUpperCase();
  });

  const body = {
    title: fv('tt'), name: fv('n'), username: fv('u'),
    role: fv('r'), scopes, pages,
  };
  // لا نرسل كلمة المرور إطلاقاً في حالة التعديل إذا كانت فارغة
  if (pw) body.password = pw;

  try {
    if (id) await api('/admin/users/' + id, { method: 'PATCH', body });
    else     await api('/admin/users',       { method: 'POST',  body });
    close(); await adm();
  } catch (e) { bad([e.message]); }
}

function changePasswordModal() {
  modal(`
    <h3>تغيير كلمة المرور</h3>
    <div class="fm">
      <label>كلمة المرور الحالية<input id="f-old-pw" type="password" class="in" autocomplete="current-password"></label>
      <label>كلمة المرور الجديدة<input id="f-new-pw" type="password" class="in" autocomplete="new-password"></label>
      <label>تأكيد كلمة المرور الجديدة<input id="f-conf-pw" type="password" class="in" autocomplete="new-password"></label>
      <div id="f-pw-er" class="er"></div>
      <button class="bt" data-a="S:cpw">حفظ كلمة المرور</button>
    </div>
  `);
}

async function saveChangePassword() {
  const oldPw = $('#f-old-pw')?.value || '';
  const newPw = $('#f-new-pw')?.value || '';
  const confPw = $('#f-conf-pw')?.value || '';
  const er = [];
  if (!oldPw) er.push('أدخل كلمة المرور الحالية');
  if (!newPw || newPw.length < 6) er.push('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل');
  if (newPw !== confPw) er.push('كلمتا المرور غير متطابقتين');
  if (er.length) {
    if ($('#f-pw-er')) $('#f-pw-er').innerHTML = er.join('<br>');
    return;
  }
  try {
    const res = await api('/me/password', {
      method: 'POST',
      body: { currentPassword: oldPw, newPassword: newPw },
    });
    close();
    toast(res.message || 'تم تغيير كلمة المرور بنجاح');
  } catch (e) {
    if ($('#f-pw-er')) $('#f-pw-er').innerHTML = E(e.message);
  }
}

/* ════════════════════════════════════════
   ADMIN – adm() main render
   ════════════════════════════════════════ */
async function adm() {
  const r = $('#adm-root');
  if (!r) return;

  // جلب ME لو مش موجود
  if (!ME) {
    try {
      const res = await api('/me');
      ME = res.user ?? res;
    } catch (e) {
      if (e.status === 401) { ME = null; }
    }
  }

  if (!ME) {
    r.innerHTML = `
      <div class="cd fm" style="max-width:380px;margin:40px auto">
        <b>دخول فريق الإدارة</b>
        <input id="a-u" class="in" placeholder="اسم المستخدم" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">
        <input id="a-pw" type="password" class="in" placeholder="كلمة المرور" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false">
        <button class="bt" data-a="login" style="width:100%;justify-content:center;gap:8px">دخول</button>
        <span id="a-e" class="er"></span>
      </div>`;
    return;
  }

  // نحوّل pages من السيرفر (DASH, EVENTS…) للـ keys القديمة (dash, events…)
  let myPages = (ME.pages || []).map(p => PAGE_MAP[p] || p.toLowerCase());
  if (ME.role === 'LEADER' || ME.role === 'LEADER2') {
    myPages = PG.map(p => p[0]);
  } else {
    if (!myPages.includes('profile')) myPages.push('profile');
    if (myPages.includes('clubs')) {
      if (!myPages.includes('club_members')) myPages.push('club_members');
    }
    if (myPages.includes('families')) {
      if (!myPages.includes('family_members')) myPages.push('family_members');
    }
    if (myPages.includes('memberships')) {
      if (!myPages.includes('club_members')) myPages.push('club_members');
      if (!myPages.includes('family_members')) myPages.push('family_members');
    }
  }
  const pages   = PG.filter(p => myPages.includes(p[0]));
  if (!pages.some(p => p[0] === S.tab)) S.tab = pages[0]?.[0] || 'profile';

  const nm    = Object.fromEntries(PG);
  const item  = k => `<button class="si${S.tab === k && !S.ev ? ' on' : ''}" data-a="t:${k}">
    <span class="material-symbols-outlined">${ICO[k]}</span>
    <span class="lb">${nm[k]}</span>
  </button>`;

  r.innerHTML = `
    <div class="adm${S.mini ? ' mini' : ''}${S.open ? ' open' : ''}">
      <aside class="sbar">
        <div class="uc" data-a="t:profile" style="cursor:pointer" title="عرض الملف الشخصي"><b>${E(ME.fullName || ME.name)}</b><span class="bd">${ROLES[ME.role] || ME.role}</span></div>
        ${GRP.map(([g, ks]) => {
          const l = ks.filter(k => pages.some(p => p[0] === k));
          return l.length ? `<div class="sg">${g ? `<small class="mu lb">${g}</small>` : ''}${l.map(item).join('')}</div>` : '';
        }).join('')}
        <div class="sg" style="margin-top:auto">
          <button class="si" data-a="sbc"><span class="material-symbols-outlined">menu_open</span><span class="lb">تصغير القائمة</span></button>
          <button class="si" data-a="out"><span class="material-symbols-outlined">logout</span><span class="lb">خروج</span></button>
        </div>
      </aside>
      <div class="am">
        <div class="fx at">
          <button class="bt b2 sb2" data-a="sbo">☰ القائمة</button>
          <h1>${S.ev ? 'مسجلو الحدث' : (nm[S.tab] || '')}</h1>
        </div>
        <div id="adm-b"><div class="page-loader"><span class="spinner lg"></span><span class="mu sm">جاري التحميل...</span></div></div>
      </div>
    </div>`;

  if (S.ev) evView();
  else if (S.tab && PGS[S.tab]) await PGS[S.tab]();

  // تحميل owners في الخلفية عشان الفورم يفتح أسرع
  if (!OWNERS.length) loadOwners();
}

/* ════════════════════════════════════════
   ADMIN – act() (event dispatcher)
   ════════════════════════════════════════ */
async function act(c) {
  const parts = c.split(':');
  const k = parts[0] || '';
  const i = parts[1] || '';
  const j = parts.slice(2).join(':'); // استرجاع باقي الـ ID بالكامل حتى لو فيه نقطتين أو غيره

  // ─── Login / Logout ───
  if (k === 'login') {
    // حماية من الضغط المزدوج (خاصة على الموبايل)
    if (act._loginBusy) return;

    const btn = $('[data-a="login"]');
    const uInput = $('#a-u');
    const pInput = $('#a-pw');

    // ننتظر لحظة عشان الـ autofill على الموبايل يكمل تعبئة القيم
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

    const uVal = uInput ? uInput.value.trim() : '';
    const pVal = pInput ? pInput.value.trim() : '';

    if (!uVal || !pVal) {
      if ($('#a-e')) $('#a-e').textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور';
      return;
    }

    act._loginBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> جاري التحقق...';
    }
    if ($('#a-e')) $('#a-e').textContent = '';

    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: { username: uVal, password: pVal },
      });
      ME = res.user ?? res;
      await adm();
    } catch (e) {
      if ($('#a-e')) $('#a-e').textContent = e.message;
      if (btn) { btn.disabled = false; btn.innerHTML = 'دخول'; }
    } finally {
      act._loginBusy = false;
    }
    return;
  }
  if (k === 'out') {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    ME = null; S.ev = ''; await adm();
    return;
  }

  // ─── Navigation ───
  if (k === 'sbc') { S.mini = !S.mini; adm(); return; }
  if (k === 'sbo') { S.open = !S.open; adm(); return; }
  if (k === 't')   {
    S.ev = ''; S.open = false; S.tab = i;
    // نظهر spinner فوراً قبل ما البيانات تحمل
    const ab = $('#adm-b');
    if (ab) ab.innerHTML = '<div class="page-loader"><span class="spinner lg"></span><span class="mu sm">جاري التحميل...</span></div>';
    // نحدث الـ sidebar highlights فوراً
    $$('.si').forEach(b => b.classList.toggle('on', b.dataset?.a === 't:' + i));
    await adm(); return;
  }
  if (k === 'ev')  {
    S.ev = i; S.q = ''; S.st = ''; S.open = false;
    const ab = $('#adm-b');
    if (ab) ab.innerHTML = '<div class="page-loader"><span class="spinner lg"></span><span class="mu sm">جاري التحميل...</span></div>';
    await adm(); return;
  }
  if (k === 'bk')  { S.ev = ''; adm(); return; }

  // ─── Toggle registration ───
  if (k === 'tg') {
    try {
      // نجيب الحالة الحالية
      const ev = toUiEvent(await api('/admin/events/' + i));
      await api('/admin/events/' + i, { method: 'PATCH', body: { registrationOpen: !ev.open } });
      toast(ev.open ? 'تم إغلاق التسجيل' : 'تم فتح التسجيل');
      S.ev ? evView() : adm();
    } catch (e) { toast(e.message, true); }
    return;
  }

  // ─── Forms: add/edit ───
  if (k === 'ea') { await evForm(i); return; }
  if (k === 'na') { await newsForm(i); return; }
  if (k === 'gc' || k === 'gf') {
    await grpForm(k === 'gc' ? 'CLUB' : 'FAMILY', j || i); return;
  }
  if (k === 'gmb') {
    if (i === 'CLUB' || i === 'FAMILY') {
      S.tab = i === 'CLUB' ? 'club_members' : 'family_members';
      S.ev = '';
      await adm();
      setTimeout(() => { const sel = $('#mb-g'); if (sel) { sel.value = j; loadMembershipsList(i); } }, 50);
      return;
    }
    S.tab = 'club_members'; S.ev = ''; await adm();
    setTimeout(() => { const sel = $('#mb-g'); if (sel) { sel.value = i; loadMembershipsList('CLUB'); } }, 50);
    return;
  }
  if (k === 'mb-rpt') { await membershipExportModal(i); return; }
  if (k === 'mba') { await membershipAddModal(i || (S.tab === 'family_members' ? 'FAMILY' : 'CLUB')); return; }
  if (k === 'ga') {
    // ga:CLUB:id أو ga:FAMILY:id أو ga:club: (بدون id)
    const type = i.toUpperCase(); const gid = j;
    await grpForm(type, gid); return;
  }
  if (k === 'oa') { await offForm(i); return; }
  if (k === 'ca') { await colForm(i); return; }
  if (k === 'ua') { await userForm(i); return; }
  if (k === 'cpw') { changePasswordModal(); return; }
  if (k === 'mba') { await membershipAddModal(); return; }
  if (k === 'mbrole') { await membershipRoleModal(i); return; }

  // ─── Save (من داخل form) ───
  if (k === 'S') {
    const sk = i;
    const sid = j || '';
    if (sk === 'cpw') { await saveChangePassword(); return; }
    if (sk === 'e')  { await saveEvent(sid); return; }
    if (sk === 'n')  { await saveNews(sid);  return; }
    if (sk === 'gc') { await saveGrp('CLUB',   sid); return; }
    if (sk === 'gf') { await saveGrp('FAMILY', sid); return; }
    if (sk === 'o')  { await saveOff(sid);  return; }
    if (sk === 'c')  { await saveCol(sid);  return; }
    if (sk === 'u')  { await saveUser(sid); return; }
    if (sk === 'mbrole') { await saveMembershipRole(sid); return; }
    if (sk === 'mba')    { await saveManualMembership(); return; }
  }

  // ─── Delete (ask confirmation) ───
  if (['ed','nd','gd','od','cd','ud'].includes(k)) { ask('تأكيد الحذف؟', k, i); return; }

  // ─── Confirm delete ───
  if (k === 'Y') {
    const [yk, yid] = [i, j];
    const pathMap = { ed: '/admin/events/', nd: '/admin/news/', gd: '/admin/groups/', od: '/admin/offices/', cd: '/admin/colleges/', ud: '/admin/users/' };
    const path = pathMap[yk];
    if (!path) return;
    try {
      const extra = yk === 'ed' ? '?force=true' : '';
      await api(path + yid + extra, { method: 'DELETE' });
      close();
      if (S.ev && yk === 'ed') { S.ev = ''; }
      await adm();
    } catch (e) { close(); toast(e.message, true); }
    return;
  }

  // ─── Club Membership status ───
  if (k === 'mbk') {
    try {
      await api('/admin/memberships/' + i, { method: 'PATCH', body: { status: 'ACCEPTED' } });
      toast('تم قبول طلب العضوية ✓');
      await loadMembershipsList();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (k === 'mbn') {
    try {
      await api('/admin/memberships/' + i, { method: 'PATCH', body: { status: 'REJECTED' } });
      toast('تم رفض طلب العضوية');
      await loadMembershipsList();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (k === 'mbx') {
    try {
      await api('/admin/memberships/' + i, { method: 'DELETE' });
      toast('تم حذف العضوية بنجاح');
      await loadMembershipsList();
    } catch (e) { toast(e.message, true); }
    return;
  }

  // ─── Registration status ───
  if (k === 'rk') {
    try {
      await api('/admin/registrations/' + i, { method: 'PATCH', body: { status: 'ACCEPTED' } });
      await reloadEvTbl();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (k === 'rn') {
    try {
      await api('/admin/registrations/' + i, { method: 'PATCH', body: { status: 'REJECTED' } });
      await reloadEvTbl();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (k === 'rx') {
    try {
      await api('/admin/registrations/' + i, { method: 'DELETE' });
      await reloadEvTbl();
    } catch (e) { toast(e.message, true); }
    return;
  }

  // ─── Export ───
  if (k === 'xl')  { window.open('/api/admin/events/' + S.ev + '/export?format=xlsx'); return; }
  if (k === 'cs2') { window.open('/api/admin/events/' + S.ev + '/export?format=csv');  return; }
  if (k === 'pd')  { exportPdf(); return; }
}

async function reloadEvTbl() {
  try {
    const res = await api('/admin/events/' + S.ev + '/registrations');
    evTbl(res.registrations || []);
  } catch (e) { toast(e.message, true); }
}

/* ════════════════════════════════════════
   CONTACT FORM
   ════════════════════════════════════════ */
async function sendContact(btn) {
  const form_ = btn.closest('form') || btn.closest('div');
  const get   = sel => ($(sel, form_) || $(sel))?.value?.trim() || '';
  const name_ = get('[placeholder="أدخل اسمك بالكامل"]') || get('#contact-name');
  const email_ = get('[type="email"]') || get('#contact-email');
  const phone_ = get('[placeholder*="01"]') || get('#contact-phone');
  const msg_   = get('textarea') || get('#contact-msg');

  if (!name_ || !email_ || !msg_) {
    toast('يرجى ملء الاسم والبريد والرسالة', true);
    return;
  }
  try {
    await api('/contact', { method: 'POST', body: { name: name_, email: email_, phone: phone_ || undefined, message: msg_, website: '' } });
    toast('تم إرسال رسالتك بنجاح ✓');
  } catch (e) {
    toast(e.message, true);
  }
}

/* ════════════════════════════════════════
   REPORTS – Scoped Reports (PDF / Word)
   ════════════════════════════════════════ */
const rpStyle = document.createElement('style');
rpStyle.textContent = '.rp-box .op{display:flex;gap:8px;align-items:center;margin-top:6px}.rp-box select{margin-top:4px}.rp-box select:disabled{opacity:.5}';
document.head.appendChild(rpStyle);

const RPC = [
  ['n','#'],['title','الحدث'],['date','التاريخ'],['time','الوقت'],
  ['org','الجهة'],['mode','النوع'],['cap','السعة'],
  ['requests','الطلبات'],['newReq','جديد'],['okReq','مقبول'],['noReq','مرفوض'],
  ['participants','المشاركون (غير المرفوضين)'],['accepted','المشاركون المقبولون'],
  ['left','المتبقي'],['open','التسجيل']
];

const RPT = [
  ['events','عدد الأحداث'],['requests','إجمالي الطلبات'],['newReq','طلبات جديدة'],
  ['okReq','طلبات مقبولة'],['noReq','طلبات مرفوضة'],['participants','إجمالي المشاركين'],
  ['accepted','المشاركون المقبولون'],['capacity','إجمالي السعة']
];

let RP_CACHE = { cols: [], offs: [] };

function rpMatch(a, s, u) {
  if (s.type === 'all') {
    return u.global || a.canManage !== false;
  }
  if (s.type === 'c') {
    const org = a.organizer || {};
    const match = (org.kind === 'college' && org.id === s.id) ||
                  (org.kind === 'program' && (org.collegeId === s.id || (org.name && s.name && org.name.includes(s.name)))) ||
                  (org.kind === 'program' && org.id === s.id);
    return match && (u.global || a.canManage !== false);
  }
  if (s.type === 'o') {
    const org = a.organizer || {};
    return org.kind === 'office' && org.id === s.id && (u.global || a.canManage !== false);
  }
  return false;
}

function rpLabel(s, u) {
  if (s.type === 'c') return s.name || 'الكلية';
  if (s.type === 'o') return s.name || 'المكتب';
  return 'الجامعة';
}

function rpData(u, s, actsList) {
  const acts = actsList.filter(a => rpMatch(a, s, u)).sort(srt);
  const events = acts.map((a, i) => {
    const rs = a.registrations || {};
    const totalReq = rs.total ?? 0;
    const newReq = rs.NEW ?? 0;
    const okReq = rs.ACCEPTED ?? 0;
    const noReq = rs.REJECTED ?? 0;
    const participants = Math.max(0, totalReq - noReq);
    const accepted = a.seatsTaken ?? okReq;
    const left = a.seatsLeft ?? Math.max(0, a.cap - accepted);
    return {
      n: i + 1,
      title: a.title,
      date: fl(a.date) + ' ' + pd(a.date).getFullYear(),
      time: t12(a.start) + ' - ' + t12(a.end),
      place: a.place,
      org: a.org || (a.organizer?.name || ''),
      sup: a.sup || '',
      mode: MD[a.mode] || a.mode,
      cap: a.cap,
      requests: totalReq,
      newReq,
      okReq,
      noReq,
      participants,
      accepted,
      left,
      open: a.open ? 'مفتوح' : 'مغلق',
    };
  });
  const sum = k => events.reduce((t, e) => t + e[k], 0);
  return {
    title: 'تقرير متابعة الفعاليات والتسجيل',
    scope: rpLabel(s, u),
    scopeType: s.type,
    scopeId: s.id || '',
    generatedBy: u.fullName || u.name,
    generatedAt: new Date().toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }),
    totals: {
      events: events.length,
      requests: sum('requests'),
      newReq: sum('newReq'),
      okReq: sum('okReq'),
      noReq: sum('noReq'),
      participants: sum('participants'),
      accepted: sum('accepted'),
      capacity: sum('cap'),
    },
    events,
  };
}

async function rpGetLogo() {
  try {
    const src = new URL('assets/img/logo.png', location.href).href;
    const res = await fetch(src);
    const blob = await res.blob();
    const buffer = await blob.arrayBuffer();
    const dataUrl = await new Promise(ok => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.onerror = () => ok('');
      fr.readAsDataURL(blob);
    });
    return { buffer, dataUrl };
  } catch {
    return { buffer: null, dataUrl: '' };
  }
}

function rpSave(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function rpPdf(d, logoUrl) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.appendChild(f);
  const w = f.contentWindow.document;
  w.open();
  w.write(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${E(d.title)} - ${E(d.scope)}</title>
  <style>
    body{font-family:Tahoma,Arial,sans-serif;padding:4px}
    .hd{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #006a72;padding-bottom:8px;margin-bottom:12px}
    .hd img{height:46px;max-width:140px;object-fit:contain}
    .hd-t{text-align:center;flex:1}
    .hd-t h1{margin:0 0 3px;font-size:18px;color:#111}
    .hd-t h2{margin:0 0 3px;font-size:13px;color:#006a72}
    .hd-t p{margin:0;font-size:10px;color:#555}
    .s{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
    .s div{border:1px solid #999;border-radius:6px;padding:5px 8px;font-size:10px;background:#fafafa}
    .s b{display:block;font-size:14px;color:#006a72}
    table{border-collapse:collapse;width:100%;font-size:9px}
    th,td{border:1px solid #999;padding:4px;text-align:right}
    th{background:#e3f0f1;color:#111}
    @page{size:A4 landscape;margin:8mm}
  </style></head>
  <body>
    <div class="hd">
      ${logoUrl ? `<img src="${logoUrl}" alt="شعار">` : '<div></div>'}
      <div class="hd-t">
        <h1>${E(d.title)}</h1>
        <h2>نطاق التقرير: ${E(d.scope)}</h2>
        <p>أعدّه: ${E(d.generatedBy)} • تاريخ الاستخراج: ${E(d.generatedAt)}</p>
      </div>
      ${logoUrl ? `<img src="${logoUrl}" alt="شعار">` : '<div></div>'}
    </div>
    <div class="s">${RPT.map(([k, l]) => `<div>${l}<b>${d.totals[k]}</b></div>`).join('')}</div>
    <table>
      <tr>${RPC.map(c => `<th>${c[1]}</th>`).join('')}</tr>
      ${d.events.map(e => '<tr>' + RPC.map(c => `<td>${E(e[c[0]])}</td>`).join('') + '</tr>').join('')}
    </table>
  </body></html>`);
  w.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 300);
}

const rpLoadDocx = () => window.docx ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/docx@7.8.2/build/index.js';
  s.onload = ok; s.onerror = no;
  document.head.appendChild(s);
});

async function rpDocx(d, logoBuffer) {
  try { await rpLoadDocx(); } catch { return toast('تعذر تحميل مكتبة Word، استخدم PDF', true); }
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, ShadingType, PageOrientation, ImageRun, BorderStyle } = window.docx;
  const BS = BorderStyle || { NONE: 'none', SINGLE: 'single' };
  const noBorder = { style: BS.NONE, size: 0, color: 'auto' };
  const cellBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

  const P = (t, o = {}, al) => new Paragraph({ bidirectional: true, alignment: al, spacing: { after: 60 }, children: [new TextRun({ text: String(t), rightToLeft: true, font: 'Arial', ...o })] });
  const cell = (t, h) => new TableCell({ shading: h ? { type: ShadingType.CLEAR, fill: 'E3F0F1', color: 'auto' } : undefined, children: [P(t, { size: 16, bold: !!h })] });
  const tb = (head, rows) => new Table({ visuallyRightToLeft: true, width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ tableHeader: true, children: head.map(h => cell(h, 1)) }), ...rows.map(r => new TableRow({ children: r.map(c => cell(c)) }))] });

  const logoImg = (align) => logoBuffer ? [new Paragraph({ alignment: align, children: [new ImageRun({ data: logoBuffer, transformation: { width: 90, height: 40 } })] })] : [];

  const headerTable = new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder, bottom: { style: BS.SINGLE, size: 12, color: '006A72' } },
    rows: [
      new TableRow({
        children: [
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoImg(AlignmentType.RIGHT) }),
          new TableCell({
            width: { size: 60, type: WidthType.PERCENTAGE }, borders: cellBorders,
            children: [
              P(d.title, { size: 30, bold: true }, AlignmentType.CENTER),
              P('نطاق التقرير: ' + d.scope, { size: 22, bold: true, color: '006A72' }, AlignmentType.CENTER),
              P('أعدّه: ' + d.generatedBy + ' • تاريخ الاستخراج: ' + d.generatedAt, { size: 16 }, AlignmentType.CENTER)
            ]
          }),
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoImg(AlignmentType.LEFT) })
        ]
      })
    ]
  });

  const doc = new Document({
    sections: [{
      properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
      children: [
        headerTable,
        P(' '),
        P('ملخص الإحصائيات', { size: 24, bold: true }),
        tb(RPT.map(x => x[1]), [RPT.map(x => d.totals[x[0]])]),
        P(' '),
        P('تفاصيل الفعاليات', { size: 24, bold: true }),
        tb(RPC.map(c => c[1]), d.events.map(e => RPC.map(c => e[c[0]])))
      ]
    }]
  });
  rpSave(await Packer.toBlob(doc), 'events-report.docx');
}

async function rpModal() {
  const u = ME;
  if (!u) return;
  const isGlobal = !!u.global;

  let cols = [];
  let offs = [];

  if (isGlobal) {
    try {
      const [cList, oList] = await Promise.all([
        api('/admin/colleges'),
        api('/admin/offices'),
      ]);
      cols = (cList || []).map(c => ({ id: c.id, name: 'كلية ' + c.name }));
      offs = (oList || []).map(o => ({ id: o.id, name: o.name }));
    } catch {
      cols = (META.colleges || []).map(c => ({ id: c.id, name: 'كلية ' + c.name }));
      offs = [];
    }
  } else {
    const scopes = u.scopes || [];
    cols = scopes.filter(s => s.kind === 'college' || s.kind === 'program').map(s => ({ id: s.id, name: s.name, kind: s.kind }));
    offs = scopes.filter(s => s.kind === 'office').map(s => ({ id: s.id, name: s.name }));
  }

  RP_CACHE = { cols, offs };

  const hasCol = cols.length > 0;
  const hasOff = offs.length > 0;
  const defSc = isGlobal ? 'all' : (hasCol ? 'c' : (hasOff ? 'o' : ''));

  const opt = l => l.map(x => `<option value="${E(x.id)}">${E(x.name)}</option>`).join('');

  modal(`<div class="rp-box fm">
    <h3>استخراج تقرير</h3>
    <b class="sm">نطاق التقرير</b>
    <label class="op">
      <input type="radio" name="rp-sc" value="all" ${defSc === 'all' ? 'checked' : ''} ${isGlobal ? '' : 'disabled'}>
      الجامعة ${!isGlobal ? '<span class="mu sm">(غير مصرح)</span>' : ''}
    </label>
    <label class="op">
      <input type="radio" name="rp-sc" value="c" ${defSc === 'c' ? 'checked' : ''} ${hasCol ? '' : 'disabled'}>
      الكلية
    </label>
    <select id="rp-col" class="in" ${defSc === 'c' ? '' : 'disabled'}>${opt(cols)}</select>
    <label class="op">
      <input type="radio" name="rp-sc" value="o" ${defSc === 'o' ? 'checked' : ''} ${hasOff ? '' : 'disabled'}>
      المكتب
    </label>
    <select id="rp-off" class="in" ${defSc === 'o' ? '' : 'disabled'}>${opt(offs)}</select>

    <b class="sm" style="margin-top:10px;display:block">صيغة التصدير</b>
    <div class="fx">
      <button type="button" class="bt" data-rp="pdf">تصدير PDF</button>
      <button type="button" class="bt b2" data-rp="docx">تصدير Word (.docx)</button>
    </div>
    <div id="rp-er" class="er" style="margin-top:8px"></div>
  </div>`);
}

function rpScope() {
  const t = ($('[name=rp-sc]:checked') || {}).value || 'all';
  const cEl = $('#rp-col');
  const oEl = $('#rp-off');
  let name = '';
  if (t === 'c' && cEl && cEl.options[cEl.selectedIndex]) {
    name = cEl.options[cEl.selectedIndex].text;
  } else if (t === 'o' && oEl && oEl.options[oEl.selectedIndex]) {
    name = oEl.options[oEl.selectedIndex].text;
  }
  return {
    type: t,
    id: t === 'c' ? cEl?.value : t === 'o' ? oEl?.value : '',
    name,
  };
}

async function rpRun(fmt, d) {
  const logo = await rpGetLogo();
  if (fmt === 'pdf') {
    rpPdf(d, logo.dataUrl);
  } else {
    await rpDocx(d, logo.buffer);
  }
}

/* ════════════════════════════════════════
   REPORTS – Requests Report (PDF / Word)
   ════════════════════════════════════════ */
const RQC = [
  ['n','#'],['title','الحدث'],['org','الجهة المسؤولة'],
  ['cap','إجمالي المقاعد'],['req','الطلبات'],['nw','معلقة'],
  ['ok','مقبولة'],['no','مرفوضة'],['taken','المقاعد المحجوزة'],
  ['left','المقاعد المتبقية'],['pct','نسبة الإشغال']
];
const RQT = [
  ['events','إجمالي الأحداث'],['cap','إجمالي السعة'],['req','إجمالي الطلبات'],
  ['nw','الطلبات المعلقة'],['okP','المشاركون المقبولون'],['pct','نسبة الإشغال الكلية']
];

function rqData(u, evs) {
  const events = evs.filter(a => u.global || a.canManage !== false).sort(srt).map((a, i) => {
    const rs = a.registrations || {};
    const req = rs.total ?? 0;
    const nw = rs.NEW ?? 0;
    const ok = rs.ACCEPTED ?? 0;
    const no = rs.REJECTED ?? 0;
    const taken = a.seatsTaken ?? 0;
    const left = a.seatsLeft ?? Math.max(0, a.cap - taken);
    return {
      n: i + 1,
      title: a.title,
      org: (a.org || '') + (a.sup ? ' — ' + a.sup : ''),
      cap: a.cap,
      req,
      nw,
      ok,
      no,
      taken,
      left,
      pct: (a.cap ? Math.round(taken / a.cap * 100) : 0) + '%',
      okP: ok,
      tk: taken,
    };
  });
  const sum = k => events.reduce((s, e) => s + e[k], 0);
  const cap = sum('cap');
  return {
    title: 'تقرير طلبات التسجيل',
    admin: u.fullName || u.name,
    date: fl(iso(td())) + ' ' + td().getFullYear(),
    totals: {
      events: events.length,
      cap,
      req: sum('req'),
      nw: sum('nw'),
      okP: sum('okP'),
      pct: (cap ? Math.round(sum('tk') / cap * 100) : 0) + '%',
    },
    events,
  };
}

function rqPdf(d, logoUrl) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.appendChild(f);
  const w = f.contentWindow.document;
  const lg = logoUrl ? `<img src="${logoUrl}" style="height:48px;max-width:140px;object-fit:contain">` : '<div></div>';
  w.open();
  w.write(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${E(d.title)}</title>
  <style>
    body{font-family:Tahoma,Arial,sans-serif;padding:4px}
    .h{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #006a72;padding-bottom:8px;margin-bottom:12px}
    .h div{text-align:center;flex:1}
    h1{margin:0 0 4px;font-size:20px;color:#111}
    .h p{margin:2px 0;font-size:11px;color:#555}
    .s{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
    .s div{border:1px solid #999;border-radius:6px;padding:6px 10px;font-size:11px;background:#fafafa}
    .s b{display:block;font-size:16px;color:#006a72}
    table{border-collapse:collapse;width:100%;font-size:9px}
    th,td{border:1px solid #999;padding:4px;text-align:right}
    th{background:#e3f0f1;color:#111}
    @page{size:A4 landscape;margin:10mm}
  </style></head>
  <body>
    <div class="h">
      ${lg}
      <div>
        <h1>${E(d.title)}</h1>
        <p>أعدّه: ${E(d.admin)}</p>
        <p>التاريخ: ${E(d.date)}</p>
      </div>
      ${lg}
    </div>
    <div class="s">${RQT.map(([k,l]) => `<div>${l}<b>${E(d.totals[k])}</b></div>`).join('')}</div>
    <table>
      <tr>${RQC.map(c => `<th>${c[1]}</th>`).join('')}</tr>
      ${d.events.map(e => '<tr>' + RQC.map(c => `<td>${E(e[c[0]])}</td>`).join('') + '</tr>').join('')}
    </table>
  </body></html>`);
  w.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 300);
}

async function rqDocx(d) {
  try { await rpLoadDocx(); } catch { return toast('تعذر تحميل مكتبة Word، استخدم PDF', true); }
  const logo = await rpGetLogo();
  const lg = logo.buffer;
  const { Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType, ShadingType, PageOrientation, BorderStyle } = window.docx;
  const BS = BorderStyle || { NONE: 'none', SINGLE: 'single' };
  const nb = { style: BS.NONE, size: 0, color: 'auto' };
  const cellBorders = { top: nb, bottom: nb, left: nb, right: nb };

  const P = (t, o = {}, al) => new Paragraph({ bidirectional: true, alignment: al, spacing: { after: 60 }, children: [new TextRun({ text: String(t), rightToLeft: true, font: 'Arial', ...o })] });
  const cell = (t, h) => new TableCell({ shading: h ? { type: ShadingType.CLEAR, fill: 'E3F0F1', color: 'auto' } : undefined, children: [P(t, { size: 16, bold: !!h })] });
  const tb = (head, rows) => new Table({ visuallyRightToLeft: true, width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ tableHeader: true, children: head.map(h => cell(h, 1)) }), ...rows.map(r => new TableRow({ children: r.map(c => cell(c)) }))] });
  const logoP = (align) => lg ? [new Paragraph({ alignment: align, children: [new ImageRun({ data: lg, transformation: { width: 90, height: 40 } })] })] : [];

  const head = new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: nb, bottom: { style: BS.SINGLE, size: 12, color: '006A72' }, left: nb, right: nb, insideHorizontal: nb, insideVertical: nb },
    rows: [
      new TableRow({
        children: [
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoP(AlignmentType.RIGHT) }),
          new TableCell({ width: { size: 60, type: WidthType.PERCENTAGE }, borders: cellBorders, children: [P(d.title, { size: 32, bold: true }, AlignmentType.CENTER), P('أعدّه: ' + d.admin, { size: 18 }, AlignmentType.CENTER), P('التاريخ: ' + d.date, { size: 18 }, AlignmentType.CENTER)] }),
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoP(AlignmentType.LEFT) })
        ]
      })
    ]
  });

  const doc = new Document({
    sections: [{
      properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
      children: [
        head, P(' '),
        P('ملخص الإحصائيات', { size: 24, bold: true }),
        tb(RQT.map(x => x[1]), [RQT.map(x => d.totals[x[0]])]),
        P(' '),
        P('تفاصيل الأحداث والطلبات', { size: 24, bold: true }),
        tb(RQC.map(c => c[1]), d.events.map(e => RQC.map(c => e[c[0]])))
      ]
    }]
  });
  rpSave(await Packer.toBlob(doc), 'requests-report.docx');
}

/* ════════════════════════════════════════
   ROUTER
   ════════════════════════════════════════ */
const TT = { home: 'الرئيسية', calendar: 'تقويم الفعاليات', register: 'تسجيل نشاط', join: 'الانضمام للأندية والأسر', admin: 'لوحة الإدارة' };

/* ── Skeleton placeholder ──
   بيظهر فوراً قبل ما البيانات تيجي من السيرفر */
const SKL = n => Array(n).fill(
  '<div class="cd rw" style="opacity:.35;pointer-events:none">' +
  '<div style="height:1em;background:currentColor;border-radius:4px;width:60%;margin-bottom:8px"></div>' +
  '<div style="height:.75em;background:currentColor;border-radius:4px;width:40%"></div></div>'
).join('');

function showSkeletons(v) {
  if (v === 'home') {
    const he = $('#home-events'); if (he) he.innerHTML = SKL(3);
    const hn = $('#home-news');   if (hn) hn.innerHTML = SKL(3);
    const hc = $('#home-clubs');  if (hc) hc.innerHTML = SKL(3);
  } else if (v === 'calendar') {
    const cb = $('#cal-b'); if (cb) cb.innerHTML = SKL(6);
  } else if (v === 'register') {
    const rr = $('#reg-root'); if (rr) rr.innerHTML = SKL(2);
  } else if (v === 'join') {
    const jr = $('#join-root'); if (jr) jr.innerHTML = SKL(2);
  } else if (v === 'admin') {
    const ab = $('#adm-b'); if (ab) ab.innerHTML = SKL(4);
  }
}

async function route() {
  const v  = document.body.dataset.page || 'home';
  const id = new URLSearchParams(location.search).get('id');

  $$('[data-nav]').forEach(a => a.classList.toggle('nav-active', a.dataset.nav === v));
  document.title = 'مُلتقى | ' + (TT[v] || '');

  // عرض skeleton فوراً (الصفحة مش بتفضل فاضية)
  showSkeletons(v);

  // جلب البيانات بشكل parallel
  if (['home', 'calendar', 'register'].includes(v)) {
    try {
      const [evRes, nwRes, grRes, metaRes] = await Promise.all([
        api('/events'),
        api('/news?limit=10'),
        api('/groups'),
        api('/meta'),
      ]);
      ACTS = (Array.isArray(evRes) ? evRes : []).map(toUiEvent);
      NEWS = (Array.isArray(nwRes) ? nwRes : []).map(toUiNews);
      GR   = (Array.isArray(grRes) ? grRes : []).map(toUiGroup);
      META = metaRes || META;
    } catch (e) {
      console.error('خطأ في جلب البيانات:', e.message);
    }
  } else if (v === 'join') {
    try {
      const [grRes, metaRes] = await Promise.all([
        api('/groups'),
        api('/meta'),
      ]);
      GR   = (Array.isArray(grRes) ? grRes : []).map(toUiGroup);
      META = metaRes || META;
    } catch (e) {
      console.error('خطأ في جلب البيانات:', e.message);
    }
  }

  close();
  if (v === 'home')          home();
  else if (v === 'calendar') calInit();
  else if (v === 'register') reg(id || undefined);
  else if (v === 'join')     joinClub(id || undefined);
  else                       adm();

  const hs = location.hash.slice(1);
  const ht = hs && document.getElementById(hs);
  ht ? ht.scrollIntoView() : window.scrollTo(0, 0);
}

/* ════════════════════════════════════════
   GLOBAL EVENT LISTENERS
   ════════════════════════════════════════ */
document.addEventListener('click', async e => {
  const rpEl = e.target.closest('[data-rp]');
  if (rpEl) {
    const k = rpEl.dataset.rp;
    if (k === 'open') { await rpModal(); return; }
    const u = ME;
    if (!u) return;
    const s = rpScope();

    if (!u.global) {
      if (s.type === 'all') {
        const er = $('#rp-er'); if (er) er.textContent = 'غير مصرح لك باستخراج تقرير على مستوى الجامعة.';
        return;
      }
      if (s.type === 'c' && !RP_CACHE.cols.some(c => c.id === s.id)) {
        const er = $('#rp-er'); if (er) er.textContent = 'هذه الكلية خارج نطاق صلاحياتك.';
        return;
      }
      if (s.type === 'o' && !RP_CACHE.offs.some(o => o.id === s.id)) {
        const er = $('#rp-er'); if (er) er.textContent = 'هذا المكتب خارج نطاق صلاحياتك.';
        return;
      }
    }

    let actsList = [];
    try {
      actsList = (await api('/admin/events')).map(toUiEvent);
    } catch (err) {
      const er = $('#rp-er'); if (er) er.textContent = err.message;
      return;
    }

    const d = rpData(u, s, actsList);
    if (!d.events.length) {
      const er = $('#rp-er'); if (er) er.textContent = 'لا توجد أحداث ضمن هذا النطاق.';
      return;
    }

    close();
    await rpRun(k, d);
    return;
  }

  const rqEl = e.target.closest('[data-rq]');
  if (rqEl) {
    const k = rqEl.dataset.rq;
    if (k === 'open') {
      modal(`<div class="fm">
        <h3>استخراج تقرير الطلبات</h3>
        <p class="mu sm">اختر صيغة التصدير:</p>
        <div class="fx">
          <button type="button" class="bt" data-rq="pdf">تصدير PDF</button>
          <button type="button" class="bt b2" data-rq="docx">تصدير Word (.docx)</button>
        </div>
      </div>`);
      return;
    }
    const u = ME;
    if (!u) return;

    let actsList = [];
    try {
      actsList = (await api('/admin/events')).map(toUiEvent);
    } catch (err) {
      toast(err.message, true);
      return;
    }

    const d = rqData(u, actsList);
    if (!d.events.length) {
      close();
      toast('لا توجد أحداث لإنشاء التقرير', true);
      return;
    }

    close();
    if (k === 'pdf') {
      const logo = await rpGetLogo();
      rqPdf(d, logo.dataUrl);
    } else {
      await rqDocx(d);
    }
    return;
  }

  const el = e.target.closest('[data-day],[data-cv],[data-cn],[data-a],[data-x],[data-go],[data-scroll]');
  if (!el) return;
  const d = el.dataset;

  if (d.x !== undefined)    { close(); return; }
  if (d.day)                { dayModal(d.day); return; }
  if (d.cv)                 { C.v = d.cv; drawCal(); return; }
  if (d.cn !== undefined)   {
    const n = +d.cn;
    C.cur = n === 0 ? td()
      : C.v === 'week' ? ad(C.cur, 7 * n)
      : new Date(C.cur.getFullYear(), C.cur.getMonth() + n, 1);
    drawCal(); return;
  }
  if (d.a !== undefined) {
    e.preventDefault();
    if (d.a === 'msg' || el.closest('#contact') || el.closest('section#contact')) {
      sendContact(el); return;
    }
    act(d.a); return;
  }
  if (d.scroll !== undefined) {
    e.preventDefault();
    const t = document.getElementById(d.scroll);
    if (t) t.scrollIntoView({ behavior: 'smooth' });
    else   location.href = 'index.html#' + d.scroll;
    return;
  }
  if (d.go === 'msg') { e.preventDefault(); sendContact(el); return; }
  if (d.go)           { e.preventDefault(); location.href = (d.go === 'home' ? 'index' : d.go) + '.html'; }
});

document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'cal-q')  { C.q = e.target.value.trim(); drawCal(); }
  if (id === 'ev-q')   { S.q = e.target.value; }
});

document.addEventListener('change', e => {
  const t = e.target, id = t.id;
  if (id === 'cal-cat') { C.cat = t.value; drawCal(); }
  else if (id === 'cal-md')  { C.md  = t.value; drawCal(); }
  else if (id === 'r-a')     { regInfo(); }
  else if (t.name === 'rm')  { teamVis(); }
  else if (id === 'f-m')     { $('#f-tm') && ($('#f-tm').hidden = t.value === 'INDIVIDUAL'); }
  else if (id === 'ev-st')   { S.st = t.value; reloadEvTbl(); }
  else if (t.name === 'rp-sc') {
    const v = t.value;
    const colEl = $('#rp-col');
    const offEl = $('#rp-off');
    if (colEl) colEl.disabled = (v !== 'c');
    if (offEl) offEl.disabled = (v !== 'o');
  }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'rf') { e.preventDefault(); submit(); }
  if (e.target.id === 'jf') { e.preventDefault(); submitClubMembership(); }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') close();
  if (e.key === 'Enter' && (e.target.id === 'a-pw' || e.target.id === 'a-u')) {
    e.preventDefault(); act('login');
  }
});

if (typeof window !== 'undefined') {
  window.adm = adm;
  window.route = route;
  window.closeModal = close;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', route);
} else {
  route();
}

})();
