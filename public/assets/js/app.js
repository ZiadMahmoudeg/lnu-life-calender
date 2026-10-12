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

  return `<div class="cd rw" style="border-inline-start:4px solid ${color}">
    <b>${E(a.title)}</b> ${badge(a)} ${catBadges}
    <div class="mu sm">${t12(a.start)} - ${t12(a.end)} • ${E(a.place)}${full ? ' • ' + fl(a.date) : ''}</div>
    ${full ? `<p class="mu sm">${E(a.desc)}</p>
    <p class="mu sm">تنظيم: ${E(at(a).org)} — ${E(at(a).sup)}</p>` : ''}
    <div class="fx">
      ${can(a)
        ? `<a class="bt sb" href="register.html?id=${a.id}">سجّل</a>
           <span class="mu sm">متبقي ${a.seatsLeft} مقعد</span>`
        : `<span class="mu sm">${why(a)}</span>`}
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
  if(i) i.innerHTML = `<div class="cd rw"><b>${E(a.title)}</b> ${badge(a)}
    <div class="mu sm">${fl(a.date)} • ${t12(a.start)} - ${t12(a.end)} • ${E(a.place)}</div>
    <div class="mu sm">المنظم: ${E(at(a).org)} • المسؤول: ${E(at(a).sup)} • متبقي ${a.seatsLeft} مقعد</div>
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
    <article class="cd rw">
      <div><b>${E(g.name)}</b> <span class="bd">${g.type === 'club' ? 'نادي' : 'أسرة'}</span></div>
      <p class="mu sm">${E(g.desc)}</p>
      <div class="mu sm">تتبع: ${E(at(g).org)}${g.head ? ' • الرئيس: ' + E(g.head) : ''} • المسؤول: ${E(at(g).sup)}</div>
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
};
const PG = [
  ['dash','المؤشرات'], ['events','الأحداث'], ['news','الأخبار'],
  ['clubs','الأندية'], ['families','الأسر'], ['reqs','الطلبات'],
  ['offices','المكاتب'], ['colleges','الكليات والبرامج'], ['users','المستخدمون والصلاحيات'],
];
const ICO = {
  dash:'dashboard', events:'event', news:'newspaper',
  clubs:'groups', families:'diversity_3', reqs:'how_to_reg',
  offices:'apartment', colleges:'school', users:'manage_accounts',
};
const GRP = [
  ['', ['dash']],
  ['المحتوى', ['events','news','clubs','families']],
  ['المتابعة', ['reqs']],
  ['الإدارة', ['offices','colleges','users']],
];
const ROLES = { LEADER: 'ليدر', LEADER2: 'ليدر ثانوي', ADMIN: 'أدمن' };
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
    const st = await api('/admin/stats');
    $('#adm-b').innerHTML = `
      <div class="st">
        <div class="cd"><b>${st.events?.total ?? 0}</b><span class="mu sm">حدث</span></div>
        <div class="cd"><b>${st.news ?? 0}</b><span class="mu sm">خبر</span></div>
        <div class="cd"><b>${st.registrations?.NEW ?? 0}</b><span class="mu sm">طلب جديد</span></div>
        <div class="cd"><b>${st.seatsTaken ?? 0}</b><span class="mu sm">مقعد محجوز</span></div>
      </div>
      <h3 style="margin:18px 0 8px;font-weight:700">أحداثك والمسجلون فيها (اضغط على حدث)</h3>
      <div id="dash-ev-cards"><p class="mu">جاري التحميل...</p></div>`;
    const evs = await api('/admin/events?limit=20');
    const cards = evs.map(toUiEvent);
    $('#dash-ev-cards').innerHTML = renderEvCards(cards);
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
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="ea:">+ إضافة حدث</button></div>` +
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
            ${ac(g.canManage ? [['ga:' + g.id, 'تعديل'], ['gd:' + g.id, 'حذف']] : [])}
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
      '<p class="mu" style="margin-bottom:10px">اختر حدثاً لعرض المسجلين فيه وتصدير بياناتهم.</p>' +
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
      `<div class="fx" style="margin:12px 0"><button class="bt" data-a="ua:">+ إضافة مستخدم</button></div>` +
      tbl(
        ['المستخدم','اسم الدخول','الدور','النطاق',''],
        rows.map(u => {
          const isMeLeader2 = ME?.role === 'LEADER2';
          const isTargetLeader = u.role === 'LEADER';
          const isTargetLeader2 = u.role === 'LEADER2';
          const actions = [];
          if (!isMeLeader2 || !isTargetLeader) {
            actions.push(['ua:' + u.id, 'تعديل']);
          }
          if (!isMeLeader2 || (!isTargetLeader && !isTargetLeader2)) {
            actions.push(['ud:' + u.id, 'حذف']);
          }
          return `<tr>
            <td>${E(u.title)} ${E(u.name)}</td>
            <td dir="ltr">${E(u.username)}</td>
            <td><span class="bd">${ROLES[u.role] || u.role}</span></td>
            <td>${u.global ? 'وصول كامل' : (u.scopes || []).map(s => `<span class="bd">${E(s.name)}</span>`).join(' ') || '—'}</td>
            ${ac(actions)}
          </tr>`;
        }),
      );
  } catch (e) {
    $('#adm-b').innerHTML = `<p class="er">${E(e.message)}</p>`;
  }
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
          <div class="mu sm">${a ? E(at(a).org) + ' — ' + E(at(a).sup) : ''}</div>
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
  let u = { title: 'د.', name: '', username: '', role: 'ADMIN', scopes: [], pages: [] };
  let owners = [];
  try { owners = await api('/admin/owners'); } catch {}
  if (id) {
    try {
      const rows = await api('/admin/users');
      const found = rows.find(x => x.id === id);
      if (found) u = found;
    } catch {}
  }

  const allPages = PG.filter(p => p[0] !== 'users');
  const cb = (bid, items, selected) =>
    `<div id="${bid}" class="cb">${items.map(([v, t]) =>
      `<label class="op"><input type="checkbox" value="${v}"${selected.includes(v) ? ' checked' : ''}> ${E(t)}</label>`
    ).join('')}</div>`;

  // نحوّل scopes لـ "kind:id" عشان الـ checkbox
  const selScopes = (u.scopes || []).map(s => s.kind + ':' + s.id);
  // نحوّل pages لـ lowercase
  const selPages  = (u.pages  || []).map(p => PAGE_MAP[p] || p.toLowerCase());

  form(id ? 'تعديل مستخدم' : 'إضافة مستخدم',
    '<div class="g2">' +
    fs('tt', 'اللقب', TITLES.map(t => [t, t]), u.title) +
    fi('n',  'الاسم', u.name) +
    fi('u',  'اسم المستخدم', u.username) +
    fi('w',  id ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء)' : 'كلمة المرور', '', 'password') +
    '</div>' +
    fs('r', 'الدور', [['LEADER','ليدر'],['LEADER2','ليدر ثانوي'],['ADMIN','أدمن']], u.role) +
    '<b class="sm">نطاق الأدمن (مكتب / كلية / برنامج)</b>' +
    cb('f-sc', owners.map(o => [o.kind + ':' + o.id, o.name]), selScopes) +
    '<b class="sm">الصفحات المسموح له بدخولها</b>' +
    cb('f-pg', allPages, selPages),
    'u:' + (id || ''));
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
        <button class="bt" data-a="login">دخول</button>
        <span id="a-e" class="er"></span>
      </div>`;
    return;
  }

  // نحوّل pages من السيرفر (DASH, EVENTS…) للـ keys القديمة (dash, events…)
  const myPages = (ME.pages || []).map(p => PAGE_MAP[p] || p.toLowerCase());
  const pages   = PG.filter(p => myPages.includes(p[0]));
  if (!pages.some(p => p[0] === S.tab)) S.tab = pages[0]?.[0] || '';

  const nm    = Object.fromEntries(PG);
  const item  = k => `<button class="si${S.tab === k && !S.ev ? ' on' : ''}" data-a="t:${k}">
    <span class="material-symbols-outlined">${ICO[k]}</span>
    <span class="lb">${nm[k]}</span>
  </button>`;

  r.innerHTML = `
    <div class="adm${S.mini ? ' mini' : ''}${S.open ? ' open' : ''}">
      <aside class="sbar">
        <div class="uc"><b>${E(ME.fullName || ME.name)}</b><span class="bd">${ROLES[ME.role] || ME.role}</span></div>
        ${GRP.map(([g, ks]) => {
          const l = ks.filter(k => pages.some(p => p[0] === k));
          return l.length ? `<div class="sg">${g ? `<small class="mu lb">${g}</small>` : ''}${l.map(item).join('')}</div>` : '';
        }).join('')}
        <div class="sg" style="margin-top:auto">
          <button class="si" data-a="cpw"><span class="material-symbols-outlined">key</span><span class="lb">تغيير كلمة المرور</span></button>
          <button class="si" data-a="sbc"><span class="material-symbols-outlined">menu_open</span><span class="lb">تصغير القائمة</span></button>
          <button class="si" data-a="out"><span class="material-symbols-outlined">logout</span><span class="lb">خروج</span></button>
        </div>
      </aside>
      <div class="am">
        <div class="fx at">
          <button class="bt b2 sb2" data-a="sbo">☰ القائمة</button>
          <h1>${S.ev ? 'مسجلو الحدث' : (nm[S.tab] || '')}</h1>
        </div>
        <div id="adm-b"></div>
      </div>
    </div>`;

  if (S.ev) evView();
  else if (S.tab && PGS[S.tab]) await PGS[S.tab]();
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
    const btn = $('[data-a="login"]');
    const uInput = $('#a-u');
    const pInput = $('#a-pw');
    const uVal = uInput ? uInput.value.trim() : '';
    const pVal = pInput ? pInput.value.trim() : '';

    if (!uVal || !pVal) {
      if ($('#a-e')) $('#a-e').textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور';
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'جاري التحقق...'; }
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
      if (btn) { btn.disabled = false; btn.textContent = 'دخول'; }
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
  if (k === 't')   { S.ev = ''; S.open = false; S.tab = i; adm(); return; }
  if (k === 'ev')  { S.ev = i; S.q = ''; S.st = ''; S.open = false; adm(); return; }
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
  if (k === 'ga') {
    // ga:CLUB:id أو ga:FAMILY:id أو ga:club: (بدون id)
    const type = i.toUpperCase(); const gid = j;
    await grpForm(type, gid); return;
  }
  if (k === 'oa') { await offForm(i); return; }
  if (k === 'ca') { await colForm(i); return; }
  if (k === 'ua') { await userForm(i); return; }
  if (k === 'cpw') { changePasswordModal(); return; }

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
   ROUTER
   ════════════════════════════════════════ */
