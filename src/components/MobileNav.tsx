"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 md:hidden grid grid-cols-4 gap-1 p-2 bg-white/95 dark:bg-dark-surface/95 backdrop-blur border-t border-light-border dark:border-dark-border"
      style={{ paddingBottom: "calc(8px + env(safe-area-inset-bottom, 0px))" }}
    >
      <Link
        className={`bn ${pathname === "/" ? "nav-active" : ""}`}
        href="/"
      >
        <span className="material-symbols-outlined">home</span>الرئيسية
      </Link>
      <Link
        className={`bn ${pathname.startsWith("/calendar") ? "nav-active" : ""}`}
        href="/calendar"
      >
        <span className="material-symbols-outlined">calendar_month</span>الفعاليات
      </Link>
      <Link
        className={`bn ${pathname.startsWith("/register") ? "nav-active" : ""}`}
        href="/register"
      >
        <span className="material-symbols-outlined">edit_note</span>تسجيل
      </Link>
      <a className="bn" href="/#contact">
        <span className="material-symbols-outlined">mail</span>تواصل
      </a>
    </nav>
  );
}
