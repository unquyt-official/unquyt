"use server";

import { revalidatePath } from "next/cache";

import { coachable, revalidateMember } from "@/lib/coach";
import { mealPlanInputSchema, type MealPlanInput } from "@/lib/meal-shared";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

export type MealResult =
  { ok: true; message: string } | { ok: false; error: string };

/** Create or replace a member's meal plan. */
export async function saveMealPlan(
  memberId: string,
  input: MealPlanInput,
): Promise<MealResult> {
  const member = await coachable(memberId);
  if (!member)
    return { ok: false, error: "You can't edit this member's meal plan." };
  const parsed = mealPlanInputSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the plan.",
    };
  const { name, notes, items } = parsed.data;

  const existing = await prisma.mealPlan.findUnique({
    where: { memberId: member.id },
    select: { id: true },
  });
  const itemsCreate = { create: items.map((i, order) => ({ ...i, order })) };
  await prisma.$transaction(async (tx) => {
    if (existing) {
      // Replace items. Today's "ate this" ticks for removed items simply unlink.
      await tx.mealPlanItem.deleteMany({ where: { planId: existing.id } });
      await tx.mealPlan.update({
        where: { id: existing.id },
        data: { name, notes, items: itemsCreate },
      });
    } else {
      await tx.mealPlan.create({
        data: {
          gymId: member.gymId,
          memberId: member.id,
          name,
          notes,
          items: itemsCreate,
        },
      });
    }
  });

  const kcal = items.reduce((s, i) => s + i.calories, 0);
  await notify({
    recipientId: member.id,
    gymId: member.gymId,
    kind: "meal_plan",
    title: existing
      ? "Your meal plan was updated 🥗"
      : "Your meal plan is ready 🥗",
    body: `${member.coachName} set up "${name}" (~${kcal.toLocaleString("en-IN")} kcal a day). Tick off meals as you eat them.`,
    href: "/member/food",
  });
  revalidateMember(member.id);
  revalidatePath("/member/food");
  return {
    ok: true,
    message: existing
      ? "Meal plan updated."
      : "Meal plan saved and sent to the member.",
  };
}

export async function removeMealPlan(memberId: string): Promise<MealResult> {
  const member = await coachable(memberId);
  if (!member)
    return { ok: false, error: "You can't edit this member's meal plan." };
  await prisma.mealPlan.deleteMany({ where: { memberId: member.id } });
  revalidateMember(member.id);
  return { ok: true, message: "Meal plan removed." };
}

/** Save the current meal plan as a reusable template for this gym. */
export async function saveMealTemplate(
  memberId: string,
  input: MealPlanInput,
): Promise<MealResult & { id?: string }> {
  const member = await coachable(memberId);
  if (!member) return { ok: false, error: "You can't save templates here." };
  const parsed = mealPlanInputSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the plan." };
  const count = await prisma.planTemplate.count({
    where: { gymId: member.gymId, kind: "MEAL" },
  });
  if (count >= 50) return { ok: false, error: "Up to 50 meal templates per gym. Delete an old one first." };
  const t = await prisma.planTemplate.create({
    data: {
      gymId: member.gymId,
      createdById: member.coach.id,
      kind: "MEAL",
      name: parsed.data.name,
      data: { notes: parsed.data.notes, items: parsed.data.items },
    },
  });
  revalidatePath("/trainer", "layout");
  revalidatePath("/owner/members", "layout");
  return { ok: true, message: `Saved "${t.name}" as a template.`, id: t.id };
}

/** Delete one of the gym's meal templates (its creator or the owner). */
export async function deleteMealTemplate(
  memberId: string,
  id: string,
): Promise<MealResult> {
  const member = await coachable(memberId);
  if (!member) return { ok: false, error: "Not allowed." };
  const res = await prisma.planTemplate.deleteMany({
    where: {
      id,
      gymId: member.gymId,
      kind: "MEAL",
      ...(member.coach.role === "TRAINER" ? { createdById: member.coach.id } : {}),
    },
  });
  if (!res.count) return { ok: false, error: "Only the trainer who saved it (or the owner) can delete it." };
  revalidatePath("/trainer", "layout");
  revalidatePath("/owner/members", "layout");
  return { ok: true, message: "Template deleted." };
}