const TT = { home: 'الرئيسية', calendar: 'تقويم الفعاليات', register: 'تسجيل نشاط', admin: 'لوحة الإدارة' };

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
  } else if (v === 'admin') {
    const ab = $('#adm-b'); if (ab) ab.innerHTML = SKL(4);
  }
}

async function route() {
  const v  = document.body.dataset.page || 'home';
  const id = new URLSearchParams(location.search).get('id');

  $$('[data-nav]').forEach(a => a.classList.toggle('nav-active', a.dataset.nav === v));
  document.title = (TT[v] || '') + ' | جامعة الأقصر الأهلية';

  // عرض skeleton فوراً (الصفحة مش بتفضل فاضية)
  showSkeletons(v);

  // جلب البيانات بشكل parallel
  if (['home', 'calendar', 'register'].includes(v)) {
    try {
      const [evRes, nwRes, grRes, metaRes] = await Promise.all([
        api('/events?upcoming=1'),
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
  }

  close();
  if (v === 'home')          home();
  else if (v === 'calendar') calInit();
  else if (v === 'register') reg(id || undefined);
  else                       adm();

  const hs = location.hash.slice(1);
  const ht = hs && document.getElementById(hs);
  ht ? ht.scrollIntoView() : window.scrollTo(0, 0);
}

/* ════════════════════════════════════════
   GLOBAL EVENT LISTENERS
   ════════════════════════════════════════ */
document.addEventListener('click', e => {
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
});

document.addEventListener('submit', e => {
  if (e.target.id === 'rf') { e.preventDefault(); submit(); }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') close();
  if (e.key === 'Enter' && (e.target.id === 'a-pw' || e.target.id === 'a-u')) {
    e.preventDefault(); act('login');
  }
});

document.addEventListener('DOMContentLoaded', route);

})();
