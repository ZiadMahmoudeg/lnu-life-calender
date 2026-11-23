import "dotenv/config";
import { prisma } from "../src/lib/db";
import { Category, GroupType, Participation } from "../src/generated/prisma/enums";

async function main() {
  console.log("🚀 Starting rich demo data seeding...");

  // 1. Fetch reference IDs
  const adminUser = await prisma.user.findFirst({
    where: { role: { in: ["LEADER", "LEADER2", "ADMIN"] } },
  });
  if (!adminUser) {
    throw new Error("No admin/leader user found in database!");
  }

  const youthOffice = await prisma.office.findFirst({
    where: { name: { contains: "رعاية الشباب" } },
  });
  const officeId = youthOffice?.id;

  const colleges = await prisma.college.findMany();
  const collegeMap = new Map(colleges.map((c) => [c.name, c.id]));

  console.log(`Found ${colleges.length} colleges, using creator: ${adminUser.name}`);

  // 2. Seed Families for each College (الأسر الطلابية لكل كلية)
  const familiesData = [
    {
      name: "أسرة الخوارزمي للذكاء الاصطناعي",
      collegeName: "الحاسبات والذكاء الاصطناعي",
      head: "د. أحمد كمال (منسق الأنشطة التكنولوجية)",
      description:
        "أسرة طلابية متخصصة في تنمية المهارات البرمجية، الذكاء الاصطناعي، ومسابقات الهاكاثون وتأهيل الطلاب للمسابقات القومية والدولية.",
    },
    {
      name: "أسرة طيبة لحضارة الأقصر",
      collegeName: "السياحة والآثار",
      head: "د. منى عبد الرحمن (أستاذ الآثار المصرية)",
      description:
        "أسرة تعنى بنشر الوعي الأثري والسياحي، تنظيم الزيارات الميدانية للمواقع الأثرية، وتدريب الطلاب على الإرشاد السياحي الاحترافي.",
    },
    {
      name: "أسرة إبداع للفنون الجميلة والتصميم",
      collegeName: "الفنون والتصميم",
      head: "د. سارة النجار (أستاذ الجرافيك المساعد)",
      description:
        "ملتقى للمواهب الفنية في الرسم، الجرافيك، والتصوير الفوتوغرافي؛ تنظم معارض دورية وتشارك في تجميل وتزيين الحرم الجامعي.",
    },
    {
      name: "أسرة جسور اللغات والترجمة",
      collegeName: "اللغات والترجمة والعلوم الإنسانية",
      head: "د. طارق محمود (رئيس قسم اللغات)",
      description:
        "تهدف لتطوير مهارات التحدث باللغات الأجنبية (الإنجليزية، الألمانية، الفرنسية)، نوادي المناظرة، والترجمة الفورية لخدمة المجتمع.",
    },
  ];

  for (const item of familiesData) {
    const collegeId = collegeMap.get(item.collegeName);
    const existing = await prisma.group.findFirst({
      where: { name: item.name },
    });

    if (existing) {
      console.log(`✓ Family already exists: ${item.name}`);
      continue;
    }

    await prisma.group.create({
      data: {
        type: GroupType.FAMILY,
        name: item.name,
        head: item.head,
        description: item.description,
        ownerCollegeId: collegeId,
        ownerOfficeId: !collegeId ? officeId : undefined,
        createdById: adminUser.id,
      },
    });
    console.log(`+ Created Family: ${item.name}`);
  }

  // Add 2 vibrant General Clubs
  const clubsData = [
    {
      name: "نادي رواد الأعمال والابتكار (LNU Entrepreneurs)",
      head: "م. إسلام خليل (حاضنة الأعمال)",
      description:
        "نادي جامعي يهدف إلى دعم الأفكار الابتكارية للطلاب وتحويل مشاريع التخرج إلى شركات ناشئة واعدة مع تقديم الإرشاد والتمويل.",
    },
    {
      name: "نادي القيادات الشابة والعمل التطوعي",
      head: "أ. محمود عبد العال (إدارة رعاية الشباب)",
      description:
        "نادي شبابي يركز على بناء مهارات القيادة، التنظيم، والعمل التطوعي وخدمة المجتمع المحلي بمحافظة الأقصر والمشاركة في القوافل التنموية.",
    },
  ];

  for (const item of clubsData) {
    const existing = await prisma.group.findFirst({
      where: { name: item.name },
    });

    if (existing) {
      console.log(`✓ Club already exists: ${item.name}`);
      continue;
    }

    await prisma.group.create({
      data: {
        type: GroupType.CLUB,
        name: item.name,
        head: item.head,
        description: item.description,
        ownerOfficeId: officeId,
        createdById: adminUser.id,
      },
    });
    console.log(`+ Created Club: ${item.name}`);
  }

  // 3. Seed Diverse Events (أنشطة قادمة ومنتهية)
  const eventsData = [
    // ─── Upcoming Activities ───
    {
      title: "دوري خماسي كرة القدم لكليات الجامعة (كأس رئيس الجامعة)",
      category: Category.SPORT,
      categories: [Category.SPORT],
      date: new Date("2026-11-28"),
      startTime: "10:00",
      endTime: "14:00",
      place: "الملاعب المفتوحة بالحرم الجامعي - مدينة طيبة الجديدة",
      description:
        "البطولة الرياضية الأكبر لطلاب جامعة الأقصر الأهلية بمشاركة فرق تمثل كافة كليات وبرامج الجامعة، مع جوائز وكؤوس للفرق الفائزة بالمراكز الثلاثة الأولى.",
      capacity: 120,
      mode: Participation.TEAM,
      teamMin: 5,
      teamMax: 7,
      registrationOpen: true,
      regEndDate: new Date("2026-11-27"),
      regEndTime: "23:59",
      ownerOfficeId: officeId,
    },
    {
      title: "هاكاثون الأقصر الأول للذكاء الاصطناعي وتطبيقات المدن الذكية",
      category: Category.SCI,
      categories: [Category.SCI],
      date: new Date("2026-12-05"),
      startTime: "09:00",
      endTime: "16:00",
      place: "المعامل المركزية - كلية الحاسبات والذكاء الاصطناعي",
      description:
        "تحدي برمجي مكثف لتطوير حلول ذكية في مجالات السياحة الرقمية، الطاقة النظيفة، والخدمات الصحية. يتضمن ورش عمل تدريبية وتوزيع جوائز مالية للمشاريع الفائزة.",
      capacity: 60,
      mode: Participation.BOTH,
      teamMin: 2,
      teamMax: 4,
      registrationOpen: true,
      regEndDate: new Date("2026-12-03"),
      regEndTime: "20:00",
      ownerCollegeId: collegeMap.get("الحاسبات والذكاء الاصطناعي"),
    },
    {
      title: "معرض «طيبة عبر التاريخ» للفنون التشكيلية والتصوير الفوتوغرافي",
      category: Category.ART,
      categories: [Category.ART, Category.CULT],
      date: new Date("2026-12-10"),
      startTime: "11:00",
      endTime: "15:00",
      place: "البهو الرئيسي - مبنى كلية الفنون والتصميم",
      description:
        "معرض فني سنوي يبرز إبداعات طلاب الجامعة في الرسم الزيتي، الجرافيك، والتصوير الفوتوغرافي لمعالم الأقصر وسحر النيل. الدعوة عامة لكافة الطلاب وأعضاء هيئة التدريس.",
      capacity: 100,
      mode: Participation.INDIVIDUAL,
      registrationOpen: true,
      regEndDate: new Date("2026-12-09"),
      regEndTime: "18:00",
      ownerCollegeId: collegeMap.get("الفنون والتصميم"),
    },
    {
      title: "مسابقة عباقرة الجامعة في المعلومات العامة والذكاء وسرعة البديهة",
      category: Category.CULT,
      categories: [Category.CULT],
      date: new Date("2026-12-16"),
      startTime: "12:00",
      endTime: "14:30",
      place: "قاعة المؤتمرات الكبرى بالحرم الجامعي",
      description:
        "مسابقة ثقافية حماسية بنظام خروج المغلوب تغطي التاريخ، العلوم، الجغرافيا، الأدب، والتكنولوجيا. جوائز تشجيعية فورية للجمهور والمتسابقين.",
      capacity: 80,
      mode: Participation.INDIVIDUAL,
      registrationOpen: true,
      regEndDate: new Date("2026-12-15"),
      regEndTime: "22:00",
      ownerOfficeId: officeId,
    },
    {
      title: "حملة التبرع بالدم بالتعاون مع المركز الإقليمي لخدمات نقل الدم",
      category: Category.VOL,
      categories: [Category.VOL],
      date: new Date("2026-12-20"),
      startTime: "09:30",
      endTime: "14:00",
      place: "المركز الطبي بالحرم الجامعي",
      description:
        "مبادرة إنسانية لتشجيع الطلاب والعاملين على التبرع بالدم لدعم مرضى مستشفيات الأقصر ومستشفى شفا الأورمان، متضمنة فحصاً طبياً مجانياً لجميع المتبرعين.",
      capacity: 150,
      mode: Participation.INDIVIDUAL,
      registrationOpen: true,
      regEndDate: new Date("2026-12-19"),
      regEndTime: "23:59",
      ownerOfficeId: officeId,
    },
    {
      title: "معسكر ريادة الأعمال: «من فكرة مشروع إلى شركة ناشئة ناجحة»",
      category: Category.BIZ,
      categories: [Category.BIZ, Category.SCI],
      date: new Date("2026-12-24"),
      startTime: "10:00",
      endTime: "15:30",
      place: "قاعة السيمنار وريادة الأعمال - الطابق الثاني",
      description:
        "ورشة عمل تدريبية مكثفة مع خبراء ريادة الأعمال لشرح نموذج العمل التجاري (Business Model Canvas)، دراسة الجدوى، وكيفية عرض الفكرة أمام المستثمرين.",
      capacity: 50,
      mode: Participation.BOTH,
      teamMin: 1,
      teamMax: 3,
      registrationOpen: true,
      regEndDate: new Date("2026-12-22"),
      regEndTime: "18:00",
      ownerOfficeId: officeId,
    },

    // ─── Past Activities (أنشطة منتهية لإظهار شارة الأرشيف التاريخي) ───
    {
      title: "ملتقى استقبال الطلاب الجدد والتعريف باللوائح والأنشطة الجامعية",
      category: Category.CULT,
      categories: [Category.CULT],
      date: new Date("2026-10-15"),
      startTime: "10:00",
      endTime: "13:00",
      place: "المدرج المركزي أ - مبنى الإدارة",
      description:
        "يوم تعريفي شامل لطلاب الفرقة الأولى للتعرف على البرامج الأكاديمية، خدمات رعاية الشباب، الأنشطة الطلابية وكيفية المشاركة الفعالة في الأندية والأسر.",
      capacity: 300,
      mode: Participation.INDIVIDUAL,
      registrationOpen: false,
      ownerOfficeId: officeId,
    },
    {
      title: "بطولة الشطرنج السريعة لطلاب وطالبات الجامعة",
      category: Category.SPORT,
      categories: [Category.SPORT],
      date: new Date("2026-11-04"),
      startTime: "11:00",
      endTime: "15:00",
      place: "صالة الأنشطة والاتحاد الطلابي",
      description:
        "منافسات بطولة الشطرنج بنظام النقاط السويسري لاختيار منتخب الجامعة المشارك في دورة الجامعات المصرية (الشهيد الرفاعي).",
      capacity: 40,
      mode: Participation.INDIVIDUAL,
      registrationOpen: false,
      ownerOfficeId: officeId,
    },
  ];

  for (const item of eventsData) {
    const existing = await prisma.event.findFirst({
      where: { title: item.title },
    });

    if (existing) {
      console.log(`✓ Event already exists: ${item.title}`);
      continue;
    }

    await prisma.event.create({
      data: {
        title: item.title,
        category: item.category,
        categories: item.categories,
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
        place: item.place,
        description: item.description,
        capacity: item.capacity,
        mode: item.mode,
        teamMin: item.teamMin,
        teamMax: item.teamMax,
        registrationOpen: item.registrationOpen,
        regEndDate: item.regEndDate,
        regEndTime: item.regEndTime,
        ownerOfficeId: item.ownerOfficeId,
        ownerCollegeId: item.ownerCollegeId,
        createdById: adminUser.id,
      },
    });
    console.log(`+ Created Event: ${item.title} (${item.date.toISOString().slice(0, 10)})`);
  }

  // 4. Seed News announcements for homepage
  const newsData = [
    {
      title: "فتح باب التقدم لعضوية الأندية والأسر الطلابية للفصل الدراسي الحالي",
      body: "تعلن إدارة رعاية الشباب عن بدء استقبال طلبات الانضمام لعضوية الأسر الطلابية والأندية النوعية بكافة الكليات عبر منصة مُلتقى الإلكترونية.",
      ownerOfficeId: officeId,
    },
    {
      title: "انطلاق تصفيات دوري خماسي كرة القدم بمشاركة 16 فريقاً",
      body: "تستعد الملاعب المفتوحة لاستضافة مباريات دوري كليات الجامعة، مع الالتزام بالزي الرياضي الموحد والتواجد قبل موعد المباريات بنصف ساعة.",
      ownerOfficeId: officeId,
    },
    {
      title: "إطلاق مسابقة الابتكار والذكاء الاصطناعي بجوائز مالية قيمة",
      body: "تدعو كلية الحاسبات والذكاء الاصطناعي الطلاب المتميزين للمشاركة في هاكاثون الأقصر لتطوير مشاريع رقمية تخدم محافظة الأقصر ومجتمع الصعيد.",
      ownerCollegeId: collegeMap.get("الحاسبات والذكاء الاصطناعي"),
    },
  ];

  for (const item of newsData) {
    const existing = await prisma.news.findFirst({
      where: { title: item.title },
    });

    if (existing) {
      console.log(`✓ News already exists: ${item.title}`);
      continue;
    }

    await prisma.news.create({
      data: {
        title: item.title,
        body: item.body,
        ownerOfficeId: item.ownerOfficeId,
        ownerCollegeId: item.ownerCollegeId,
        createdById: adminUser.id,
      },
    });
    console.log(`+ Created News: ${item.title}`);
  }

  console.log("🎉 Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("Error seeding data:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
