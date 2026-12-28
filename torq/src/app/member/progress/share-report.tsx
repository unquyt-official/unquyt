"use client";

import { useState, useTransition } from "react";
import { Copy, Link2Off } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ShareButton } from "@/components/weekly/share-button";
import { createShareLink, revokeShareLink } from "./share-actions";

export function ShareReport({ token, origin }: { token: string | null; origin: string }) {
  const [pending, start] = useTransition();
  const [photos, setPhotos] = useState(token ? token.startsWith("p") : false);
  const url = token ? `${origin}/report/${token}` : null;

  const create = () =>
    start(async () => {
      const r = await createShareLink(photos);
      if (r.ok) toast.success("Your report link is ready.");
    });
  const revoke = () =>
    start(async () => {
      await revokeShareLink();
      toast.success("Link turned off. Anyone with it can no longer see your report.");
    });

  return (
    <div className="grid gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={photos}
          onChange={(e) => setPhotos(e.target.checked)}
          className="accent-primary size-4"
        />
        Include my first and latest progress photo
      </label>
      {url ? (
        <>
          <div className="bg-muted flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <span className="truncate">{url}</span>
            <button
              type="button"
              aria-label="Copy link"
              className="text-primary ml-auto shrink-0"
              onClick={() => navigator.clipboard?.writeText(url).then(() => toast.success("Link copied."))}
            >
              <Copy className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareButton text={`My progress so far 💪 ${url}`} label="Share" />
            <Button variant="outline" loading={pending} onClick={create}>
              Make a new link
            </Button>
            <Button variant="ghost" disabled={pending} onClick={revoke}>
              <Link2Off /> Turn off link
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">
            A new link replaces the old one. Ticking or unticking photos needs a new link.
          </p>
        </>
      ) : (
        <Button loading={pending} onClick={create} className="w-fit">
          Create my report link
        </Button>
      )}
    </div>
  );
}
