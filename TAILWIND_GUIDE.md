# دليل وشرح كلاسات Tailwind CSS المستخدمة في المشروع 🎨

تم تصميم واجهات منصة **جامعة الأقصر الأهلية (LNU Life Calendar)** باستخدام مكتبة **Tailwind CSS** بنظام الـ Utility-first classes، مع ملف تهيئة مخصص (`public/assets/js/tailwind-config.js`) يحدد ألوان الجامعة والوضع الليلي (Dark Mode) وأحجام الخطوط.

هذا الملف يشرح لك بالتفصيل والرموز العملية كيف تعمل هذه الكلاسات مع نماذج حقيقية من كود المشروع.

---

## 1. كيف يعمل نظام Tailwind CSS في المشروع؟

بدلاً من كتابة كود CSS تقليدي لكل عنصر:
```css
/* بالطريقة القديمة */
.my-button {
  display: flex;
  background-color: #298084;
  padding: 12px 24px;
  border-radius: 12px;
  color: white;
}
```

في Tailwind، نضع **كلاسات جاهزة ومباشرة** في الـ HTML:
```html
<button class="flex bg-primary-container px-6 py-3 rounded-xl text-white">
```

---

## 2. قاموس الألوان المخصصة (Custom Colors)

تم تعريف ألوان هوية الجامعة في ملف `tailwind-config.js`:

| الكلاس في الكود | المعنى والوظيفة | اللون المكافئ |
| :--- | :--- | :--- |
| `bg-primary-container` | لون الهوية الرئيسي (التركواز الغامق) للأزرار والعناوين | `#298084` |
| `bg-secondary-container` | لون خلفيات خفيفة للأيقونات والبطاقات | `#E3F0F1` |
| `bg-light-bg` | خلفية الصفحة في الوضع العادي (فاتح) | `#FFFFFF` |
| `dark:bg-dark-bg` | خلفية الصفحة في الوضع الليلي | `#1C1C1C` |
| `text-light-text-primary` | لون النصوص الأساسية في الوضع الفاتح | `#0E1115` |
| `dark:text-dark-text-primary` | لون النصوص الأساسية في الوضع الليلي | `#F4F4F8` |
| `text-light-text-secondary` | لون النصوص الفرعية والملاحظات (رمادي) | `#6B6F76` |
| `dark:text-dark-text-secondary`| لون النصوص الفرعية في الوضع الليلي | `#A9A9B0` |
| `border-light-border` | لون الحدود والفواصل في الوضع الفاتح | `#E5E7EB` |
| `dark:border-dark-border` | لون الحدود والفواصل في الوضع الليلي | `#33383D` |

---

## 3. شرح كود عملي من المشروع (نموذج 1: ترويسة الموقع - Header)

الكود الفعلي من ملف `index.html`:

```html
<header class="sticky top-0 z-50 bg-white/95 dark:bg-dark-surface/95 backdrop-blur-md border-b border-light-border dark:border-dark-border">
  <div class="max-w-[1536px] mx-auto px-4 h-[65px] flex items-center justify-between gap-4">
    <!-- المحتوى -->
  </div>
</header>
```

### 🔍 تفكيك وشرح كل كلاس:

* `sticky top-0`: يجعل شريط الترويسة **ثابتاً في أعلى الصفحة** حتى أثناء التمرير للأسفل (`position: sticky; top: 0`).
* `z-50`: يضمن ظهور الشريط **فوق جميع العناصر** الأخرى في الصفحة (`z-index: 50`).
* `bg-white/95`: خلفية بيضاء مع **شفافية 95%** للسماح بتأثير الزجاج المضبب.
* `dark:bg-dark-surface/95`: في الوضع الليلي، تتحول الخلفية إلى رمادي داكن شفاف بنسبة 95%.
* `backdrop-blur-md`: يعطي تأثير **الزجاج المضبب (Glassmorphism)** لما يمر خلف الهيدر.
* `border-b`: إضافة خط فاصل سفلي فقط (`border-bottom`).
* `max-w-[1536px]`: أقصى عرض للحاوية الداخلية هو 1536 بكسل لعدم تمدد الموقع بشكل مبالغ فيه على الشاشات العريضة.
* `mx-auto`: توسيط العنصر أفقياً في منتصف الشاشة (`margin-left: auto; margin-right: auto`).
* `px-4`: هوامش داخلية من اليمين واليسار بمقدار 16px (`padding-inline: 1rem`).
* `h-[65px]`: ارتفاع ثابت للهيدر يساوي 65 بكسل.
* `flex items-center justify-between`:
  * `flex`: تفعيل نظام الـ Flexbox.
  * `items-center`: محاذاة العناصر عمودياً في المنتصف.
  * `justify-between`: توزيع العناصر بحيث يكون الشعار في أقصى اليمين والأزرار في أقصى اليسار.
