"use client";

import { useEffect, useRef } from "react";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { addEnquiry } from "./actions";

export function EnquiryForm({
  sources,
  today,
}: {
  sources: { value: string; label: string }[];
  today: string;
}) {
  const [state, onSubmit, pending] = useFormAction<FormState>(addEnquiry, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) ref.current?.reset();
  }, [state]);
  const fe = state.fieldErrors;
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4">
      <FormField label="Name" name="name" required errors={fe?.name} />
      <FormField label="Mobile" name="phone" type="tel" inputMode="tel" required placeholder="98765 43210" errors={fe?.phone} />
      <SelectField label="How did they hear about you?" name="source" options={sources} defaultValue="WALK_IN" errors={fe?.source} />
      <FormField label="Interested in (optional)" name="interest" placeholder="e.g. Quarterly plan, weight loss" errors={fe?.interest} />
      <FormField label="Follow up on (optional)" name="followUpOn" type="date" min={today} errors={fe?.followUpOn} />
      <FormField label="Notes (optional)" name="notes" placeholder="e.g. Comes after 7 PM, asked about PT" errors={fe?.notes} />
      <FormStatus state={state} />
      <SubmitButton pending={pending} className="w-fit">Save enquiry</SubmitButton>
    </form>
  );
}
