import { PauseCircle } from "lucide-react";

import { FreezeList } from "@/components/freeze/freeze-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { activeFreeze, pausableMembership } from "@/lib/freeze";
import { FREEZE_MAX_DAYS, FREEZE_MIN_DAYS } from "@/lib/freeze-shared";
import { formatDate, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { FreezeForm, WithdrawFreeze } from "./freeze-form";

/** Members pause their membership while travelling; the gym approves. */
export async function FreezeCard({ memberId }: { memberId: string }) {
  const [ms, freezes, now] = await Promise.all([
    pausableMembership(memberId),
    prisma.membershipFreeze.findMany({
      where: { memberId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    activeFreeze(memberId),
  ]);
  const waiting = freezes.some((f) => f.status === "REQUESTED");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PauseCircle className="text-primary size-5" /> Pause membership
        </CardTitle>
        <CardDescription>
          Travelling or unwell? Pause for {FREEZE_MIN_DAYS}–{FREEZE_MAX_DAYS}{" "}
          days and your membership end date moves out by the same days.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {now && (
          <p className="bg-primary/10 rounded-lg p-3 text-sm">
            Your membership is paused until <b>{formatDate(now.endDate)}</b>.
          </p>
        )}
        {ms ? (
          <p className="text-muted-foreground text-sm">
            {ms.plan.name} · ends {formatDate(ms.endDate)}
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            You need an active membership to pause it.
          </p>
        )}
        {ms && !waiting && <FreezeForm today={toDateInput(todayIST())} />}
        <FreezeList
          freezes={freezes}
          actions={(f) => f.status === "REQUESTED" && <WithdrawFreeze id={f.id} />}
        />
      </CardContent>
    </Card>
  );
}
