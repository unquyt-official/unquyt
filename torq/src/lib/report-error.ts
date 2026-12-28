/**
 * Sends an error to the UnQuyt API, which turns it into a Superadmin alert
 * (one per distinct error per day, emailed when email is set up).
 * Production only, and it never throws.
 */
export async function reportError(e: {
  source: "web-server" | "web-browser";
  message: string;
  where?: string;
  detail?: string;
}) {
  const base = process.env.API_URL?.replace(/\/$/, "");
  if (process.env.NODE_ENV !== "production" || !base) return;
  // Redirects and not-found pages are thrown internally; they aren't errors.
  if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR/.test(e.message)) return;
  try {
    await fetch(`${base}/v1/internal/app-error`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Key": process.env.INTERNAL_API_KEY ?? "",
      },
      body: JSON.stringify({
        source: e.source,
        message: e.message.slice(0, 500),
        where: (e.where ?? "").slice(0, 300),
        detail: (e.detail ?? "").slice(0, 2000),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // reporting must never cause another error
  }
}
