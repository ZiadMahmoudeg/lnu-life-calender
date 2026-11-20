"use client";

import { useEffect, useState } from "react";

export function showToast(message: string, isError = false) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("app:toast", { detail: { message, isError } })
    );
  }
}

export default function Toast() {
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ message: string; isError: boolean }>;
      if (custom.detail) {
        setToast(custom.detail);
        setTimeout(() => setToast(null), 3000);
      }
    };
    window.addEventListener("app:toast", handler);
    return () => window.removeEventListener("app:toast", handler);
  }, []);

  if (!toast) return <div id="toast" style={{ display: "none" }} />;

  return (
    <div
      id="toast"
      style={{
        display: "block",
        background: toast.isError ? "#ba1a1a" : "#0D3B47",
      }}
    >
      {toast.message}
    </div>
  );
}
