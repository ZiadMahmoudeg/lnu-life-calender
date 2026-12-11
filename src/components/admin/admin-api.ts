import { formatDateArabic, formatTime12, MODE_MAP } from "@/lib/ui-helpers";
import type {
  AdminEvent,
  AdminGroup,
  AdminMember,
  AdminUser,
  REG_STATUS,
} from "./types";

export class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function adminApi<T = unknown>(
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch("/api" + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || json?.error) {
    const msg =
      json?.error?.message ||
      json?.message ||
      (res.status === 401
        ? "يجب تسجيل الدخول أولاً"
        : res.status === 403
          ? "ليس لديك صلاحية تنفيذ هذا الإجراء"
          : "حدث خطأ غير متوقع");
    throw new ApiClientError(msg, res.status);
  }

  return (json && typeof json === "object" && "data" in json ? json.data : json) as T;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c),
  );

async function fetchLogoAssets(): Promise<{ buffer: ArrayBuffer | null; dataUrl: string }> {
  try {
    const res = await fetch("/assets/img/logo.png");
    const blob = await res.blob();
    const buffer = await blob.arrayBuffer();
    const dataUrl = await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(typeof fr.result === "string" ? fr.result : "");
      fr.onerror = () => resolve("");
      fr.readAsDataURL(blob);
    });
    return { buffer, dataUrl };
  } catch {
    return { buffer: null, dataUrl: "" };
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function printHtmlViaIframe(html: string) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0";
  document.body.appendChild(f);
  const w = f.contentWindow?.document;
  if (!w) {
    f.remove();
    return;
  }
  w.open();
  w.write(html);
  w.close();
  setTimeout(() => {
    f.contentWindow?.focus();
    f.contentWindow?.print();
    setTimeout(() => f.remove(), 3000);
  }, 300);
}

async function loadDocxLib(): Promise<any> {
  const win = window as any;
  if (win.docx) return win.docx;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/docx@7.8.2/build/index.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("تعذر تحميل مكتبة Word"));
    document.head.appendChild(s);
  });
  return (window as any).docx;
}

