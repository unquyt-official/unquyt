import type { Metadata } from "next";
import Link from "next/link";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password · UnQuyt" };

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Forgot your password?</CardTitle>
        <CardDescription>
          Enter your login email and we&apos;ll send you a link to choose a new
          one.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ForgotForm />
      </CardContent>
      <CardFooter className="text-muted-foreground justify-center text-sm">
        Remembered it?&nbsp;
        <Link href="/login" className="text-primary font-medium hover:underline">
          Log in
        </Link>
      </CardFooter>
    </Card>
  );
}
