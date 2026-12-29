import { ImageResponse } from "next/og";

import { offerLabel } from "@/lib/pricing";
import { todayIST } from "@/lib/membership";
import { OG_SIZE, OgFrame, ogMark, ogWordmark } from "@/lib/og";
import { prisma } from "@/lib/prisma";

export const alt = "Join this gym on UnQuyt";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Preview card for a gym's join page: name, city and the live offer. */
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const today = todayIST();
  const gym = await prisma.gym.findUnique({
    where: { slug },
    select: {
      name: true,
      city: true,
      offers: {
        where: { isActive: true, startsOn: { lte: today }, endsOn: { gte: today } },
        orderBy: { discountValue: "desc" },
        take: 1,
      },
    },
  });
  const offer = gym?.offers[0];
  return new ImageResponse(
    <OgFrame mark={await ogMark()}>
      <div style={{ fontSize: 30, color: "#cdbdf5" }}>Join</div>
      <div
        style={{
          fontSize: 76,
          fontWeight: 800,
          lineHeight: 1.05,
          textTransform: "uppercase",
          marginTop: 8,
        }}
      >
        {gym?.name ?? "Your gym"}
      </div>
      {gym?.city && (
        <div style={{ fontSize: 32, color: "#cdbdf5", marginTop: 12 }}>
          {gym.city}
        </div>
      )}
      {offer && (
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            marginTop: 32,
            padding: "14px 28px",
            borderRadius: 20,
            background: "#8b5cf6",
            fontSize: 34,
            fontWeight: 700,
          }}
        >
          {offerLabel(offer)}
        </div>
      )}
      <div style={{ display: "flex", marginTop: 40, opacity: 0.85 }}>
        {ogWordmark}
      </div>
    </OgFrame>,
    size,
  );
}
