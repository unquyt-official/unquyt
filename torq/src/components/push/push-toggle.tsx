"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { removePushSubscription, savePushSubscription } from "./actions";

type State = "loading" | "unsupported" | "denied" | "off" | "on";

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Turn phone notifications on or off for this device. */
export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        if (alive) setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (alive) setState("denied");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (alive) setState(sub ? "on" : "off");
    })().catch(() => alive && setState("unsupported"));
    return () => {
      alive = false;
    };
  }, []);

  const enable = () =>
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setState(perm === "denied" ? "denied" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(publicKey),
          }));
        const r = await savePushSubscription(sub.toJSON());
        if (!r.ok) throw new Error(r.error);
        setState("on");
        toast.success("Notifications are on for this device.");
      } catch (e) {
        toast.error((e as Error).message || "Couldn't turn on notifications.");
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe().catch(() => {});
      }
      setState("off");
      toast.success("Notifications are off for this device.");
    });

  if (state === "loading") return <p className="text-muted-foreground text-sm">Checking this device…</p>;
  if (state === "unsupported")
    return (
      <p className="text-muted-foreground text-sm">
        This browser can&apos;t show notifications. On iPhone, first add UnQuyt to your Home Screen (Share → Add to Home Screen), then open it from there.
      </p>
    );
  if (state === "denied")
    return (
      <p className="text-muted-foreground text-sm">
        Notifications are blocked for UnQuyt. Allow them in your browser&apos;s site settings, then reload.
      </p>
    );
  return state === "on" ? (
    <Button variant="outline" loading={pending} onClick={disable} className="w-fit">
      <BellOff /> Turn off on this device
    </Button>
  ) : (
    <Button loading={pending} onClick={enable} className="w-fit">
      <Bell /> Turn on notifications
    </Button>
  );
}
