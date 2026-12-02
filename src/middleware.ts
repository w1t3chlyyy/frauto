import { NextResponse, NextRequest } from "next/server";
export function middleware(req: NextRequest) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return NextResponse.next();
  const a = req.headers.get("authorization") || "";
  let ok = false;
  try { ok = a.startsWith("Basic ") && atob(a.slice(6)).split(":").slice(1).join(":") === pw; } catch {}
  if (ok) return NextResponse.next();
  return new NextResponse("Нужен пароль", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Autopost"' } });
}
export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
