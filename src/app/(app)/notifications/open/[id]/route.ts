import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/services/auth.service";
import { openNotification } from "@/services/notification.service";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const { id } = await params;
  const n = await openNotification(user.id, id);
  // Only follow internal links.
  const target = n?.link && n.link.startsWith("/") && !n.link.startsWith("//") ? n.link : "/notifications";
  return NextResponse.redirect(new URL(target, req.url));
}
