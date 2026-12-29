import { Clock } from "lucide-react";

import { ConfirmDelete } from "@/components/confirm-delete";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { deleteBatch } from "./actions";
import { BatchForm } from "./batch-form";

/** Morning/evening batches and how many active members are in each. */
export async function BatchCard({ gymId }: { gymId: string }) {
  const batches = await prisma.batch.findMany({
    where: { gymId },
    orderBy: { startTime: "asc" },
    include: {
      _count: { select: { members: { where: { isActive: true } } } },
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="text-primary size-5" /> Batch timings
        </CardTitle>
        <CardDescription>
          Pick a batch for each member on their page to see how full each slot is.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {batches.length > 0 && (
          <ul className="divide-y">
            {batches.map((b) => {
              const full = b.capacity ? b._count.members >= b.capacity : false;
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <p className="font-medium">{b.name}</p>
                    <p className={full ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
                      {b.startTime}–{b.endTime} · {b._count.members}
                      {b.capacity ? ` / ${b.capacity}` : ""} members
                      {full && " · full"}
                    </p>
                  </div>
                  <ConfirmDelete
                    id={b.id}
                    action={deleteBatch}
                    title={`Delete the ${b.name} batch?`}
                    description="Members in it will have no batch. Nothing else changes."
                  />
                </li>
              );
            })}
          </ul>
        )}
        <BatchForm />
      </CardContent>
    </Card>
  );
}
