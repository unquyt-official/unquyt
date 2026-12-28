"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { addDays } from "@/lib/membership";
import { toDateInput } from "@/lib/labels";
import { updateEnquiry } from "./actions";

/** Quick buttons on one enquiry row. */
export function EnquiryRowActions({
  id,
  name,
  phone,
  status,
}: {
  id: string;
  name: string;
  phone: string;
  status: string;
}) {
  const [pending, start] = useTransition();
  const run = (input: Parameters<typeof updateEnquiry>[0]) =>
    start(async () => {
      const r = await updateEnquiry(input);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
    });
  const inDays = (d: number) => toDateInput(addDays(new Date(), d));
  const open = status === "NEW" || status === "FOLLOW_UP";
  return (
    <div className="flex flex-wrap gap-2">
      {open && (
        <>
          <Link
            href={`/owner/members/new?enquiry=${id}&name=${encodeURIComponent(name)}&phone=${encodeURIComponent(phone)}`}
            className={buttonVariants({ size: "sm" })}
          >
            Joined → add member
          </Link>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run({ id, followUpOn: inDays(2) })}>
            Follow up in 2 days
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run({ id, status: "LOST", followUpOn: null })}>
            Not interested
          </Button>
        </>
      )}
      {status === "LOST" && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run({ id, status: "NEW" })}>
          Reopen
        </Button>
      )}
    </div>
  );
}
