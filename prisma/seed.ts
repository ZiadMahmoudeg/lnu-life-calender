import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { Page, Role } from "../src/generated/prisma/enums";

const ALL_PAGES = Object.values(Page);
const ADMIN_PAGES = [Page.DASH, Page.EVENTS, Page.NEWS, Page.CLUBS, Page.FAMILIES, Page.REQUESTS];

const OFFICES = ["مكتب رعاية الشباب", "مكتب الأنشطة الرياضية", "مكتب خدمة المجتمع"];

const COLLEGES: Record<string, string[]> = {
  "الحاسبات والذكاء الاصطناعي": ["علوم الحاسب", "الذكاء الاصطناعي", "نظم المعلومات"],
  "الهندسة": ["الهندسة المدنية", "الميكاترونكس"],
  "السياحة والآثار": ["الآثار", "الإرشاد السياحي"],
  "الفنون والتصميم": ["التصميم الجرافيكي"],
  "اللغات": [],
  "العلوم الإنسانية": [],
};

type ScopeName = { office: string } | { college: string } | { college: string; program: string };

type UserSeed = {
  username: string;
  title: string;
  name: string;
  password: string;
  role: Role;
  pages: Page[];
  scopes?: ScopeName[];
};

async function createUserIfMissing(prisma: PrismaClient, u: UserSeed) {
  const exists = await prisma.user.findUnique({ where: { username: u.username } });
  if (exists) return exists;

  const scopes: { officeId?: string; collegeId?: string; programId?: string }[] = [];
  for (const s of u.scopes ?? []) {
    if ("office" in s) {
      const o = await prisma.office.findUniqueOrThrow({ where: { name: s.office } });
      scopes.push({ officeId: o.id });
    } else if ("program" in s) {
      const c = await prisma.college.findUniqueOrThrow({ where: { name: s.college } });
      const p = await prisma.program.findUniqueOrThrow({
        where: { collegeId_name: { collegeId: c.id, name: s.program } },
      });
      scopes.push({ programId: p.id });
    } else {
      const c = await prisma.college.findUniqueOrThrow({ where: { name: s.college } });
      scopes.push({ collegeId: c.id });
    }
  }

  return prisma.user.create({
    data: {
      username: u.username,
      title: u.title,
      name: u.name,
      passwordHash: await bcrypt.hash(u.password, 10),
      role: u.role,
      pages: u.pages,
      scopes: { create: scopes },
    },
  });
}

export async function seedDatabase(
  prisma: PrismaClient,
  opts: { leaderUsername: string; leaderPassword: string; demo: boolean },
) {
  for (const name of OFFICES) {
    await prisma.office.upsert({ where: { name }, update: {}, create: { name } });
  }

  for (const [name, programs] of Object.entries(COLLEGES)) {
    const college = await prisma.college.upsert({ where: { name }, update: {}, create: { name } });
    for (const p of programs) {
      await prisma.program.upsert({
        where: { collegeId_name: { collegeId: college.id, name: p } },
        update: {},
        create: { collegeId: college.id, name: p },
      });
    }
  }

  await createUserIfMissing(prisma, {
    username: opts.leaderUsername,
    title: "د.",
    name: "أحمد علي",
    password: opts.leaderPassword,
    role: Role.LEADER,
    pages: ALL_PAGES,
  });

  if (!opts.demo) return;

  const demoPassword = "Demo12345";
  await createUserIfMissing(prisma, {
    username: "leader2",
    title: "د.",
    name: "هدى كمال",
    password: demoPassword,
    role: Role.LEADER2,
    pages: ALL_PAGES.filter((p) => p !== Page.USERS),
  });
  await createUserIfMissing(prisma, {
    username: "office1",
    title: "أ.",
    name: "كريم فتحي",
    password: demoPassword,
    role: Role.ADMIN,
    pages: ADMIN_PAGES,
    scopes: [{ office: "مكتب رعاية الشباب" }],
  });
  await createUserIfMissing(prisma, {
    username: "prog1",
    title: "م.",
    name: "سارة حسن",
    password: demoPassword,
    role: Role.ADMIN,
    pages: ADMIN_PAGES,
    scopes: [{ college: "الحاسبات والذكاء الاصطناعي", program: "علوم الحاسب" }],
  });
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const leaderPassword = process.env.SEED_LEADER_PASSWORD ?? "Admin12345";
  if (leaderPassword.length < 8) throw new Error("SEED_LEADER_PASSWORD لازم يكون 8 حروف على الأقل");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await seedDatabase(prisma, {
      leaderUsername: (process.env.SEED_LEADER_USERNAME ?? "leader").toLowerCase(),
      leaderPassword,
      demo: process.env.SEED_DEMO !== "false",
    });
    console.log("✅ Seed done");
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/seed.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}