import { NextResponse, type NextRequest } from "next/server";
import { checkAdminRequest } from "@/lib/server/admin-auth";

/**
 * Guards /admin with HTTP Basic auth. With no ADMIN_USER / ADMIN_PASSWORD set,
 * the admin pages answer 404 as if they did not exist. The admin page repeats
 * this check itself, so it does not depend on this file alone.
 */
export function proxy(request: NextRequest) {
  const result = checkAdminRequest(request.headers.get("authorization"));
  if (result === "ok") return NextResponse.next();
  if (result === "disabled") return new NextResponse("Not Found", { status: 404 });
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="BT Engine Lab admin", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
