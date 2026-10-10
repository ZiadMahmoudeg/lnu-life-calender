import { prisma } from "@/lib/db";
import { handle, ok, parseBody } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { contactSchema } from "@/lib/validators";

export const POST = handle(async (req) => {
  rateLimit(req, "contact", 5, 10 * 60_000);
  const input = await parseBody(req, contactSchema);
  if (input.website) return ok({ sent: true }, 201); // honeypot

  await prisma.contactMessage.create({
    data: { name: input.name, email: input.email, phone: input.phone || null, message: input.message },
  });
  return ok({ sent: true }, 201);
});
