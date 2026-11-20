import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileNav from "@/components/MobileNav";
import Toast from "@/components/Toast";

export const metadata: Metadata = {
  title: "مُلتقى | منصة الفعاليات والأنشطة الطلابية بجامعة الأقصر الأهلية",
  description:
    "مُلتقى — منصة الفعاليات والأنشطة الطلابية بجامعة الأقصر الأهلية • أنت في قلب الحدث",
  icons: {
    icon: "/assets/img/logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-light-bg dark:bg-dark-bg text-light-text-primary dark:text-dark-text-primary transition-colors duration-300 antialiased min-h-screen relative selection:bg-secondary-container selection:text-on-secondary-container">
        <Header />
        <main className="pb-24 md:pb-0">{children}</main>
        <Footer />
        <MobileNav />
        <Toast />
      </body>
    </html>
  );
}
