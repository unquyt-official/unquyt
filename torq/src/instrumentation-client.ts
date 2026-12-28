// Browser errors are sent to /api/client-error, which turns them into
// Superadmin alerts. At most 5 reports per page load, and each message once.
if (process.env.NODE_ENV === "production") {
  const seen = new Set<string>();
  const send = (message: string, detail?: string) => {
    // Browser extensions and harmless layout warnings aren't UnQuyt bugs.
    if (
      !message ||
      seen.size >= 5 ||
      seen.has(message) ||
      /ResizeObserver loop|chrome-extension:|moz-extension:|Script error\.?$/.test(
        message + (detail ?? ""),
      )
    )
      return;
    seen.add(message);
    const body = JSON.stringify({
      message,
      where: location.pathname,
      detail: detail?.slice(0, 1500),
    });
    navigator.sendBeacon?.(
      "/api/client-error",
      new Blob([body], { type: "application/json" }),
    );
  };
  window.addEventListener("error", (e) =>
    send(e.message, e.error instanceof Error ? e.error.stack : undefined),
  );
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    send(
      r instanceof Error ? r.message : String(r),
      r instanceof Error ? r.stack : undefined,
    );
  });
}