/* ── 1. طباعة جدول مسجلي الحدث PDF ── */
export function printEventRegistrations(
  eventTitle: string,
  rows: {
    name: string;
    studentId: string;
    nationalId: string;
    college: string;
    year: string;
    phone: string;
    email: string;
    mode: string;
    participants: number;
    status: keyof typeof REG_STATUS;
    teamName?: string | null;
    members: { name: string }[];
  }[],
) {
  const stMap: Record<string, string> = { NEW: "جديد", ACCEPTED: "مقبول", REJECTED: "مرفوض" };
  const bodyRows = rows
    .map(
      (x, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>
          ${esc(x.name)}<br>
          <span style="color:#666;font-size:9px" dir="ltr">كود: ${esc(x.studentId)}${x.nationalId ? ` • قومي: ${esc(x.nationalId)}` : ""}</span>
          ${x.mode === "TEAM" ? `<br><span style="color:#666;font-size:9px">الفريق: ${esc(x.teamName)} — ${x.members.map((m) => esc(m.name)).join("، ")}</span>` : ""}
        </td>
        <td>${esc(x.college)}<br><span style="color:#666;font-size:9px">${esc(x.year)}</span></td>
        <td dir="ltr">${esc(x.phone)}<br>${esc(x.email)}</td>
        <td>${x.mode === "TEAM" ? `فريق (${x.participants})` : "فردي"}</td>
        <td>${esc(stMap[x.status] || x.status)}</td>
      </tr>`,
    )
    .join("");

  printHtmlViaIframe(`
    <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>مسجلو الحدث - ${esc(eventTitle)}</title>
        <style>
          body{font-family:Tahoma,Arial,sans-serif}
          h2{margin:0 0 8px;color:#006a72;font-size:15px}
          table{border-collapse:collapse;width:100%;font-size:10px}
          th,td{border:1px solid #999;padding:4px;text-align:right;vertical-align:top}
          th{background:#e3f0f1}
          @page{size:A4 landscape;margin:10mm}
        </style>
      </head>
      <body>
        <h2>مسجلو الحدث: ${esc(eventTitle)}</h2>
        <table>
          <tr><th>#</th><th>مقدّم الطلب</th><th>الكلية / الفرقة</th><th>التواصل</th><th>النوع</th><th>الحالة</th></tr>
          ${bodyRows || `<tr><td colspan="6">لا يوجد مسجلون بعد.</td></tr>`}
        </table>
      </body>
    </html>
  `);
}

/* ── 2. تقرير عضويات الأندية والأسر PDF ── */
export async function printMembershipsReport(
  type: "CLUB" | "FAMILY",
  gid: string,
  st: string,
  groups: AdminGroup[],
  rows: AdminMember[],
) {
  const isClub = type === "CLUB";
  const entityName = gid
    ? groups.find((g) => g.id === gid)?.name || ""
    : isClub
      ? "كافة الأندية الطلابية"
      : "كافة الأسر الطلابية";
  const ST_LABEL: Record<string, string> = {
    NEW: "قيد المراجعة",
    ACCEPTED: "مقبول",
    REJECTED: "مرفوض",
  };

  const w = window.open("", "_blank");
  if (!w) {
    throw new Error("يرجى السماح بالنوافذ المنبثقة للطباعة");
  }

  w.document.write(`
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="utf-8">
      <title>تقرير عضويات ${esc(entityName)} - جامعة الأقصر الأهلية</title>
      <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Readex Pro', sans-serif; margin: 24px; color: #111; direction: rtl; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #006a72; padding-bottom: 12px; margin-bottom: 20px; }
        .logo-box h1 { font-size: 20px; margin: 0 0 4px 0; color: #006a72; }
        .logo-box p { margin: 0; font-size: 13px; color: #666; font-weight: 600; }
        .meta-box { text-align: left; font-size: 12px; color: #555; }
        .title { font-size: 18px; font-weight: 700; margin-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
        th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: right; }
        th { background: #006a72; color: #fff; }
        tr:nth-child(even) { background: #f9f9f9; }
        @media print { body { margin: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo-box">
          <h1>جامعة الأقصر الأهلية</h1>
          <p>مُلتقى — منصة الأنشطة الطلابية | مستقبل له تاريخ</p>
        </div>
        <div class="meta-box">
          <div>تاريخ التقرير: ${new Date().toLocaleDateString("ar-EG")}</div>
          <div>إجمالي المسجلين: ${rows.length}</div>
        </div>
      </div>
      <div class="title">تقرير عضويات: ${esc(entityName)} ${st ? `(${esc(ST_LABEL[st] || st)})` : ""}</div>
      <table>
        <thead>
          <tr><th>#</th><th>اسم الطالب</th><th>الكود الجامعي</th><th>الرقم القومي</th><th>الكلية / البرنامج</th><th>رقم الهاتف</th><th>الكيان</th><th>الحالة</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r, i) => `
            <tr>
              <td>${i + 1}</td>
              <td><b>${esc(r.fullName)}</b></td>
              <td>${esc(r.studentId)}</td>
              <td>${esc(r.nationalId || "-")}</td>
              <td>${esc(r.college)} - ${esc(r.department || "-")}</td>
              <td dir="ltr">${esc(r.phone)}</td>
              <td>${esc(r.groupName)}</td>
              <td>${esc(ST_LABEL[r.status] || r.status)}</td>
            </tr>`,
            )
            .join("")}
        </tbody>
      </table>
      <div style="margin-top:30px;display:flex;justify-content:space-between;padding-top:20px;border-top:1px dashed #ccc">
        <div>مسؤول الأنشطة الطلابية: ....................</div>
        <div>رائد الشباب والأنشطة: ....................</div>
        <div>يعتمد،،</div>
      </div>
      <script>window.onload = function() { window.print(); };</script>
    </body>
    </html>
  `);
  w.document.close();
}

/* ── 3. تقارير الأحداث والطلبات المجمّعة (PDF / Word) ── */
const RPC: [string, string][] = [
  ["n", "#"],
  ["title", "الحدث"],
  ["date", "التاريخ"],
  ["time", "الوقت"],
  ["org", "الجهة"],
  ["mode", "النوع"],
  ["cap", "السعة"],
  ["requests", "الطلبات"],
  ["newReq", "جديد"],
  ["okReq", "مقبول"],
  ["noReq", "مرفوض"],
  ["participants", "المشاركون (غير المرفوضين)"],
  ["accepted", "المشاركون المقبولون"],
  ["left", "المتبقي"],
  ["open", "التسجيل"],
];

const RPT: [string, string][] = [
  ["events", "عدد الأحداث"],
  ["requests", "إجمالي الطلبات"],
  ["newReq", "طلبات جديدة"],
  ["okReq", "طلبات مقبولة"],
  ["noReq", "طلبات مرفوضة"],
  ["participants", "إجمالي المشاركين"],
  ["accepted", "المشاركون المقبولون"],
  ["capacity", "إجمالي السعة"],
];

export function buildScopedReportData(
  user: AdminUser,
  scope: { type: "all" | "c" | "o"; id: string; name: string },
  allEvents: AdminEvent[],
) {
  const filtered = allEvents
    .filter((a) => {
      if (scope.type === "all") return user.global || a.canManage !== false;
      const org = a.organizer || { kind: null, id: null, collegeId: null, name: "" };
      if (scope.type === "c") {
        const match =
          (org.kind === "college" && org.id === scope.id) ||
          (org.kind === "program" &&
            (org.collegeId === scope.id ||
              (org.name && scope.name && org.name.includes(scope.name)))) ||
          (org.kind === "program" && org.id === scope.id);
        return match && (user.global || a.canManage !== false);
      }
      return org.kind === "office" && org.id === scope.id && (user.global || a.canManage !== false);
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const events = filtered.map((a, i) => {
    const rs = a.registrations || { total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 };
    const totalReq = rs.total ?? 0;
    const newReq = rs.NEW ?? 0;
    const okReq = rs.ACCEPTED ?? 0;
    const noReq = rs.REJECTED ?? 0;
    const participants = Math.max(0, totalReq - noReq);
    const accepted = a.seatsTaken ?? okReq;
    const left = a.seatsLeft ?? Math.max(0, a.capacity - accepted);
    return {
      n: i + 1,
      title: a.title,
      date: formatDateArabic(a.date, true),
      time: `${formatTime12(a.startTime)} - ${formatTime12(a.endTime)}`,
      org: a.organizer?.name || "",
      mode: MODE_MAP[a.mode] || a.mode,
      cap: a.capacity,
      requests: totalReq,
      newReq,
      okReq,
      noReq,
      participants,
      accepted,
      left,
      open: a.registrationOpen ? "مفتوح" : "مغلق",
    };
  });

  const sum = (k: keyof (typeof events)[number]) =>
    events.reduce((t, e) => t + Number(e[k] ?? 0), 0);

  return {
    title: "تقرير متابعة الفعاليات والتسجيل",
    scope: scope.type === "all" ? "الجامعة" : scope.name || "النطاق المحدد",
    generatedBy: user.fullName || user.name,
    generatedAt: new Date().toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }),
    totals: {
      events: events.length,
      requests: sum("requests"),
      newReq: sum("newReq"),
      okReq: sum("okReq"),
      noReq: sum("noReq"),
      participants: sum("participants"),
      accepted: sum("accepted"),
      capacity: sum("cap"),
    } as Record<string, number>,
    events: events as Record<string, unknown>[],
  };
}

export async function exportScopedReport(
  fmt: "pdf" | "docx",
  d: ReturnType<typeof buildScopedReportData>,
) {
  const logo = await fetchLogoAssets();
  if (fmt === "pdf") {
    printHtmlViaIframe(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(d.title)} - ${esc(d.scope)}</title>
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
          ${logo.dataUrl ? `<img src="${logo.dataUrl}" alt="شعار">` : "<div></div>"}
          <div class="hd-t">
            <h1>${esc(d.title)}</h1>
            <h2>نطاق التقرير: ${esc(d.scope)}</h2>
            <p>أعدّه: ${esc(d.generatedBy)} • تاريخ الاستخراج: ${esc(d.generatedAt)}</p>
          </div>
          ${logo.dataUrl ? `<img src="${logo.dataUrl}" alt="شعار">` : "<div></div>"}
        </div>
        <div class="s">${RPT.map(([k, l]) => `<div>${l}<b>${d.totals[k]}</b></div>`).join("")}</div>
        <table>
          <tr>${RPC.map((c) => `<th>${c[1]}</th>`).join("")}</tr>
          ${d.events.map((e) => "<tr>" + RPC.map((c) => `<td>${esc(e[c[0]])}</td>`).join("") + "</tr>").join("")}
        </table>
      </body></html>`);
    return;
  }

  const docx = await loadDocxLib();
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    AlignmentType,
    ShadingType,
    PageOrientation,
    ImageRun,
    BorderStyle,
  } = docx;
  const BS = BorderStyle || { NONE: "none", SINGLE: "single" };
  const noBorder = { style: BS.NONE, size: 0, color: "auto" };
  const cellBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  const P = (t: unknown, o: Record<string, unknown> = {}, al?: any) =>
    new Paragraph({
      bidirectional: true,
      alignment: al,
      spacing: { after: 60 },
      children: [new TextRun({ text: String(t), rightToLeft: true, font: "Arial", ...o })],
    });
  const cell = (t: unknown, h = false) =>
    new TableCell({
      shading: h ? { type: ShadingType.CLEAR, fill: "E3F0F1", color: "auto" } : undefined,
      children: [P(t, { size: 16, bold: h })],
    });
  const tb = (head: string[], rows: unknown[][]) =>
    new Table({
      visuallyRightToLeft: true,
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ tableHeader: true, children: head.map((h) => cell(h, true)) }),
        ...rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
      ],
    });
  const logoImg = (align: any) =>
    logo.buffer
      ? [
          new Paragraph({
            alignment: align,
            children: [new ImageRun({ data: logo.buffer, transformation: { width: 90, height: 40 } })],
          }),
        ]
      : [];

  const headerTable = new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
      bottom: { style: BS.SINGLE, size: 12, color: "006A72" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoImg(AlignmentType.RIGHT) }),
          new TableCell({
            width: { size: 60, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            children: [
              P(d.title, { size: 30, bold: true }, AlignmentType.CENTER),
              P("نطاق التقرير: " + d.scope, { size: 22, bold: true, color: "006A72" }, AlignmentType.CENTER),
              P("أعدّه: " + d.generatedBy + " • تاريخ الاستخراج: " + d.generatedAt, { size: 16 }, AlignmentType.CENTER),
            ],
          }),
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoImg(AlignmentType.LEFT) }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
        children: [
          headerTable,
          P(" "),
          P("ملخص الإحصائيات", { size: 24, bold: true }),
          tb(
            RPT.map((x) => x[1]),
            [RPT.map((x) => d.totals[x[0]])],
          ),
          P(" "),
          P("تفاصيل الفعاليات", { size: 24, bold: true }),
          tb(
            RPC.map((c) => c[1]),
            d.events.map((e) => RPC.map((c) => e[c[0]])),
          ),
        ],
      },
    ],
  });
  downloadBlob(await Packer.toBlob(doc), "events-report.docx");
}

const RQC: [string, string][] = [
  ["n", "#"],
  ["title", "الحدث"],
  ["org", "الجهة المسؤولة"],
  ["cap", "إجمالي المقاعد"],
  ["req", "الطلبات"],
  ["nw", "معلقة"],
  ["ok", "مقبولة"],
  ["no", "مرفوضة"],
  ["taken", "المقاعد المحجوزة"],
  ["left", "المقاعد المتبقية"],
  ["pct", "نسبة الإشغال"],
];
const RQT: [string, string][] = [
  ["events", "إجمالي الأحداث"],
  ["cap", "إجمالي السعة"],
  ["req", "إجمالي الطلبات"],
  ["nw", "الطلبات المعلقة"],
  ["okP", "المشاركون المقبولون"],
  ["pct", "نسبة الإشغال الكلية"],
];

export async function exportRequestsReport(
  fmt: "pdf" | "docx",
  user: AdminUser,
  allEvents: AdminEvent[],
) {
  const events = allEvents
    .filter((a) => user.global || a.canManage !== false)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((a, i) => {
      const rs = a.registrations || { total: 0, NEW: 0, ACCEPTED: 0, REJECTED: 0 };
      const req = rs.total ?? 0;
      const nw = rs.NEW ?? 0;
      const ok = rs.ACCEPTED ?? 0;
      const no = rs.REJECTED ?? 0;
      const taken = a.seatsTaken ?? 0;
      const left = a.seatsLeft ?? Math.max(0, a.capacity - taken);
      return {
        n: i + 1,
        title: a.title,
        org: (a.organizer?.name || "") + (a.supervisor ? " — " + a.supervisor : ""),
        cap: a.capacity,
        req,
        nw,
        ok,
        no,
        taken,
        left,
        pct: (a.capacity ? Math.round((taken / a.capacity) * 100) : 0) + "%",
        okP: ok,
        tk: taken,
      };
    });

  if (!events.length) throw new Error("لا توجد أحداث لإنشاء التقرير");

  const sum = (k: "cap" | "req" | "nw" | "okP" | "tk") =>
    events.reduce((s, e) => s + Number(e[k] ?? 0), 0);
  const cap = sum("cap");
  const d = {
    title: "تقرير طلبات التسجيل",
    admin: user.fullName || user.name,
    date: new Date().toLocaleDateString("ar-EG", { dateStyle: "long" }),
    totals: {
      events: events.length,
      cap,
      req: sum("req"),
      nw: sum("nw"),
      okP: sum("okP"),
      pct: (cap ? Math.round((sum("tk") / cap) * 100) : 0) + "%",
    } as Record<string, string | number>,
    events: events as Record<string, unknown>[],
  };

  const logo = await fetchLogoAssets();
  if (fmt === "pdf") {
    const lg = logo.dataUrl
      ? `<img src="${logo.dataUrl}" style="height:48px;max-width:140px;object-fit:contain">`
      : "<div></div>";
    printHtmlViaIframe(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(d.title)}</title>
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
        <div class="h">${lg}<div><h1>${esc(d.title)}</h1><p>أعدّه: ${esc(d.admin)}</p><p>التاريخ: ${esc(d.date)}</p></div>${lg}</div>
        <div class="s">${RQT.map(([k, l]) => `<div>${l}<b>${esc(d.totals[k])}</b></div>`).join("")}</div>
        <table>
          <tr>${RQC.map((c) => `<th>${c[1]}</th>`).join("")}</tr>
          ${d.events.map((e) => "<tr>" + RQC.map((c) => `<td>${esc(e[c[0]])}</td>`).join("") + "</tr>").join("")}
        </table>
      </body></html>`);
    return;
  }

  const docx = await loadDocxLib();
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    ImageRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    AlignmentType,
    ShadingType,
    PageOrientation,
    BorderStyle,
  } = docx;
  const BS = BorderStyle || { NONE: "none", SINGLE: "single" };
  const nb = { style: BS.NONE, size: 0, color: "auto" };
  const cellBorders = { top: nb, bottom: nb, left: nb, right: nb };
  const P = (t: unknown, o: Record<string, unknown> = {}, al?: any) =>
    new Paragraph({
      bidirectional: true,
      alignment: al,
      spacing: { after: 60 },
      children: [new TextRun({ text: String(t), rightToLeft: true, font: "Arial", ...o })],
    });
  const cell = (t: unknown, h = false) =>
    new TableCell({
      shading: h ? { type: ShadingType.CLEAR, fill: "E3F0F1", color: "auto" } : undefined,
      children: [P(t, { size: 16, bold: h })],
    });
  const tb = (head: string[], rows: unknown[][]) =>
    new Table({
      visuallyRightToLeft: true,
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ tableHeader: true, children: head.map((h) => cell(h, true)) }),
        ...rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
      ],
    });
  const logoP = (align: any) =>
    logo.buffer
      ? [
          new Paragraph({
            alignment: align,
            children: [new ImageRun({ data: logo.buffer, transformation: { width: 90, height: 40 } })],
          }),
        ]
      : [];

  const head = new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: nb,
      bottom: { style: BS.SINGLE, size: 12, color: "006A72" },
      left: nb,
      right: nb,
      insideHorizontal: nb,
      insideVertical: nb,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoP(AlignmentType.RIGHT) }),
          new TableCell({
            width: { size: 60, type: WidthType.PERCENTAGE },
            borders: cellBorders,
            children: [
              P(d.title, { size: 32, bold: true }, AlignmentType.CENTER),
              P("أعدّه: " + d.admin, { size: 18 }, AlignmentType.CENTER),
              P("التاريخ: " + d.date, { size: 18 }, AlignmentType.CENTER),
            ],
          }),
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, borders: cellBorders, children: logoP(AlignmentType.LEFT) }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
        children: [
          head,
          P(" "),
          P("ملخص الإحصائيات", { size: 24, bold: true }),
          tb(
            RQT.map((x) => x[1]),
            [RQT.map((x) => d.totals[x[0]])],
          ),
          P(" "),
          P("تفاصيل الأحداث والطلبات", { size: 24, bold: true }),
          tb(
            RQC.map((c) => c[1]),
            d.events.map((e) => RQC.map((c) => e[c[0]])),
          ),
        ],
      },
    ],
  });
  downloadBlob(await Packer.toBlob(doc), "requests-report.docx");
}
