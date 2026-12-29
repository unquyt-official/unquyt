"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/form-field";
import { useFormAction } from "@/hooks/use-form-action";
import { resetPassword, type FormState } from "../actions";

export function ResetForm({ token }: { token: string }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    resetPassword,
    {},
  );
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <FormField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters"
        errors={state.fieldErrors?.password}
      />
      <FormField
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirm}
      />
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}{" "}
          {/expired|used/.test(state.error) && (
            <Link href="/forgot-password" className="text-primary font-medium">
              Get a new link
            </Link>
          )}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
