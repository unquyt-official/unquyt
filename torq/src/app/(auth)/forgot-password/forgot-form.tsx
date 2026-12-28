"use client";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/form-field";
import { useFormAction } from "@/hooks/use-form-action";
import { forgotPassword, type FormState } from "../actions";

export function ForgotForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(
    forgotPassword,
    {},
  );
  if (state.success) {
    return (
      <p role="status" className="bg-primary/10 rounded-lg p-4 text-sm">
        {state.success}
      </p>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-4">
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        errors={state.fieldErrors?.email}
      />
      <p className="text-muted-foreground text-xs">
        Members and trainers can also ask their gym to reset it.
      </p>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
