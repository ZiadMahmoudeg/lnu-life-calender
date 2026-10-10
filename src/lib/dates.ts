const cairo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// تاريخ النهارده بتوقيت القاهرة بصيغة YYYY-MM-DD
export const todayCairo = () => cairo.format(new Date());
export const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);
export const toISODate = (d: Date) => d.toISOString().slice(0, 10);
