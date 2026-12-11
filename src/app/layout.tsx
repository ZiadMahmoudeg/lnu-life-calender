import type { Metadata } from "next";
import { Readex_Pro } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileNav from "@/components/MobileNav";
import Toast from "@/components/Toast";

const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-readex",
});

export const metadata: Metadata = {
  title: "مُلتقى | منصة الفعاليات والأنشطة الطلابية بجامعة الأقصر الأهلية",
  description:
    "مُلتقى — منصة الفعاليات والأنشطة الطلابية بجامعة الأقصر الأهلية • أنت في قلب الحدث",
  icons: {
    icon: "/assets/img/logo.png",
  },
};

const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('cu_portal_theme') || 'system';
    var d = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (d) document.documentElement.classList.add('dark');
  } catch(e){}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${readexPro.className} ${readexPro.variable} scroll-smooth`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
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
