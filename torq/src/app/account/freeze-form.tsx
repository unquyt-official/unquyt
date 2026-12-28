"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import { FREEZE_MAX_DAYS, FREEZE_MIN_DAYS } from "@/lib/freeze-shared";
import type { FormState } from "@/lib/forms";
import { cancelMyFreezeRequest, requestFreeze } from "./freeze-actions";

export function FreezeForm({ today }: { today: string }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(requestFreeze, {});
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="From"
          name="startDate"
          type="date"
          min={today}
          defaultValue={today}
          required
          errors={state.fieldErrors?.startDate}
        />
        <FormField
          label="Days"
          name="days"
          type="number"
          min={FREEZE_MIN_DAYS}
          max={FREEZE_MAX_DAYS}
          defaultValue={7}
          required
          errors={state.fieldErrors?.days}
        />
      </div>
      <FormField
        label="Reason (optional)"
        name="reason"
        placeholder="e.g. Travelling for a wedding"
        maxLength={200}
      />
      <FormStatus state={state} />
      <SubmitButton pending={pending} pendingLabel="Sending…" className="w-fit">
        Ask to pause
      </SubmitButton>
    </form>
  );
}

export function WithdrawFreeze({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={pending}
      onClick={() =>
        start(async () => {
          const r = await cancelMyFreezeRequest(id);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        })
      }
    >
      Withdraw
    </Button>
  );
}