* `gap-4`: مسافة فاصلة بين العناصر مقدارها 16px.

---

## 4. شرح كود عملي من المشروع (نموذج 2: زر الإجراءات - Button)

الكود الفعلي من قسم الـ Hero في `index.html`:

```html
<a href="calendar.html" 
   class="inline-flex items-center justify-center gap-2 h-[54px] px-8 rounded-xl bg-primary-container text-white font-bold text-base shadow-md hover:opacity-90 transition">
   استعراض الفعاليات
   <span class="material-symbols-outlined text-xl">calendar_month</span>
</a>
```

### 🔍 تفكيك وشرح كل كلاس:

* `inline-flex`: العنصر يأخذ سلوك الزر ويسمح بترتيب الأيقونة والنص جنباً إلى جنب.
* `items-center justify-center`: وضع النص والأيقونة في **المنتصف تماماً** عمودياً وأفقياً.
* `gap-2`: مسافة 8px بين كلمة "استعراض الفعاليات" وأيقونة التقويم.
* `h-[54px]`: ارتفاع الزر 54 بكسل.
* `px-8`: تباعد داخلي مريح من اليمين واليسار (32 بكسل).
* `rounded-xl`: حواف دائرية ناعمة للزر (`border-radius: 12px`).
* `bg-primary-container`: خلفية باللون التركوازي الخاص بالجامعة.
* `text-white`: لون النص والأيقونة أبيض.
* `font-bold`: سمك الخط عريض (Bold).
* `text-base`: حجم الخط الأساسي 16px.
* `shadow-md`: ظل خفيف أسفل الزر يمنحه عمقاً ثلاثي الأبعاد.
* `hover:opacity-90`: عند تمرير الماوس فوق الزر، تصبح شفافيته 90% للتفاعل مع المستخدم.
* `transition`: حركة ناعمة وسلسة عند التفاعل (Fade Effect).

---

## 5. شرح نظام التجاوب مع الشاشات (Responsive Design)

تعتمد Tailwind على بادئات قياسية لتغيير الشكل حسب حجم شاشة المستخدم:

| البادئة (Prefix) | حجم الشاشة المعني | مثال من المشروع |
| :--- | :--- | :--- |
| **بدون بادئة** | الهواتف والموبايل (Mobile-First) | `text-[36px]` (حجم الخط في الموبايل) |
| `sm:` | الشاشات الصغيرة (> 640px) | `sm:grid-cols-2` (عمودين على التابلت الصغير) |
| `md:` | الأجهزة اللوحية (> 768px) | `md:flex` (إظهار العنصر بدءاً من الآيباد) |
| `lg:` | شاشات الكمبيوتر واللابتوب (> 1024px) | `lg:text-[52px]` (تكبير الخط على الكمبيوتر) |

### 🔍 مثال من قسم الخطوات (Steps):
```html
<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-y-12">
```
* **في الموبايل:** عمود واحد تلقائياً (`grid-cols-1`).
* **في التابلت (`sm:`):** عمودين جنباً إلى جنب (`grid-cols-2`).
* **في الكمبيوتر (`lg:`):** 4 أعمدة في سطر واحد (`grid-cols-4`).

---

## 6. شرح دعم الوضع الليلي (Dark Mode)

الموقع يستخدم نظام `darkMode: "class"`. 
عند إضافة كلاس `dark` على وسم `<html>`، يتم تطبيق الكلاسات التي تبدأ بـ `dark:` تلقائياً:

```html
<div class="bg-white dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary">
```
* في الوضع النهاري ☀️:
  * الخلفية تكون بيضاء: `bg-white`.
  * النص يكون غامق: `text-light-text-primary`.
* في الوضع الليلي 🌙:
  * الخلفية تتحول تلقائياً إلى رمادي داكن: `dark:bg-dark-surface`.
  * النص يتحول تلقائياً إلى أبيض فاتح: `dark:text-dark-text-primary`.

---

## 7. ملخص أهم كلاسات المسافات والتخطيط السريعة:

* `p-4` / `px-6` / `py-8`: هوامش داخلية (Padding) لجميع الاتجاهات، أو أفقياً (X) أو رأسياً (Y).
* `m-auto` / `mt-4` / `mb-6`: هوامش خارجية (Margin) للتوسيط أو تباعد علوي أو سفلي.
* `w-full`: العرض 100% (`width: 100%`).
* `rounded-2xl`: حواف دائرية كبيرة للبطاقات (`border-radius: 16px`).
* `rounded-full`: دائرة كاملة للأزرار الدائرية وحبوب التصنيفات (`border-radius: 9999px`).
* `backdrop-blur`: ضبابية على الخلفية تماثل تصميمات Apple و Modern UI.
