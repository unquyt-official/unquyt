import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Shared look for link-preview cards (WhatsApp, Instagram, Facebook...). */
export const OG_SIZE = { width: 1200, height: 630 };

let markSrc: Promise<string> | null = null;
/** The violet athlete mark as a data URI (read once). */
export function ogMark() {
  markSrc ??= readFile(join(process.cwd(), "assets/og-mark.png"), "base64").then(
    (b) => `data:image/png;base64,${b}`,
  );
  return markSrc;
}

export function OgFrame({
  mark,
  children,
}: {
  mark: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        padding: "0 80px",
        gap: 56,
        color: "#ffffff",
        background:
          "radial-gradient(circle at 25% 40%, #3b1f6e 0%, #120a22 55%, #07050d 100%)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
      <img src={mark} width={300} height={320} alt="" />
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        {children}
      </div>
    </div>
  );
}

export const ogWordmark = (
  <div
    style={{
      display: "flex",
      fontSize: 40,
      fontWeight: 800,
      fontStyle: "italic",
      letterSpacing: 1,
    }}
  >
    Un<span style={{ color: "#a77bff" }}>Quyt</span>
  </div>
);
