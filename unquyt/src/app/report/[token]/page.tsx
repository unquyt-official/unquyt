import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { UnQuytLoader } from "@/components/progress";
import { ReportView } from "@/components/report/report-view";
import { prisma } from "@/lib/prisma";
import { reportData, tokenHasPhotos } from "@/lib/report";

export const metadata: Metadata = {
  title: "Progress report · UnQuyt",
  robots: { index: false, follow: false },
};

export default function ReportPage(props: PageProps<"/report/[token]">) {
  return (
    <main className="bg-muted/30 min-h-dvh px-4 py-8">
      <Suspense fallback={<UnQuytLoader />}>
        <Report {...props} />
      </Suspense>
    </main>
  );
}

async function Report({ params }: PageProps<"/report/[token]">) {
  const { token } = await params;
  if (!/^[pm][\w-]{20,40}$/.test(token)) notFound();
  const member = await prisma.profile.findUnique({
    where: { progressShareToken: token },
    select: { id: true, isActive: true },
  });
  if (!member) notFound();
  const data = await reportData(member.id);
  return (
    <ReportView
      data={data}
      firstNameOnly
      photoUrl={
        tokenHasPhotos(token)
          ? (which) => `/api/report-photo/${token}/${which}`
          : null
      }
    />
  );
}
