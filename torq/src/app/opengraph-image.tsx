import { ImageResponse } from "next/og";

import { OG_SIZE, OgFrame, ogMark, ogWordmark } from "@/lib/og";

export const alt = "UnQuyt: gym management and AI coaching";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Preview card when someone shares an UnQuyt link. */
export default async function Image() {
  return new ImageResponse(
    <OgFrame mark={await ogMark()}>
      {ogWordmark}
      <div
        style={{
          fontSize: 68,
          fontWeight: 800,
          lineHeight: 1.05,
          marginTop: 24,
          textTransform: "uppercase",
        }}
      >
        Run your gym. Power your members.
      </div>
      <div style={{ fontSize: 30, color: "#cdbdf5", marginTop: 28 }}>
        Members, workouts, meal plans, check-in and fees, with an AI coach.
      </div>
    </OgFrame>,
    size,
  );
}
