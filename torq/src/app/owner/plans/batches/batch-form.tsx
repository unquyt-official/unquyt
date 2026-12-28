"use client";

import { useEffect, useRef } from "react";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/hooks/use-form-action";
import type { FormState } from "@/lib/forms";
import { addBatch } from "./actions";

export function BatchForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(addBatch, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) ref.current?.reset();
  }, [state]);
  const fe = state.fieldErrors;
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-3">
      <FormField label="Batch name" name="name" placeholder="e.g. Morning, Ladies, Evening" required errors={fe?.name} />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Starts" name="startTime" type="time" defaultValue="06:00" required errors={fe?.startTime} />
        <FormField label="Ends" name="endTime" type="time" defaultValue="08:00" required errors={fe?.endTime} />
      </div>
      <FormField label="Capacity (optional)" name="capacity" type="number" min={1} max={1000} errors={fe?.capacity} />
      <FormStatus state={state} />
      <SubmitButton pending={pending} variant="outline" className="w-fit">Add batch</SubmitButton>
    </form>
  );
}
