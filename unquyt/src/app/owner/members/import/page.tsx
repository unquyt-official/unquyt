import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { MAX_IMPORT } from "./limits";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import members · UnQuyt" };

export default async function ImportMembersPage() {
  const { gymId } = await requireOwner();
  const plans = await prisma.membershipPlan.findMany({
    where: { gymId },
    orderBy: { durationMonths: "asc" },
    select: { id: true, name: true },
  });
  return (
    <div className="grid max-w-4xl gap-6">
      <PageHeader
        title="Import members"
        description="Move your register or spreadsheet into UnQuyt in one go."
        backHref="/owner/members"
        backLabel="All members"
      />
      <Card>
        <CardHeader>
          <CardTitle>Upload a CSV file</CardTitle>
          <CardDescription>
            Columns: <b>Name</b> (required), Phone, Email, Gender, Plan, Start
            date. Plan must match one of your plans
            {plans.length ? ` (${plans.map((p) => p.name).join(", ")})` : ""}.
            Dates like 01/12/2026 are read day first. Members with a plan get
            that membership marked as paid. From Excel: File → Save As → CSV.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm plans={plans} maxRows={MAX_IMPORT} />
        </CardContent>
      </Card>
    </div>
  );
}
