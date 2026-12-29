import "server-only";

import { randomBytes } from "node:crypto";

import { MEASURE_FIELDS } from "@/lib/measurements";
import { prisma } from "@/lib/prisma";

/** Share tokens start with "p" when photos are included, "m" when not. */
export const newShareToken = (withPhotos: boolean) =>
  `${withPhotos ? "p" : "m"}${randomBytes(18).toString("base64url")}`;
export const tokenHasPhotos = (t: string) => t.startsWith("p");

export type ReportData = Awaited<ReturnType<typeof reportData>>;

/** Everything a progress report shows: start vs now. */
export async function reportData(memberId: string) {
  const [member, rows, weights, photos] = await Promise.all([
    prisma.profile.findUniqueOrThrow({
      where: { id: memberId },
      select: {
        id: true,
        fullName: true,
        goal: true,
        createdAt: true,
        gym: { select: { name: true, city: true } },
        trainer: { select: { fullName: true } },
      },
    }),
    prisma.bodyMeasurement.findMany({ where: { memberId }, orderBy: { date: "asc" } }),
    prisma.dailyLog.findMany({
      where: { memberId, weightKg: { not: null } },
      orderBy: { date: "asc" },
      select: { date: true, weightKg: true },
    }),
    prisma.progressPhoto.findMany({
      where: { memberId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: { id: true, date: true },
    }),
  ]);
  const measures = MEASURE_FIELDS.map(([key, label]) => {
    const vals = rows.filter((r) => r[key] != null);
    if (vals.length < 1) return null;
    const first = vals[0][key]!;
    const last = vals[vals.length - 1][key]!;
    return { label, first, last, change: +(last - first).toFixed(1) };
  }).filter((x) => x !== null);
  const w0 = weights[0];
  const w1 = weights[weights.length - 1];
  return {
    member,
    measures,
    weight:
      w0 && w1
        ? {
            first: w0.weightKg!,
            last: w1.weightKg!,
            change: +(w1.weightKg! - w0.weightKg!).toFixed(1),
            from: w0.date,
            to: w1.date,
          }
        : null,
    firstPhoto: photos[0] ?? null,
    lastPhoto: photos.length > 1 ? photos[photos.length - 1] : null,
    since: rows[0]?.date ?? w0?.date ?? photos[0]?.date ?? null,
  };
}
