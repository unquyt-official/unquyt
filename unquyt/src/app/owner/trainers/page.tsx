import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Avatar } from "@/components/avatar";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditLink } from "@/components/edit-link";
import { StarsBadge } from "@/components/star-rating";
import { trainerRatings } from "@/lib/ratings";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { TrainerForm } from "./trainer-form";

export const metadata: Metadata = { title: "Trainers · UnQuyt" };

export default async function TrainersPage() {
  const { gymId } = await requireOwner();
  const trainers = await prisma.profile.findMany({
    where: { gymId, role: "TRAINER" },
    orderBy: { fullName: "asc" },
    include: { _count: { select: { clients: true } } },
  });
  const ratings = await trainerRatings(trainers.map((t) => t.id));

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Trainers"
        description="Your coaching team and their clients."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardContent>
            {trainers.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center">
                No trainers yet. Add your first trainer.
              </p>
            ) : (
              <>
              {/* Phones: one card per trainer */}
              <ul className="grid gap-3 md:hidden">
                {trainers.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/owner/trainers/${t.id}`}
                      className="hover:bg-accent/50 flex items-center gap-3 rounded-xl border p-3 transition-colors"
                    >
                      <Avatar name={t.fullName} photo={t} className="size-11" />
                      <span className="grid min-w-0 flex-1 gap-1">
                        <span className="flex items-center gap-2 font-medium">
                          <span className="truncate">{t.fullName}</span>
                          {!t.isActive && <Badge variant="outline">Inactive</Badge>}
                        </span>
                        <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          {t.phone && <span>{t.phone}</span>}
                          <span>
                            {t._count.clients} client{t._count.clients === 1 ? "" : "s"}
                          </span>
                          <span>{t.userId ? "Has login" : "No login"}</span>
                        </span>
                        <StarsBadge
                          avg={ratings.get(t.id)?.avg ?? 0}
                          count={ratings.get(t.id)?.count ?? 0}
                        />
                      </span>
                      <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Table className="hidden md:table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead className="text-right">Clients</TableHead>
                    <TableHead className="text-right">Login</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainers.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <Link
                          href={`/owner/trainers/${t.id}`}
                          className="font-medium hover:underline"
                        >
                          {t.fullName}
                        </Link>
                        {!t.isActive && (
                          <Badge variant="outline" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{t.phone ?? "—"}</TableCell>
                      <TableCell>
                        <StarsBadge
                          avg={ratings.get(t.id)?.avg ?? 0}
                          count={ratings.get(t.id)?.count ?? 0}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {t._count.clients}
                      </TableCell>
                      <TableCell className="text-right">
                        {t.userId ? (
                          <Badge variant="secondary">Yes</Badge>
                        ) : (
                          <Badge variant="outline">No</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <EditLink
                          href={`/owner/trainers/${t.id}`}
                          label={`Edit ${t.fullName}`}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Add a trainer</CardTitle>
          </CardHeader>
          <CardContent>
            <TrainerForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
