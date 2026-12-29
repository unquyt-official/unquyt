import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { UnQuytLoader } from "@/components/progress";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password · UnQuyt" };

/** Reads the token from the link, so it streams in. */
async function ResetBody({
  searchParams,
}: {
  searchParams: PageProps<"/reset-password">["searchParams"];
}) {
  const { token } = await searchParams;
  const t = typeof token === "string" ? token : "";
  return t ? (
    <ResetForm token={t} />
  ) : (
    <p className="text-sm">
      This link is incomplete.{" "}
      <Link href="/forgot-password" className="text-primary font-medium">
        Ask for a new one
      </Link>
      .
    </p>
  );
}

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          You&apos;ll be signed out on your other devices.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<UnQuytLoader label="Loading…" />}>
          <ResetBody searchParams={searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}
