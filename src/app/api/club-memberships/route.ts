import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError, handle, ok, parseBody } from "@/lib/http";
import { isValidEgyptianNationalId, studentIdSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";
import { RegStatus } from "@/generated/prisma/enums";

export const dynamic = "force-dynamic";

const membershipSchema = z.object({
  groupId:    z.string().min(1, "اختر النادي"),
  fullName:   z.string().trim().min(1, "اكتب الاسم").max(150)
               .refine((v) => v.split(/\s+/).filter(Boolean).length >= 4, "الاسم يجب أن يكون رباعياً على الأقل"),
  phone:      z.string().trim().regex(/^01[0125]\d{8}$/, "رقم الهاتف غير صحيح (11 رقماً يبدأ بـ 01)"),
  whatsapp:   z.string().trim().regex(/^01[0125]\d{8}$/, "رقم الواتساب غير صحيح (11 رقماً يبدأ بـ 01)"),
  nationalId: z.string().trim().refine(isValidEgyptianNationalId, "الرقم القومي غير صحيح (14 رقماً مصرياً صالحاً)"),
  studentId:  studentIdSchema,
  college:    z.string().trim().min(1, "اختر الكلية").max(100),
  department: z.string().trim().min(1, "اكتب القسم أو البرنامج").max(100),
  website:    z.string().max(200).optional(), // honeypot
});

export const POST = handle(async (req) => {
  rateLimit(req, "club-membership", 5, 10 * 60_000);
  const data = await parseBody(req, membershipSchema);

  // Honeypot check
  if (data.website) {
    return ok({ message: "تم استلام طلب عضويتك بنجاح" });
  }

  // التأكد من وجود النادي وأنه من نوع CLUB (النادي غير الأسرة)
  const group = await prisma.group.findUnique({ where: { id: data.groupId } });
  if (!group) {
    throw new ApiError(404, "NOT_FOUND", "النادي المطلوب غير موجود");
  }
  if (group.type !== "CLUB") {
    throw new ApiError(400, "NOT_A_CLUB", "هذا الكيان أسرة طلابية وليس نادياً. العضوية مخصصة للأندية الطلابية المعتمدة فقط.");
  }

  // التحقق من عدم تسجيل نفس الطالب برقم قومي أو كود جامعي في نفس النادي
  const existing = await prisma.clubMembership.findFirst({
    where: {
      groupId: data.groupId,
      OR: [
        { nationalId: data.nationalId },
        { studentId: data.studentId },
      ],
    },
  });
  if (existing) {
    throw new ApiError(409, "ALREADY_REGISTERED", "أنت مسجل بالفعل في هذا النادي مسبقاً");
  }

  const membership = await prisma.clubMembership.create({
    data: {
      groupId:    data.groupId,
      fullName:   data.fullName,
      phone:      data.phone,
      whatsapp:   data.whatsapp,
      nationalId: data.nationalId,
      studentId:  data.studentId,
      college:    data.college,
      department: data.department,
      role:       "SUPERVISOR",
      status:     RegStatus.NEW,
    },
  });

  return ok({
    id: membership.id,
    clubName: group.name,
    message: `تم استلام طلب عضويتك في نادي ${group.name} بنجاح ✓ سيتم مراجعة الطلب والتواصل معك.`,
  }, 201);
});
