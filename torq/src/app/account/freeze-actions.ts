"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { fieldErrors, optionalText, parseDay, type FormState } from "@/lib/forms";
import { freezeProblem, pausableMembership } from "@/lib/freeze";
import { formatDate } from "@/lib/labels";
import { addDays } from "@/lib/membership";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a start date"),
  days: z.coerce.number().int("Whole days only"),
  reason: optionalText(200),
});

/** A member asks to pause their membership; the owner approves it. */
export async function requestFreeze(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const me = await requireProfile(["MEMBER"]);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { startDate, days, reason } = parsed.data;
  const ms = await pausableMembership(me.id);
  const start = parseDay(startDate);
  const problem = freezeProblem(ms, start, days);
  if (problem) return { error: problem };
  const open = await prisma.membershipFreeze.count({
    where: { membershipId: ms!.id, status: "REQUESTED" },
  });
  if (open) return { error: "You already have a pause request waiting." };

  await prisma.membershipFreeze.create({
    data: {
      gymId: me.gymId!,
      membershipId: ms!.id,
      memberId: me.id,
      startDate: start,
      endDate: addDays(start, days - 1),
      reason: reason ?? null,
    },
  });
  const owners = await prisma.profile.findMany({
    where: { gymId: me.gymId!, role: "OWNER", isActive: true },
    select: { id: true },
  });
  await notify(
    ...owners.map((o) => ({
      recipientId: o.id,
      gymId: me.gymId!,
      kind: "freeze" as const,
      title: `${me.fullName} wants to pause for ${days} days`,
      body: `From ${formatDate(start)}${reason ? ` · ${reason}` : ""}. Approve or decline on their page.`,
      href: `/owner/members/${me.id}`,
    })),
  );
  revalidatePath("/member/profile");
  return { success: "Request sent. Your gym will confirm it." };
}

/** A member withdraws a request that hasn't been decided yet. */
export async function cancelMyFreezeRequest(id: string) {
  const me = await requireProfile(["MEMBER"]);
  const r = await prisma.membershipFreeze.updateMany({
    where: { id, memberId: me.id, status: "REQUESTED" },
    data: { status: "CANCELLED", decidedAt: new Date() },
  });
  revalidatePath("/member/profile");
  return r.count
    ? { ok: true as const, message: "Request withdrawn." }
    : { ok: false as const, error: "This request was already decided." };
}
