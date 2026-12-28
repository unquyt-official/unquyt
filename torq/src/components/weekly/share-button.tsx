"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Share text through the phone's share sheet, else open WhatsApp. */
export function ShareButton({
  text,
  label = "Share",
  variant = "default",
}: {
  text: string;
  label?: string;
  variant?: "default" | "outline";
}) {
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const w = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    if (!w) {
      await navigator.clipboard?.writeText(text).catch(() => {});
      toast.success("Copied. Paste it anywhere to share.");
    }
  }
  return (
    <Button type="button" variant={variant} onClick={share}>
      <Share2 /> {label}
    </Button>
  );
}
