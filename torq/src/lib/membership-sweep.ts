import "server-only";

import { formatDate } from "@/lib/labels";
import { addDays, daysLeft, todayIST } from "@/lib/membership";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { queueWhatsApp } from "@/lib/whatsapp";

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Daily fee check for one gym:
 *  - 3 days before expiry and on the expiry day: WhatsApp reminder
 *  - expired but within the gym's grace days: "renew by <date>" reminder
 *  - grace over: deactivate the account, expire the membership, WhatsApp + tell the owner
 * Runs once per gym per day (atomic claim) unless `force`. Everything is
 * idempotent (dedupe keys, state checks), so a forced re-run is safe.
 */
export async function runGymSweep(gymId: string, { force = false } = {}) {
  const today = todayIST();
  if (!force) {
    const claim = await prisma.gym.updateMany({
      where: { id: gymId, OR: [{ sweptOn: null }, { sweptOn: { lt: today } }] },
      data: { sweptOn: today },
    });
    if (!claim.count) return null;
  }
  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId } });
  const members = await prisma.profile.findMany({
    where: {
      gymId,
      role: "MEMBER",
      isActive: true,
      memberships: { some: { status: "ACTIVE" } },
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      memberships: {
        where: { status: "ACTIVE" },
        orderBy: { endDate: "desc" },
        take: 1,
        include: { plan: { select: { name: true } } },
      },
    },
  });

  const deactivated: string[] = [];
  const inApp: Parameters<typeof notify> = [];
  let reminders = 0;
  for (const m of members) {
    const ms = m.memberships[0];
    const left = daysLeft(ms.endDate, today);
    const first = m.fullName.split(" ")[0];
    const end = formatDate(ms.endDate);
    const wa = (kind: string, key: string, body: string) =>
      m.phone
        ? queueWhatsApp({
            gymId,
            memberId: m.id,
            phone: m.phone,
            kind,
            key: `${key}:${ymd(ms.endDate)}`,
            body,
          }).then(() => reminders++)
        : null;

    // Same keys as the in-app daily check, so nobody gets it twice.
    if (left === 3 || left === 0)
      inApp.push({
        recipientId: m.id,
        gymId,
        kind: "renewal_due",
        key: `renewal_due:${ymd(ms.endDate)}`,
        title: left === 0 ? "Your membership ends today" : "Your membership ends in 3 days",
        body: `Renew your ${ms.plan.name} plan at the front desk to keep training.`,
        href: "/member",
      });
    else if (left < 0 && -left <= gym.graceDays)
      inApp.push({
        recipientId: m.id,
        gymId,
        kind: "membership_expired",
        key: `expired:${ymd(ms.endDate)}`,
        title: "Your membership has expired",
        body: `Renew by ${formatDate(addDays(ms.endDate, gym.graceDays))} to keep your access.`,
        href: "/member",
      });

    if (left === 3)
      await wa(
        "FEE_DUE",
        "due3",
        `Hi ${first}! Your ${ms.plan.name} membership at ${gym.name} ends on ${end}. Renew now to keep training without a break 💪`,
      );
    else if (left === 0)
      await wa(
        "FEE_DUE",
        "due0",
        `Hi ${first}, your ${ms.plan.name} membership at ${gym.name} ends today. Renew at the front desk to continue 💪`,
      );
    else if (left < 0 && -left <= gym.graceDays) {
      const deadline = formatDate(addDays(ms.endDate, gym.graceDays));
      await wa(
        "EXPIRED",
        "expired",
        `Hi ${first}, your membership at ${gym.name} expired on ${end}. Please renew by ${deadline}, or your access will be paused.`,
      );
    } else if (left < 0) {
      await prisma.$transaction([
        prisma.profile.update({
          where: { id: m.id },
          data: { isActive: false },
        }),
        prisma.membership.update({
          where: { id: ms.id },
          data: { status: "EXPIRED" },
        }),
      ]);
      deactivated.push(m.fullName);
      await wa(
        "DEACTIVATED",
        "deact",
        `Hi ${first}, your access at ${gym.name} has been paused because your membership (ended ${end}) wasn't renewed. Renew at the front desk and we'll reactivate you right away. We miss you! 🙏`,
      );
    }
  }

  // Members with a workout plan who haven't trained for 3+ days: a gentle nudge.
  const idle = await prisma.profile.findMany({
    where: {
      gymId,
      role: "MEMBER",
      isActive: true,
      workoutPlans: { some: { isActive: true } },
      workoutLogs: { none: { date: { gte: addDays(today, -2) } } },
    },
    select: { id: true, fullName: true },
    take: 500,
  });
  for (const m of idle)
    inApp.push({
      recipientId: m.id,
      gymId,
      kind: "workout_plan",
      key: `workout_nudge:${ymd(today)}`,
      title: `Time to train, ${m.fullName.split(" ")[0]} 💪`,
      body: "It's been a few days. Even a short session keeps your progress going.",
      href: "/member/workout",
    });
  if (inApp.length) await notify(...inApp);

  const owners = await prisma.profile.findMany({
    where: { gymId, role: "OWNER" },
    select: { id: true },
  });
  const followUps = await prisma.enquiry.count({
    where: { gymId, status: { in: ["NEW", "FOLLOW_UP"] }, followUpOn: { lte: today } },
  });
  if (followUps)
    await notify(
      ...owners.map((o) => ({
        recipientId: o.id,
        gymId,
        kind: "enquiry" as const,
        key: `followups:${ymd(today)}`,
        title: `${followUps} enquir${followUps === 1 ? "y" : "ies"} to follow up today`,
        body: "A quick call today turns interest into a new member.",
        href: "/owner/enquiries",
      })),
    );

  if (deactivated.length) {
    await notify(
      ...owners.map((o) => ({
        recipientId: o.id,
        gymId,
        kind: "deactivated" as const,
        key: `deactivated:${ymd(today)}`,
        title: `${deactivated.length} member${deactivated.length === 1 ? "" : "s"} deactivated for non-renewal`,
        body: `${deactivated.slice(0, 4).join(", ")}${deactivated.length > 4 ? ` +${deactivated.length - 4} more` : ""}. Renew, then reactivate them.`,
        href: "/owner/members?status=inactive",
      })),
    );
  }
  return {
    checked: members.length,
    reminders,
    deactivated: deactivated.length,
  };
}
