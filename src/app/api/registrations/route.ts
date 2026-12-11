import { handle, ok, parseBody } from "@/lib/http";
import { revalidatePublicData } from "@/lib/cached-data";
import { rateLimit } from "@/lib/rate-limit";
import { createRegistration } from "@/lib/registration";
import { registrationSchema } from "@/lib/validators";

export const POST = handle(async (req) => {
  rateLimit(req, "register", 10, 10 * 60_000);
  const input = await parseBody(req, registrationSchema);

  // honeypot: البوتات بتملا الحقل المخفي. بنرد برد شكله ناجح من غير ما نحفظ حاجة.
  if (input.website) return ok({ code: "REQ-0000000" }, 201);

  const reg = await createRegistration(input);
  revalidatePublicData("events");
  return ok(
    {
      code: reg.code,
      eventId: reg.eventId,
      eventTitle: reg.event.title,
      mode: reg.mode,
      status: reg.status,
      participants: 1 + reg.members.length,
      createdAt: reg.createdAt.toISOString(),
    },
    201,
  );
});
