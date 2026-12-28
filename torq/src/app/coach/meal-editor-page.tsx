import { PageHeader } from "@/components/page-header";
import { effectiveGoals } from "@/lib/goals";
import { getMealPlan } from "@/lib/meals";
import { mealPlanInputSchema } from "@/lib/meal-shared";
import { prisma } from "@/lib/prisma";
import { MealPlanEditor } from "./meal-plan-editor";

/** Loads the meal plan editor for a member. Callers must authorize first. */
export async function MealEditorPage({
  memberId,
  backHref,
}: {
  memberId: string;
  backHref: string;
}) {
  const [member, plan] = await Promise.all([
    prisma.profile.findUniqueOrThrow({ where: { id: memberId } }),
    getMealPlan(memberId),
  ]);
  const saved = await prisma.planTemplate.findMany({
    where: { gymId: member.gymId!, kind: "MEAL" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, name: true, data: true },
  });
  const gymTemplates = saved.flatMap((t) => {
    const p = mealPlanInputSchema.safeParse({ name: t.name, ...(t.data as object) });
    return p.success ? [{ id: t.id, ...p.data }] : [];
  });
  const g = effectiveGoals(member);
  return (
    <div className="grid gap-6">
      <PageHeader
        title={plan ? "Edit meal plan" : "Build a meal plan"}
        description={`For ${member.fullName}. Their daily target: ${g.calories.toLocaleString("en-IN")} kcal · ${g.proteinG} g protein.`}
        backHref={backHref}
        backLabel={member.fullName}
      />
      <MealPlanEditor
        memberId={member.id}
        memberName={member.fullName}
        diet={member.dietPreference}
        goals={{ calories: g.calories, proteinG: g.proteinG }}
        gymTemplates={gymTemplates}
        initial={
          plan && {
            name: plan.name,
            notes: plan.notes,
            items: plan.items.map(
              ({ meal, name, quantity, calories, proteinG, carbsG, fatG }) => ({
                meal,
                name,
                quantity,
                calories,
                proteinG,
                carbsG,
                fatG,
              }),
            ),
          }
        }
      />
    </div>
  );
}
