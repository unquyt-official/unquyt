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
import { addFreeze, cancelFreeze, decideFreeze } from "./actions";

type Result = { ok: true; message: string } | { ok: false; error: string };

function useAct() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });
  return [pending, run] as const;
}

export function DecideFreeze({ id }: { id: string }) {
  const [pending, run] = useAct();
  return (
    <span className="flex gap-2">
      <Button size="sm" loading={pending} onClick={() => run(() => decideFreeze(id, true))}>
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => decideFreeze(id, false))}
      >
        Decline
      </Button>
    </span>
  );
}

export function CancelFreeze({ id }: { id: string }) {
  const [pending, run] = useAct();
  return (
    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => cancelFreeze(id))}>
      Cancel
    </Button>
  );
}

export function AddFreezeForm({ memberId, today }: { memberId: string; today: string }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(addFreeze, {});
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="memberId" value={memberId} />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="From" name="startDate" type="date" min={today} defaultValue={today} required errors={state.fieldErrors?.startDate} />
        <FormField label="Days" name="days" type="number" min={FREEZE_MIN_DAYS} max={FREEZE_MAX_DAYS} defaultValue={7} required errors={state.fieldErrors?.days} />
      </div>
      <FormField label="Reason (optional)" name="reason" maxLength={200} placeholder="e.g. Travel, illness" />
      <FormStatus state={state} />
      <SubmitButton pending={pending} variant="outline" className="w-fit">
        Pause membership
      </SubmitButton>
    </form>
  );
}
