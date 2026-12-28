import { reportError } from "@/lib/report-error";

// A small limit per server instance, so nobody can flood the alerts.
const recent: number[] = [];

/** Errors from people's browsers (see src/instrumentation-client.ts). */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return new Response(null, { status: 403 });
  }
  const now = Date.now();
  while (recent.length && now - recent[0] > 60_000) recent.shift();
  if (recent.length >= 20) return new Response(null, { status: 429 });
  recent.push(now);

  const text = await req.text();
  if (text.length > 4000) return new Response(null, { status: 413 });
  let data: { message?: unknown; where?: unknown; detail?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  await reportError({
    source: "web-browser",
    message: String(data.message ?? "").slice(0, 500),
    where: String(data.where ?? "").slice(0, 200),
    detail: String(data.detail ?? "").slice(0, 1500),
  });
  return new Response(null, { status: 204 });
}
