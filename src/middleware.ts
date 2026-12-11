import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Fast gate only: unauthenticated visitors go to /login.
// The real check (user still active, permissions) happens on the server in getCurrentUser()/requirePermission().
export async function middleware(req: NextRequest) {
  const token = req.cookies.get("khayal_session")?.value;
  let ok = false;
  if (token && process.env.AUTH_SECRET) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET));
      ok = true;
    } catch {}
  }
  if (!ok) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api/cron|_next|brand|favicon.ico).*)"],
};
