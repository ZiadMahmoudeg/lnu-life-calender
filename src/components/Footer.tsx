import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-primary-container dark:bg-[#0D2530] text-white mt-8">
      <div className="max-w-7xl mx-auto px-6 pt-12 pb-6">
        <div className="grid md:grid-cols-4 gap-10">
          {/* نبذة عن الجامعة */}
          <div className="md:col-span-1">
            <div className="inline-block bg-white rounded-xl p-3">
              <img
                alt="جامعة الأقصر الأهلية"
                className="h-[35px] w-auto"
                src="/assets/img/logo.png"
              />
            </div>
            <p className="mt-4 text-sm leading-7 text-white/80">
              جامعة رائدة في تقديم تعليم عالي الجودة يجمع بين التميز الأكاديمي والخبرة العملية.
            </p>
          </div>

          {/* روابط مهمة */}
          <div>
            <h4 className="font-bold mb-4">روابط مهمة</h4>
            <ul className="space-y-2 text-sm text-white/85">
              <li>
                <Link className="hover:underline" href="/">
                  الرئيسية
                </Link>
              </li>
              <li>
                <Link className="hover:underline" href="/calendar">
                  تقويم الفعاليات
                </Link>
              </li>
              <li>
                <Link className="hover:underline" href="/register">
                  تسجيل نشاط
                </Link>
              </li>
              <li>
                <Link className="hover:underline" href="/join">
                  الانضمام للأندية والأسر
                </Link>
              </li>
              <li>
                <Link className="hover:underline" href="/admin">
                  لوحة الإدارة
                </Link>
              </li>
              <li>
                <a className="hover:underline" href="/#how-it-works">
                  كيف تعمل المنصة؟
                </a>
              </li>
            </ul>
          </div>

          {/* بيانات الاتصال */}
          <div>
            <h4 className="font-bold mb-4">معلومات التواصل</h4>
            <ul className="space-y-2 text-sm text-white/85">
              <li className="text-right" dir="ltr">
                info.lnu@luxor.edu.eg
              </li>
            </ul>
          </div>

          {/* ساعات العمل والموقع */}
          <div>
            <h4 className="font-bold mb-4">ساعات العمل والموقع</h4>
            <p className="text-sm leading-7 text-white/85">
              السبت - الخميس: 9 ص - 5 م
              <br />
              جمهورية مصر العربية، مدينة طيبة الجديدة، محافظة الأقصر
            </p>
          </div>
        </div>

        {/* حقوق الملكية */}
        <div className="mt-10 pt-5 border-t border-white/20 text-xs text-white/75">
          © 2026 مُلتقى — جامعة الأقصر الأهلية. جميع الحقوق محفوظة.
        </div>
      </div>
    </footer>
  );
}
