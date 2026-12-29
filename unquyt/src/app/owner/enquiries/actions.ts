"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  fieldErrors,
  optionalDate,
  optionalText,
  parseDay,
  type FormState,
} from "@/lib/forms";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { ENQUIRY_SOURCES } from "./sources";

const schema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(\+91)?[6-9]\d{9}$/, "Enter a 10-digit mobile number")),
  source: z.enum(Object.keys(ENQUIRY_SOURCES) as [keyof typeof ENQUIRY_SOURCES]),
  interest: optionalText(80),
  notes: optionalText(500),
  followUpOn: optionalDate(),
});

export async function addEnquiry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { followUpOn, interest, notes, ...rest } = parsed.data;
  await prisma.enquiry.create({
    data: {
      ...rest,
      gymId,
      interest: interest ?? null,
      notes: notes ?? null,
      followUpOn: followUpOn ? parseDay(followUpOn) : null,
      status: followUpOn ? "FOLLOW_UP" : "NEW",
    },
  });
  revalidatePath("/owner/enquiries");
  return { success: "Enquiry saved." };
}

type Result = { ok: true; message: string } | { ok: false; error: string };

const updateSchema = z.object({
  id: z.uuid(),
  status: z.enum(["NEW", "FOLLOW_UP", "JOINED", "LOST"]).optional(),
  followUpOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

/** Change status or follow-up date. */
export async function updateEnquiry(
  input: z.input<typeof updateSchema>,
): Promise<Result> {
  const { gymId } = await requireOwner();
  const p = updateSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Invalid update." };
  const { id, status, followUpOn } = p.data;
  const res = await prisma.enquiry.updateMany({
    where: { id, gymId },
    data: {
      ...(status ? { status } : {}),
      ...(followUpOn !== undefined
        ? {
            followUpOn: followUpOn ? parseDay(followUpOn) : null,
            ...(followUpOn && !status ? { status: "FOLLOW_UP" as const } : {}),
          }
        : {}),
    },
  });
  if (!res.count) return { ok: false, error: "Enquiry not found." };
  revalidatePath("/owner/enquiries");
  return { ok: true, message: "Saved." };
}

export async function deleteEnquiry(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { gymId } = await requireOwner();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Invalid enquiry." };
  await prisma.enquiry.deleteMany({ where: { id: id.data, gymId } });
  revalidatePath("/owner/enquiries");
  return { success: "Deleted." };
}
