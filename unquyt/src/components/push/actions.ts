"use server";

import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendPush } from "@/lib/push";

const sub = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export async function savePushSubscription(input: unknown) {
  const me = await requireProfile(["OWNER", "TRAINER", "MEMBER"]);
  const p = sub.safeParse(input);
  if (!p.success) return { ok: false as const, error: "This browser's notification details weren't valid." };
  const { endpoint, keys } = p.data;
  // A device belongs to whoever subscribed last on it.
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, profileId: me.id },
    update: { p256dh: keys.p256dh, auth: keys.auth, profileId: me.id },
  });
  if ((await prisma.pushSubscription.count({ where: { profileId: me.id } })) > 5) {
    const old = await prisma.pushSubscription.findMany({
      where: { profileId: me.id },
      orderBy: { createdAt: "desc" },
      skip: 5,
      select: { id: true },
    });
    await prisma.pushSubscription.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
  await sendPush([
    {
      recipientId: me.id,
      payload: { title: "Notifications are on ✅", body: "You'll get UnQuyt reminders on this device.", url: "/dashboard" },
    },
  ]);
  return { ok: true as const };
}

export async function removePushSubscription(endpoint: string) {
  const me = await requireProfile(["OWNER", "TRAINER", "MEMBER"]);
  if (typeof endpoint !== "string") return { ok: true as const };
  await prisma.pushSubscription.deleteMany({ where: { endpoint, profileId: me.id } });
  return { ok: true as const };
}
