import { ZodError, type ZodType, type z } from "zod";
import { Prisma } from "@/generated/prisma/client";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  return Response.json(meta ? { data, meta } : { data }, { status });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  return Response.json({ error: { code, message, details } }, { status });
}

export async function readJson(req: Request): Promise<unknown> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "لازم تبعت البيانات بصيغة JSON");
  }
  const text = await req.text();
  if (text.length > 100_000) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "حجم البيانات كبير جداً");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "BAD_JSON", "صيغة JSON غير صحيحة");
  }
}

export async function parseBody<T extends ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  return schema.parse(await readJson(req));
}

export function toErrorResponse(e: unknown): Response {
  if (e instanceof ApiError) return fail(e.status, e.code, e.message, e.details);

  if (e instanceof ZodError) {
    const details = e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return fail(400, "VALIDATION_ERROR", details[0]?.message ?? "بيانات غير صحيحة", details);
  }

  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return fail(409, "CONFLICT", "القيمة موجودة بالفعل");
    if (e.code === "P2025") return fail(404, "NOT_FOUND", "العنصر غير موجود");
    if (e.code === "P2003") return fail(409, "IN_USE", "العنصر مرتبط ببيانات أخرى");
  }

  console.error(e);
  return fail(500, "INTERNAL", "حصل خطأ في السيرفر");
}

// بيغلّف أي route: لو حصل خطأ يتحول لرد JSON مرتب بدل ما السيرفر يقع
export function handle<C = unknown>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}

export type IdCtx = { params: Promise<{ id: string }> };

export const qs = (req: Request) => new URL(req.url).searchParams;

export function intParam(v: string | null, def: number, min: number, max: number) {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== "" ? Math.min(max, Math.max(min, Math.trunc(n))) : def;
}
