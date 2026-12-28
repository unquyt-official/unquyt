import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · UnQuyt" };

/** "Password changed" after a reset; reads the URL, so it streams in. */
async function ResetNotice({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { reset } = await searchParams;
  if (!reset) return null;
  return (
    <p role="status" className="bg-primary/10 rounded-lg p-3 text-sm">
      Password changed. Log in with your new password.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>
          Log in as a gym owner, trainer or member.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Suspense fallback={null}>
          <ResetNotice searchParams={searchParams} />
        </Suspense>
        <LoginForm />
      </CardContent>
      <CardFooter className="text-muted-foreground justify-center text-sm">
        Own a gym?&nbsp;
        <Link
          href="/signup"
          className="text-primary font-medium hover:underline"
        >
          Register it on UnQuyt
        </Link>
      </CardFooter>
    </Card>
  );
}
