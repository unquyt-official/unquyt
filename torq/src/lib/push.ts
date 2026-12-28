import "server-only";

import webpush from "web-push";

import { prisma } from "@/lib/prisma";

let configured: boolean | null = null;
function ready() {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  configured = Boolean(pub && priv);
  if (configured)
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:support@unquyt.app",
      pub!,
      priv!,
    );
  return configured;
}

export const pushPublicKey = () => process.env.VAPID_PUBLIC_KEY || null;

type Payload = { title: string; body?: string | null; url?: string | null; tag?: string };

/** Send a phone notification to each person's subscribed devices. Never throws. */
export async function sendPush(items: { recipientId: string; payload: Payload }[]) {
  if (!items.length || !ready()) return;
  try {
    const ids = [...new Set(items.map((i) => i.recipientId))];
    const subs = await prisma.pushSubscription.findMany({
      where: { profileId: { in: ids } },
    });
    if (!subs.length) return;
    const dead: string[] = [];
    await Promise.all(
      items.flatMap((it) =>
        subs
          .filter((s) => s.profileId === it.recipientId)
          .map((s) =>
            webpush
              .sendNotification(
                { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
                JSON.stringify(it.payload),
                { TTL: 60 * 60 * 12, timeout: 5000 },
              )
              .catch((e: { statusCode?: number }) => {
                if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.id);
              }),
          ),
      ),
    );
    if (dead.length)
      await prisma.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  } catch (e) {
    console.warn("push failed", e);
  }
}
