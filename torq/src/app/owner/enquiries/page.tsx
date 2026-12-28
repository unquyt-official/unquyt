import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Inbox, Phone, UserCheck, Users } from "lucide-react";

import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { deleteEnquiry } from "./actions";
import { ENQUIRY_SOURCES } from "./sources";
import { EnquiryRowActions } from "./enquiry-actions";
import { EnquiryForm } from "./enquiry-form";

export const metadata: Metadata = { title: "Enquiries · UnQuyt" };

const STATUS = {
  NEW: "New",
  FOLLOW_UP: "Follow up",
  JOINED: "Joined",
  LOST: "Not interested",
} as const;

export default async function EnquiriesPage() {
  const { gymId } = await requireOwner();
  const today = todayIST();
  const since = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const [rows, monthTotal, monthJoined] = await Promise.all([
    prisma.enquiry.findMany({
      where: { gymId },
      orderBy: [{ followUpOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.enquiry.count({ where: { gymId, createdAt: { gte: since } } }),
    prisma.enquiry.count({ where: { gymId, createdAt: { gte: since }, status: "JOINED" } }),
  ]);
  const memberIds = rows.flatMap((r) => (r.memberId ? [r.memberId] : []));
  const members = new Map(
    (memberIds.length
      ? await prisma.profile.findMany({
          where: { id: { in: memberIds }, gymId },
          select: { id: true, fullName: true },
        })
      : []
    ).map((m) => [m.id, m]),
  );
  const open = rows.filter((r) => r.status === "NEW" || r.status === "FOLLOW_UP");
  const due = open.filter((r) => r.followUpOn && r.followUpOn <= today);
  const closed = rows.filter((r) => r.status === "JOINED" || r.status === "LOST").slice(0, 40);
  const sources = Object.entries(ENQUIRY_SOURCES).map(([value, label]) => ({ value, label }));

  const row = (r: (typeof rows)[number]) => (
    <li key={r.id} className="grid gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {r.name}{" "}
            <Badge variant={r.status === "JOINED" ? "default" : "outline"} className="ml-1">
              {STATUS[r.status]}
            </Badge>
          </p>
          <p className="text-muted-foreground text-xs">
            {ENQUIRY_SOURCES[r.source as keyof typeof ENQUIRY_SOURCES] ?? r.source} ·{" "}
            {formatDate(r.createdAt)}
            {r.interest && ` · ${r.interest}`}
            {r.followUpOn && r.status === "FOLLOW_UP" && (
              <span className={r.followUpOn <= today ? "text-destructive font-medium" : ""}>
                {" "}· follow up {formatDate(r.followUpOn)}
              </span>
            )}
          </p>
          {r.notes && <p className="text-sm">{r.notes}</p>}
          {r.memberId && members.get(r.memberId) && (
            <Link href={`/owner/members/${r.memberId}`} className="text-primary text-sm underline-offset-4 hover:underline">
              Member: {members.get(r.memberId)!.fullName}
            </Link>
          )}
        </div>
        <a href={`tel:${r.phone}`} className="text-primary flex items-center gap-1 text-sm">
          <Phone className="size-4" /> {r.phone}
        </a>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <EnquiryRowActions id={r.id} name={r.name} phone={r.phone} status={r.status} />
        <ConfirmDelete id={r.id} action={deleteEnquiry} title={`Delete ${r.name}'s enquiry?`} description="This can't be undone." />
      </div>
    </li>
  );

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Enquiries"
        description="Walk-ins and calls from people thinking of joining. Follow up, then turn them into members."
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={CalendarClock} featured label="Follow-ups due" value={due.length} />
        <StatCard icon={Inbox} label="Open enquiries" value={open.length} />
        <StatCard icon={Users} label="This month" value={monthTotal} />
        <StatCard
          icon={UserCheck}
          label="Joined this month"
          value={monthJoined}
          hint={monthTotal ? `${Math.round((monthJoined / monthTotal) * 100)}% converted` : undefined}
        />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Open</CardTitle>
              <CardDescription>Due follow-ups are shown first, in red.</CardDescription>
            </CardHeader>
            <CardContent>
              {open.length ? (
                <ul className="divide-y">{open.map(row)}</ul>
              ) : (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  No open enquiries. Add one when someone walks in or calls.
                </p>
              )}
            </CardContent>
          </Card>
          {closed.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Closed</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">{closed.map(row)}</ul>
              </CardContent>
            </Card>
          )}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>New enquiry</CardTitle>
          </CardHeader>
          <CardContent>
            <EnquiryForm sources={sources} today={toDateInput(today)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
