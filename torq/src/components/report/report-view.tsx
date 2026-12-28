import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { LogoMark } from "@/components/logo";
import { formatDate, GOAL_LABELS } from "@/lib/labels";
import type { ReportData } from "@/lib/report";
import { cn } from "@/lib/utils";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Delta({ v, unit }: { v: number; unit: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-semibold",
        v < 0 ? "text-emerald-600 dark:text-emerald-400" : v > 0 ? "text-primary" : "text-muted-foreground",
      )}
    >
      {v < 0 ? <ArrowDownRight className="size-4" /> : v > 0 ? <ArrowUpRight className="size-4" /> : null}
      {v > 0 ? "+" : ""}
      {fmt(v)}
      {unit}
    </span>
  );
}

/** Start-vs-now progress report. `photoUrl` is null when photos stay private. */
export function ReportView({
  data,
  photoUrl,
  firstNameOnly = false,
}: {
  data: ReportData;
  photoUrl: ((which: "first" | "last", id: string) => string) | null;
  firstNameOnly?: boolean;
}) {
  const { member, measures, weight, firstPhoto, lastPhoto, since } = data;
  const name = firstNameOnly ? member.fullName.split(" ")[0] : member.fullName;
  return (
    <article className="bg-card mx-auto grid w-full max-w-2xl gap-6 rounded-3xl border p-6 shadow-sm sm:p-8 print:border-0 print:shadow-none">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm">Progress report</p>
          <h1 className="text-3xl">{name}</h1>
          <p className="text-muted-foreground text-sm">
            {member.gym?.name}
            {member.gym?.city ? `, ${member.gym.city}` : ""}
            {member.trainer && ` · Coach ${member.trainer.fullName.split(" ")[0]}`}
            {member.goal && ` · Goal: ${GOAL_LABELS[member.goal]}`}
          </p>
          {since && (
            <p className="text-muted-foreground text-xs">Since {formatDate(since)}</p>
          )}
        </div>
        <LogoMark className="h-12" />
      </header>

      {photoUrl && firstPhoto && (
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Start", p: firstPhoto, which: "first" as const },
            ...(lastPhoto ? [{ label: "Now", p: lastPhoto, which: "last" as const }] : []),
          ].map(({ label, p, which }) => (
            <figure key={label} className="grid gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl(which, p.id)}
                alt={`${label}: ${formatDate(p.date)}`}
                className="aspect-[3/4] w-full rounded-2xl object-cover"
              />
              <figcaption className="text-muted-foreground text-center text-xs">
                {label} · {formatDate(p.date)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {weight && (
        <div className="bg-primary/5 grid gap-1 rounded-2xl p-4">
          <p className="text-muted-foreground text-sm">Weight</p>
          <p className="font-heading text-2xl font-bold">
            {fmt(weight.first)} → {fmt(weight.last)} kg <Delta v={weight.change} unit=" kg" />
          </p>
          <p className="text-muted-foreground text-xs">
            {formatDate(weight.from)} to {formatDate(weight.to)}
          </p>
        </div>
      )}

      {measures.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-muted-foreground text-left">
            <tr>
              <th className="py-1 font-medium">Measurement</th>
              <th className="py-1 text-right font-medium">Start</th>
              <th className="py-1 text-right font-medium">Now</th>
              <th className="py-1 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {measures.map((m) => (
              <tr key={m.label} className="border-t">
                <td className="py-2">{m.label}</td>
                <td className="py-2 text-right tabular-nums">{fmt(m.first)}</td>
                <td className="py-2 text-right tabular-nums">{fmt(m.last)}</td>
                <td className="py-2 text-right">
                  <Delta v={m.change} unit="" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {!weight && !measures.length && !(photoUrl && firstPhoto) && (
        <p className="text-muted-foreground py-6 text-center text-sm">
          No weight, measurements or photos logged yet.
        </p>
      )}
      <footer className="text-muted-foreground border-t pt-3 text-center text-xs">
        Tracked with UnQuyt
      </footer>
    </article>
  );
}
