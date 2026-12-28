"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fieldErrors, optionalNumber, type FormState } from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a time");
const schema = z
  .object({
    name: z.string().trim().min(2, "Name the batch").max(40),
    startTime: time,
    endTime: time,
    capacity: optionalNumber(1, 1000, "Capacity"),
  })
  .refine((b) => b.endTime > b.startTime, {
    path: ["endTime"],
    message: "Ends before it starts",
  });

export async function addBatch(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  if ((await prisma.batch.count({ where: { gymId } })) >= 20)
    return { error: "Up to 20 batches per gym." };
  await prisma.batch.create({
    data: { ...parsed.data, capacity: parsed.data.capacity ?? null, gymId },
  });
  revalidatePath("/owner/plans");
  return { success: "Batch added." };
}

export async function deleteBatch(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid batch." };
  // Members in it simply have no batch afterwards.
  await prisma.batch.deleteMany({ where: { id: id.data, gymId } });
  revalidatePath("/owner/plans");
  return { success: "Batch deleted." };
}
