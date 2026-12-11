"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="view" data-view="admin" id="view-admin">
      <div className="pg">
        <div className="cd fm" style={{ maxWidth: 440, margin: "40px auto", textAlign: "center" }}>
          <b>تعذر تحميل لوحة الإدارة</b>
          <p className="mu sm">حدث خطأ مؤقت أثناء تحميل الصفحة، يمكنك إعادة المحاولة الآن.</p>
          <div className="fx" style={{ justifyContent: "center", gap: 10 }}>
            <button type="button" className="bt" onClick={() => reset()}>
              إعادة المحاولة
            </button>
            <button type="button" className="bt b2" onClick={() => window.location.reload()}>
              تحديث الصفحة
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
