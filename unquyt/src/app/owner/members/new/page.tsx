import type { Metadata } from "next";
import { Suspense } from "react";

import { UnQuytLoader } from "@/components/progress";

import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { formatInr, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { MemberForm } from "../member-form";

export const metadata: Metadata = { title: "Add member · UnQuyt" };

export default function NewMemberPage(props: PageProps<"/owner/members/new">) {
  return (
    <Suspense fallback={<UnQuytLoader />}>
      <NewMember {...props} />
    </Suspense>
  );
}

async function NewMember({ searchParams }: PageProps<"/owner/members/new">) {
  const { gymId } = await requireOwner();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) =>
    typeof v === "string" ? v.slice(0, 80) : undefined;
  const enquiryId = one(sp.enquiry);
  const prefill = enquiryId
    ? { enquiryId, fullName: one(sp.name), phone: one(sp.phone) }
    : undefined;
  const [trainers, plans, batches] = await Promise.all([
    prisma.profile.findMany({
      where: { gymId, role: "TRAINER", isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
    prisma.membershipPlan.findMany({
      where: { gymId, isActive: true },
      orderBy: { durationMonths: "asc" },
    }),
    prisma.batch.findMany({
      where: { gymId },
      orderBy: { startTime: "asc" },
    }),
  ]);

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader
        title="Add member"
        backHref="/owner/members"
        backLabel="All members"
      />
      <Card>
        <CardContent>
          <MemberForm
            trainers={trainers.map((t) => ({ value: t.id, label: t.fullName }))}
            plans={plans.map((p) => ({
              value: p.id,
              label: `${p.name} · ${formatInr(p.priceInr)}`,
            }))}
            today={toDateInput(todayIST())}
            batches={batches.map((b) => ({
              value: b.id,
              label: `${b.name} (${b.startTime}–${b.endTime})`,
            }))}
            prefill={prefill}
          />
        </CardContent>
      </Card>
    </div>
  );
}
