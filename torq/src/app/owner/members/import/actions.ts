"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getGymAccess, membersChanged } from "@/lib/billing";
import { parseDay } from "@/lib/forms";
import { membershipEndDate } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

import { MAX_IMPORT } from "./limits";

const rowSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s()-]/g, "").replace(/^(\+?91)(?=\d{10}$)/, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/))
    .nullable(),
  email: z.email().max(120).toLowerCase().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).nullable(),
  planId: z.uuid().nullable(),
  startDate: z.iso.date().nullable(),
});
export type ImportRow = z.input<typeof rowSchema>;

type Result =
  | { ok: true; created: number; skipped: string[] }
  | { ok: false; error: string };

/** Create members (and an optional paid membership) from a checked CSV. */
export async function importMembers(rows: ImportRow[]): Promise<Result> {
  const { gymId } = await requireOwner();
  if (!Array.isArray(rows) || rows.length === 0)
    return { ok: false, error: "No rows to import." };
  if (rows.length > MAX_IMPORT)
    return { ok: false, error: `Up to ${MAX_IMPORT} members at a time.` };

  const access = await getGymAccess(gymId);
  if (access.locked)
    return { ok: false, error: "Your UnQuyt plan is locked. Open Billing to continue." };
  if (access.memberLimit != null && access.overageMode === "BLOCK") {
    const room = access.memberLimit - access.activeMembers;
    if (rows.length > room)
      return {
        ok: false,
        error: `Your ${access.plan.name} plan has room for ${Math.max(0, room)} more active member${room === 1 ? "" : "s"}. Upgrade in Billing or import fewer rows.`,
      };
  }

  const [plans, existing] = await Promise.all([
    prisma.membershipPlan.findMany({ where: { gymId } }),
    prisma.profile.findMany({
      where: { gymId, role: "MEMBER" },
      select: { phone: true, email: true },
    }),
  ]);
  const planById = new Map(plans.map((p) => [p.id, p]));
  const phones = new Set(existing.flatMap((e) => (e.phone ? [e.phone.slice(-10)] : [])));
  const emails = new Set(existing.flatMap((e) => (e.email ? [e.email.toLowerCase()] : [])));

  const skipped: string[] = [];
  let created = 0;
  for (const [i, raw] of rows.entries()) {
    const p = rowSchema.safeParse(raw);
    if (!p.success) {
      skipped.push(`Row ${i + 1}: details not valid`);
      continue;
    }
    const r = p.data;
    if ((r.phone && phones.has(r.phone)) || (r.email && emails.has(r.email))) {
      skipped.push(`Row ${i + 1} (${r.fullName}): already a member`);
      continue;
    }
    const plan = r.planId ? planById.get(r.planId) : undefined;
    try {
      await prisma.$transaction(async (tx) => {
        const m = await tx.profile.create({
          data: {
            gymId,
            role: "MEMBER",
            fullName: r.fullName,
            phone: r.phone,
            email: r.email,
            gender: r.gender,
          },
        });
        if (plan && r.startDate) {
          const start = parseDay(r.startDate);
          await tx.membership.create({
            data: {
              gymId,
              memberId: m.id,
              planId: plan.id,
              startDate: start,
              endDate: membershipEndDate(start, plan.durationMonths),
              listPriceInr: plan.priceInr,
              pricePaidInr: plan.priceInr,
              // Imported from the old register: treated as already collected.
              paidAt: start,
              paymentMethod: "CASH",
              discountNote: "Imported",
            },
          });
        }
      });
      if (r.phone) phones.add(r.phone);
      if (r.email) emails.add(r.email);
      created++;
    } catch {
      skipped.push(`Row ${i + 1} (${r.fullName}): couldn't be saved`);
    }
  }
  if (created) {
    await membersChanged(gymId);
    revalidatePath("/owner/members");
  }
  return { ok: true, created, skipped };
}
