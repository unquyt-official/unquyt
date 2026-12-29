import type { Instrumentation } from "next";

/** Server errors (pages, server actions, API routes) become Superadmin alerts. */
export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  const { reportError } = await import("@/lib/report-error");
  const e = err instanceof Error ? err : new Error(String(err));
  const digest =
    typeof err === "object" && err !== null && "digest" in err
      ? String((err as { digest: unknown }).digest)
      : "";
  await reportError({
    source: "web-server",
    message: e.message || "Unknown server error",
    where: `${request.method} ${request.path.split("?")[0]} (${context.routeType}: ${context.routePath})`,
    detail: [digest && `digest ${digest}`, e.stack?.split("\n").slice(0, 8).join("\n")]
      .filter(Boolean)
      .join("\n"),
  });
};
