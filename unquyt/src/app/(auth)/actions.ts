"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { api, clearSession, setSession } from "@/lib/api";

export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

type Session = { token: string; home: string; notice?: string | null };

// ---------- Register a gym (creates the gym + its owner account) ----------

const registerSchema = z.object({
  gymName: z.string().trim().min(2, "Gym name is too short").max(80),
  city: z.string().trim().max(60).optional(),
  fullName: z.string().trim().min(2, "Please enter your name").max(80),
  phone: z.string().trim().max(20).optional(),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  ref: z.string().trim().max(120).optional(), // inviting gym's slug
});

/** Creates the gym and its owner account, starts the free trial and signs in. */
export async function registerGym(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const res = await api<Session>("/v1/auth/register-gym", {
    as: "public",
    body: parsed.data,
    timeoutMs: 20_000,
  });
  if (!res.ok) return { error: res.error, fieldErrors: res.fields };
  await setSession(res.token);
  redirect("/owner");
}

// ---------- Log in ----------

const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password"),
});

export async function login(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const res = await api<Session>("/v1/auth/login", {
    as: "public",
    body: parsed.data,
  });
  if (!res.ok) return { error: res.error };
  await setSession(res.token);
  redirect(res.home);
}

// ---------- Log out ----------

export async function logout() {
  // Cancel the session on the server too, so a copied or cached cookie stops
  // working. This signs the person out on their other devices as well.
  await api("/v1/auth/logout-all", { method: "POST", body: {} }).catch(
    () => null,
  );
  await clearSession();
  redirect("/login");
}

// ---------- Forgot / reset password ----------

/** The site's own address, for the link in the reset email. */
async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

const forgotSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
});

/** Emails a reset link. The answer is the same whether or not the email has a login. */
export async function forgotPassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const res = await api("/v1/auth/forgot-password", {
    as: "internal",
    body: { email: parsed.data.email, appUrl: await siteUrl() },
    timeoutMs: 20_000,
  });
  if (!res.ok) return { error: res.error };
  return {
    success:
      "If that email has an UnQuyt login, a reset link is on its way. It works for 1 hour. Check your spam folder too.",
  };
}

const resetSchema = z
  .object({
    token: z.string().min(10, "This reset link is incomplete."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords don't match",
    path: ["confirm"],
  });

export async function resetPassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const f = z.flattenError(parsed.error);
    return { fieldErrors: f.fieldErrors, error: f.formErrors[0] };
  }
  const res = await api("/v1/auth/reset-password", {
    as: "public",
    body: { token: parsed.data.token, password: parsed.data.password },
  });
  if (!res.ok) return { error: res.error, fieldErrors: res.fields };
  await clearSession();
  redirect("/login?signedout=1&reset=1");
}
