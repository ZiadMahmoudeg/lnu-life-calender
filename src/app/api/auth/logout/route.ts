import { handle, ok } from "@/lib/http";
import { clearSessionCookie } from "@/lib/session";

export const POST = handle(async () => {
  const res = ok({ loggedOut: true });
  res.headers.append("Set-Cookie", clearSessionCookie());
  return res;
});
