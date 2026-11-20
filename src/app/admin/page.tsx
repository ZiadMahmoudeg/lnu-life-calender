"use client";

import { useEffect, useState } from "react";
import Script from "next/script";

export default function AdminPage() {
  const [apiReady, setApiReady] = useState(
    () => typeof window !== "undefined" && typeof (window as any).api === "function"
  );

  useEffect(() => {
    document.title = "مُلتقى | لوحة الإدارة";
    document.body.dataset.page = "admin";

    if (typeof (window as any).adm === "function") {
      (window as any).adm();
    }

    return () => {
      document.body.dataset.page = "";
      if (typeof (window as any).closeModal === "function") {
        (window as any).closeModal();
      }
    };
  }, []);

  return (
    <>
      <div className="view" data-view="admin" id="view-admin">
        <div className="pg">
          <div id="adm-root">
            <div className="page-loader">
              <span className="spinner lg"></span>
              <span className="mu sm">جاري التحميل...</span>
            </div>
          </div>
        </div>
      </div>

      <Script
        src="/assets/js/api.js"
        strategy="afterInteractive"
        onLoad={() => {
          setApiReady(true);
        }}
      />

      {apiReady && (
        <Script
          src="/assets/js/app.js"
          strategy="afterInteractive"
          onLoad={() => {
            if (typeof (window as any).adm === "function") {
              (window as any).adm();
            }
          }}
        />
      )}
    </>
  );
}
