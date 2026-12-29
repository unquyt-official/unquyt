import "server-only";

import type { Prisma } from "@prisma/client";

import { formatDate } from "@/lib/labels";
import { addDays, todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

import { FREEZE_MAX_DAYS, FREEZE_MIN_DAYS, freezeDays } from "@/lib/freeze-shared";

export { FREEZE_MAX_DAYS, FREEZE_MIN_DAYS, freezeDays };

/** The member's current membership that can be paused, or null. */
export async function pausableMembership(memberId: string) {
  return prisma.membership.findFirst({
    where: { memberId, status: "ACTIVE", endDate: { gte: todayIST() } },
    orderBy: { endDate: "desc" },
    include: { plan: { select: { name: true } } },
  });
}

/** Checks a pause request; returns an error message or null. */
export function freezeProblem(
  membership: { endDate: Date } | null,
  start: Date,
  days: number,
): string | null {
  const today = todayIST();
  if (!membership) return "There's no active membership to pause.";
  if (!Number.isInteger(days) || days < FREEZE_MIN_DAYS || days > FREEZE_MAX_DAYS)
    return `A pause can be ${FREEZE_MIN_DAYS} to ${FREEZE_MAX_DAYS} days.`;
  if (start < today) return "The pause can't start in the past.";
  if (start > addDays(today, 60)) return "Start the pause within the next 60 days.";
  if (start > membership.endDate)
    return `Your membership ends on ${formatDate(membership.endDate)}; the pause must start before then.`;
  return null;
}

/**
 * Approves a pause: the membership end date moves out by the paused days.
 * Runs inside a transaction so the date only moves once.
 */
export async function applyFreeze(tx: Prisma.TransactionClient, freezeId: string) {
  const f = await tx.membershipFreeze.findUniqueOrThrow({
    where: { id: freezeId },
    include: { membership: true },
  });
  if (f.status !== "REQUESTED") return f;
  await tx.membership.update({
    where: { id: f.membershipId },
    data: { endDate: addDays(f.membership.endDate, freezeDays(f)) },
  });
  return tx.membershipFreeze.update({
    where: { id: f.id },
    data: { status: "APPROVED", decidedAt: new Date() },
  });
}

/** Undo an approved pause that hasn't started: the end date moves back. */
export async function revertFreeze(tx: Prisma.TransactionClient, freezeId: string) {
  const f = await tx.membershipFreeze.findUniqueOrThrow({
    where: { id: freezeId },
    include: { membership: true },
  });
  if (f.status === "APPROVED") {
    await tx.membership.update({
      where: { id: f.membershipId },
      data: { endDate: addDays(f.membership.endDate, -freezeDays(f)) },
    });
  }
  return tx.membershipFreeze.update({
    where: { id: f.id },
    data: { status: "CANCELLED", decidedAt: new Date() },
  });
}

/** Is the member on a pause today? */
export async function activeFreeze(memberId: string) {
  const today = todayIST();
  return prisma.membershipFreeze.findFirst({
    where: {
      memberId,
      status: "APPROVED",
      startDate: { lte: today },
      endDate: { gte: today },
    },
  });
}
