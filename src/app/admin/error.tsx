"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("AdminError boundary caught:", error);
  }, [error]);

  return (
    <div className="view" data-view="admin" id="view-admin">
      <div className="pg">
        <div className="cd fm" style={{ maxWidth: 460, margin: "40px auto", textAlign: "center" }}>
          <b>تعذر تحميل لوحة الإدارة</b>
          <p className="mu sm">حدث خطأ مؤقت أثناء تحميل الصفحة، يمكنك إعادة المحاولة الآن.</p>
          {(error?.message || error?.digest) && (
            <p className="mu sm" dir="ltr" style={{ fontSize: 11, opacity: 0.75, wordBreak: "break-word" }}>
              {error.message || ""} {error.digest ? `(${error.digest})` : ""}
            </p>
          )}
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
