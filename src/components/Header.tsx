"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeSwitcher from "./ThemeSwitcher";

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-border dark:border-dark-border">
      <div className="max-w-[1536px] mx-auto px-4 h-[65px] flex items-center justify-between gap-4">
        {/* شعار الجامعة والمنصة */}
        <Link
          aria-label="جامعة الأقصر الأهلية"
          className="flex items-center shrink-0"
          href="/"
        >
          <img
            alt="جامعة الأقصر الأهلية - Luxor National University"
            className="lnu-logo h-[28px] sm:h-[35px] w-auto"
            src="/assets/img/logo.png"
          />
        </Link>

        {/* روابط القائمة الرئيسية للشاشات الكبيرة */}
        <nav className="hidden lg:flex items-center gap-8 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
          <Link
            className={`pb-1 ${pathname === "/" ? "nav-active font-bold" : ""}`}
            href="/"
          >
            الرئيسية
          </Link>
          <Link
            className={`pb-1 ${pathname.startsWith("/calendar") ? "nav-active font-bold" : ""}`}
            href="/calendar"
          >
            الأنشطة والفعاليات
          </Link>
          <Link
            className={`pb-1 ${pathname.startsWith("/register") ? "nav-active font-bold" : ""}`}
            href="/register"
          >
            تسجيل نشاط
          </Link>
          <Link
            className={`pb-1 ${pathname.startsWith("/join") ? "nav-active font-bold" : ""}`}
            href="/join"
          >
            الانضمام للأندية والأسر
          </Link>
          <a
            className="pb-1 hover:text-primary dark:hover:text-white"
            href="/#contact"
          >
            تواصل معنا
          </a>
        </nav>

        {/* مبدل الوضع اللوني */}
        <ThemeSwitcher />
      </div>
    </header>
  );
}
