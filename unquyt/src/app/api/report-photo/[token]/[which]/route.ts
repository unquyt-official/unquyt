import { NextResponse, type NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { tokenHasPhotos } from "@/lib/report";

/** Before/after photo for a shared progress report (only when the member chose to include photos). */
export async function GET(
  _req: NextRequest,
  { params }: RouteContext<"/api/report-photo/[token]/[which]">,
) {
  const { token, which } = await params;
  if (!tokenHasPhotos(token) || !["first", "last"].includes(which))
    return new NextResponse(null, { status: 404 });
  const member = await prisma.profile.findUnique({
    where: { progressShareToken: token },
    select: { id: true },
  });
  if (!member) return new NextResponse(null, { status: 404 });
  const photo = await prisma.progressPhoto.findFirst({
    where: { memberId: member.id },
    orderBy:
      which === "first"
        ? [{ date: "asc" }, { createdAt: "asc" }]
        : [{ date: "desc" }, { createdAt: "desc" }],
  });
  if (!photo) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      // The link can be revoked, so don't let shared caches keep it.
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
