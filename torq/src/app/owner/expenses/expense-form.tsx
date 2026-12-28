"use client";

import { useEffect, useRef } from "react";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { addExpense } from "./actions";

export function ExpenseForm({
  categories,
  today,
}: {
  categories: { value: string; label: string }[];
  today: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(addExpense, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) ref.current?.reset();
  }, [state]);
  const fe = state.fieldErrors;
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4">
      <SelectField label="Category" name="category" options={categories} defaultValue="RENT" errors={fe?.category} />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Amount (₹)" name="amountInr" type="number" inputMode="numeric" min={1} required errors={fe?.amountInr} />
        <FormField label="Date" name="spentOn" type="date" max={today} defaultValue={today} required errors={fe?.spentOn} />
      </div>
      <FormField label="Note (optional)" name="note" placeholder="e.g. December rent, new dumbbells" errors={fe?.note} />
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">Add expense</SubmitButton>
    </form>
  );
}
