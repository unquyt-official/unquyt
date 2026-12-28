"use server";

import { revalidatePath } from "next/cache";

import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { newShareToken } from "@/lib/report";

/** Create (or replace) the member's public progress link. Old links stop working. */
export async function createShareLink(withPhotos: boolean) {
  const me = await requireProfile(["MEMBER"]);
  const token = newShareToken(Boolean(withPhotos));
  await prisma.profile.update({ where: { id: me.id }, data: { progressShareToken: token } });
  revalidatePath("/member/progress");
  return { ok: true as const, token };
}

export async function revokeShareLink() {
  const me = await requireProfile(["MEMBER"]);
  await prisma.profile.update({ where: { id: me.id }, data: { progressShareToken: null } });
  revalidatePath("/member/progress");
  return { ok: true as const };
}
