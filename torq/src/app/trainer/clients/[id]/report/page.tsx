import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { ReportView } from "@/components/report/report-view";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reportData } from "@/lib/report";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Progress report · UnQuyt" };

export default async function ClientReportPage({
  params,
}: PageProps<"/trainer/clients/[id]/report">) {
  const trainer = await requireProfile(["TRAINER"]);
  const { id } = await params;
  const client = await prisma.profile
    .findFirst({
      where: { id, gymId: trainer.gymId!, trainerId: trainer.id, role: "MEMBER" },
      select: { id: true, fullName: true },
    })
    .catch(() => null);
  if (!client) notFound();
  const data = await reportData(client.id);
  return (
    <div className="grid gap-6">
      <div className="print:hidden">
        <PageHeader
          title="Progress report"
          description="Print it or save it as a PDF to show your client's results."
          backHref={`/trainer/clients/${client.id}`}
          backLabel={client.fullName}
          actions={<PrintButton />}
        />
      </div>
      <ReportView data={data} photoUrl={(_w, photoId) => `/api/progress-photo/${photoId}`} />
    </div>
  );
}
