import type { MembershipFreeze } from "@prisma/client";

import { Badge } from "@/components/ui/badge";
import { freezeDays } from "@/lib/freeze-shared";
import { formatDate } from "@/lib/labels";

const STATUS: Record<MembershipFreeze["status"], string> = {
  REQUESTED: "Waiting for the gym",
  APPROVED: "Approved",
  REJECTED: "Declined",
  CANCELLED: "Cancelled",
};

/** Pauses with their dates and status; `actions` renders buttons per row. */
export function FreezeList({
  freezes,
  actions,
}: {
  freezes: MembershipFreeze[];
  actions?: (f: MembershipFreeze) => React.ReactNode;
}) {
  if (!freezes.length) return null;
  return (
    <ul className="divide-y text-sm">
      {freezes.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
          <span className="grid flex-1 gap-0.5">
            <span className="font-medium">
              {formatDate(f.startDate)} → {formatDate(f.endDate)}{" "}
              <span className="text-muted-foreground font-normal">
                ({freezeDays(f)} days)
              </span>
            </span>
            {f.reason && (
              <span className="text-muted-foreground text-xs">{f.reason}</span>
            )}
          </span>
          <Badge variant={f.status === "APPROVED" ? "default" : f.status === "REQUESTED" ? "secondary" : "outline"}>
            {STATUS[f.status]}
          </Badge>
          {actions?.(f)}
        </li>
      ))}
    </ul>
  );
}
