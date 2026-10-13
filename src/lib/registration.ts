import { randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { nowCairoTime, todayCairo, toISODate } from "@/lib/dates";
import type { RegStatus } from "@/generated/prisma/enums";
import type { RegistrationInput } from "@/lib/validators";

// بيسجل طلب مشاركة. كل القواعد هنا في السيرفر، والفرونت بيعرض الرسالة بس.
export async function createRegistration(input: RegistrationInput) {
  const college = await prisma.college.findUnique({ where: { name: input.college } });
  if (!college) throw new ApiError(400, "BAD_COLLEGE", "الكلية غير موجودة");

  try {
    return await prisma.$transaction(async (tx) => {
      // قفل صف الحدث: لو طالبين سجلوا في نفس اللحظة، التسجيلين بيتنفذوا واحد ورا التاني
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${input.eventId} FOR UPDATE`;
      const ev = await tx.event.findUnique({
        where: { id: input.eventId },
        include: { _count: { select: { seats: true } } },
      });
      if (!ev) throw new ApiError(404, "EVENT_NOT_FOUND", "الحدث غير موجود");
      if (toISODate(ev.date) < todayCairo()) throw new ApiError(409, "EVENT_PAST", "انتهى موعد الحدث");
      if (ev.regEndDate) {
        const deadline = toISODate(ev.regEndDate);
        const nowDay = todayCairo();
        if (deadline < nowDay) {
          throw new ApiError(409, "REGISTRATION_ENDED", "انتهت فترة التسجيل في هذا الحدث");
        }
        if (deadline === nowDay && ev.regEndTime) {
          if (nowCairoTime() > ev.regEndTime) {
            throw new ApiError(409, "REGISTRATION_ENDED", "انتهت فترة التسجيل في هذا الحدث");
          }
        }
      }
      if (!ev.registrationOpen) throw new ApiError(409, "EVENT_CLOSED", "التسجيل مغلق في هذا الحدث");

      // نوع المشاركة: الأدمن هو اللي حدده على مستوى الحدث
      let mode: "INDIVIDUAL" | "TEAM";
      if (ev.mode === "BOTH") {
        mode = input.mode ?? "INDIVIDUAL";
      } else {
        mode = ev.mode;
        if (input.mode && input.mode !== ev.mode) {
          throw new ApiError(409, "MODE_NOT_ALLOWED", ev.mode === "TEAM" ? "هذا الحدث بفريق فقط" : "هذا الحدث فردي فقط");
        }
      }

      const members = mode === "TEAM" ? (input.members ?? []) : [];
      if (mode === "TEAM") {
        if (!input.teamName) throw new ApiError(400, "TEAM_NAME_REQUIRED", "اكتب اسم الفريق");
        const size = 1 + members.length;
        if (size < (ev.teamMin ?? 2) || size > (ev.teamMax ?? 2)) {
          throw new ApiError(400, "TEAM_SIZE", `عدد أعضاء الفريق بمن فيهم أنت لازم يكون من ${ev.teamMin} إلى ${ev.teamMax}`);
        }
      }

      const ids = [input.studentId, ...members.map((m) => m.studentId)];
      if (new Set(ids).size !== ids.length) {
        throw new ApiError(400, "DUPLICATE_IN_REQUEST", "الأرقام الجامعية مكررة داخل الطلب");
      }

      const left = ev.capacity - ev._count.seats;
      if (ids.length > left) {
        throw new ApiError(409, "EVENT_FULL", left < 1 ? "اكتمل العدد" : `المقاعد المتبقية ${left} فقط`);
      }

      const taken = await tx.seat.findMany({
        where: { eventId: ev.id, studentId: { in: ids } },
        select: { studentId: true },
      });
      if (taken.length) {
        throw new ApiError(
          409,
          "DUPLICATE_PARTICIPANT",
          `الرقم الجامعي ${taken.map((t) => t.studentId).join("، ")} مسجل بالفعل في هذا الحدث`,
          { studentIds: taken.map((t) => t.studentId) },
        );
      }

      let code = "";
      for (let i = 0; i < 5; i++) {
        code = `REQ-${randomInt(1_000_000, 10_000_000)}`;
        if (!(await tx.registration.findUnique({ where: { code } }))) break;
      }

      return tx.registration.create({
        data: {
          code,
          eventId: ev.id,
          mode,
          name: input.name,
          studentId: input.studentId,
          nationalId: input.nationalId,
          email: input.email,
          phone: input.phone,
          college: input.college,
          year: input.year,
          teamName: mode === "TEAM" ? input.teamName : null,
          note: input.note || null,
          // Seat بيمنع تكرار نفس الرقم الجامعي في نفس الحدث على مستوى قاعدة البيانات نفسها
          members: { create: members.map((m) => ({ name: m.name, studentId: m.studentId })) },
          seats: { create: ids.map((studentId) => ({ eventId: ev.id, studentId })) },
        },
        include: { event: { select: { title: true } }, members: true },
      });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError(409, "DUPLICATE_PARTICIPANT", "رقم جامعي مسجل بالفعل في هذا الحدث");
    }
    throw e;
  }
}

// تغيير حالة الطلب. الرفض بيحرر المقاعد، وإرجاع طلب مرفوض بيحجزها تاني (لو لسه متاحة).
export async function setRegistrationStatus(id: string, status: RegStatus) {
  return prisma.$transaction(async (tx) => {
    const reg = await tx.registration.findUnique({ where: { id }, include: { members: true } });
    if (!reg) throw new ApiError(404, "NOT_FOUND", "الطلب غير موجود");
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${reg.eventId} FOR UPDATE`;

    if (status === "REJECTED") {
      await tx.seat.deleteMany({ where: { registrationId: id } });
    } else if (reg.status === "REJECTED") {
      const ev = await tx.event.findUniqueOrThrow({
        where: { id: reg.eventId },
        include: { _count: { select: { seats: true } } },
      });
      const ids = [reg.studentId, ...reg.members.map((m) => m.studentId)];
      if (ids.length > ev.capacity - ev._count.seats) {
        throw new ApiError(409, "EVENT_FULL", "لا توجد مقاعد كافية لاسترجاع هذا الطلب");
      }
      const clash = await tx.seat.findMany({ where: { eventId: reg.eventId, studentId: { in: ids } }, select: { studentId: true } });
      if (clash.length) {
        throw new ApiError(409, "DUPLICATE_PARTICIPANT", "أحد الأرقام الجامعية مسجل في طلب آخر لنفس الحدث");
      }
      await tx.seat.createMany({ data: ids.map((studentId) => ({ eventId: reg.eventId, registrationId: id, studentId })) });
    }
    return tx.registration.update({ where: { id }, data: { status }, include: { members: true } });
  });
}
