import { PauseCircle } from "lucide-react";

import { FreezeList } from "@/components/freeze/freeze-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { pausableMembership } from "@/lib/freeze";
import { toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { AddFreezeForm, CancelFreeze, DecideFreeze } from "./freeze-controls";

/** Pause requests and pauses for one member (owner view). */
export async function FreezePanel({ memberId }: { memberId: string }) {
  const today = todayIST();
  const [ms, freezes] = await Promise.all([
    pausableMembership(memberId),
    prisma.membershipFreeze.findMany({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  if (!ms && !freezes.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PauseCircle className="text-primary size-5" /> Pauses
        </CardTitle>
        <CardDescription>
          A pause moves the membership end date out by the paused days.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <FreezeList
          freezes={freezes}
          actions={(f) =>
            f.status === "REQUESTED" ? (
              <DecideFreeze id={f.id} />
            ) : f.status === "APPROVED" && f.startDate > today ? (
              <CancelFreeze id={f.id} />
            ) : null
          }
        />
        {ms && <AddFreezeForm memberId={memberId} today={toDateInput(today)} />}
      </CardContent>
    </Card>
  );
}
