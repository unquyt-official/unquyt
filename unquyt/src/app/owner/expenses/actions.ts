"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fieldErrors, optionalText, parseDay, type FormState } from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./categories";

const schema = z.object({
  category: z.enum(Object.keys(EXPENSE_CATEGORIES) as [ExpenseCategory]),
  amountInr: z.coerce
    .number({ error: "Enter the amount" })
    .int("Whole rupees only")
    .min(1, "At least ₹1")
    .max(10_000_000, "That's too large"),
  spentOn: z.iso.date("Pick a date"),
  note: optionalText(120),
});

export async function addExpense(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { spentOn, note, ...rest } = parsed.data;
  await prisma.expense.create({
    data: { ...rest, gymId, spentOn: parseDay(spentOn), note: note ?? null },
  });
  revalidatePath("/owner/expenses");
  revalidatePath("/owner");
  return { success: "Expense added." };
}

export async function deleteExpense(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid expense." };
  await prisma.expense.deleteMany({ where: { id: id.data, gymId } });
  revalidatePath("/owner/expenses");
  revalidatePath("/owner");
  return { success: "Deleted." };
}
