"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fieldErrors, optionalText, parseDay, type FormState } from "@/lib/forms";
import {
  applyFreeze,
  freezeDays,
  freezeProblem,
  pausableMembership,
  revertFreeze,
} from "@/lib/freeze";
import { formatDate } from "@/lib/labels";
import { addDays, todayIST } from "@/lib/membership";
import { notify } from "@/lib/notifications";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** Approve or decline a member's pause request. */
export async function decideFreeze(id: string, approve: boolean): Promise<Result> {
  const { gymId } = await requireOwner();
  const f = await prisma.membershipFreeze.findFirst({ where: { id, gymId } });
  if (!f || f.status !== "REQUESTED")
    return { ok: false, error: "This request was already decided." };
  if (approve) {
    await prisma.$transaction((tx) => applyFreeze(tx, id));
  } else {
    await prisma.membershipFreeze.update({
      where: { id },
      data: { status: "REJECTED", decidedAt: new Date() },
    });
  }
  await notify({
    recipientId: f.memberId,
    gymId,
    kind: "freeze",
    title: approve
      ? `Pause approved: ${formatDate(f.startDate)} to ${formatDate(f.endDate)} ✅`
      : "Your pause request wasn't approved",
    body: approve
      ? `Your membership now ends ${freezeDays(f)} days later.`
      : "Talk to the front desk if you have questions.",
    href: "/member/profile",
  });
  revalidatePath(`/owner/members/${f.memberId}`);
  return { ok: true, message: approve ? "Pause approved." : "Request declined." };
}

/** Cancel an approved pause that hasn't started (the end date moves back). */
export async function cancelFreeze(id: string): Promise<Result> {
  const { gymId } = await requireOwner();
  const f = await prisma.membershipFreeze.findFirst({ where: { id, gymId } });
  if (!f || !["REQUESTED", "APPROVED"].includes(f.status))
    return { ok: false, error: "This pause can't be cancelled." };
  if (f.status === "APPROVED" && f.startDate <= todayIST())
    return { ok: false, error: "This pause has already started." };
  await prisma.$transaction((tx) => revertFreeze(tx, id));
  revalidatePath(`/owner/members/${f.memberId}`);
  return { ok: true, message: "Pause cancelled." };
}

const addSchema = z.object({
  memberId: z.uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a start date"),
  days: z.coerce.number().int("Whole days only"),
  reason: optionalText(200),
});

/** The owner pauses a membership directly (approved straight away). */
export async function addFreeze(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = addSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { memberId, startDate, days, reason } = parsed.data;
  const member = await prisma.profile.findFirst({
    where: { id: memberId, gymId, role: "MEMBER" },
    select: { id: true },
  });
  if (!member) return { error: "Member not found." };
  const ms = await pausableMembership(memberId);
  const start = parseDay(startDate);
  const problem = freezeProblem(ms, start, days);
  if (problem) return { error: problem };
  await prisma.$transaction(async (tx) => {
    await tx.membershipFreeze.updateMany({
      where: { membershipId: ms!.id, status: "REQUESTED" },
      data: { status: "CANCELLED", decidedAt: new Date() },
    });
    const f = await tx.membershipFreeze.create({
      data: {
        gymId,
        membershipId: ms!.id,
        memberId,
        startDate: start,
        endDate: addDays(start, days - 1),
        reason: reason ?? null,
      },
    });
    await applyFreeze(tx, f.id);
  });
  await notify({
    recipientId: memberId,
    gymId,
    kind: "freeze",
    title: `Membership paused from ${formatDate(start)} for ${days} days`,
    body: "Your membership end date moved out by the same days.",
    href: "/member/profile",
  });
  revalidatePath(`/owner/members/${memberId}`);
  return { success: "Membership paused." };
}
