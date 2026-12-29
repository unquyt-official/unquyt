import Link from "next/link";

import { BarChart } from "@/components/charts/bar-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const fmt = (n: number) => n.toLocaleString("en-IN");
const monthLabel = (d: Date) =>
  d.toLocaleString("en-IN", { month: "short", timeZone: "Asia/Kolkata" });

/**
 * Growth charts for the Superadmin home: gyms joining per month, trial-to-paid
 * conversion and AI use per gym. Reads the database directly (demo gym excluded).
 * Set AI_COST_INR_PER_M_TOKENS to show an estimated AI cost per gym.
 */
export async function UsageCharts() {
  await requireProfile(["PLATFORM_ADMIN"]);
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1));
    return { start: d, end: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)) };
  });
  const monthStart = months[5].start;
  const [gyms, payers, aiRows] = await Promise.all([
    prisma.gym.findMany({
      where: { isDemo: false },
      select: { id: true, name: true, createdAt: true, trialEndsAt: true },
    }),
    prisma.saasPayment.groupBy({ by: ["gymId"], _min: { paidAt: true } }),
    prisma.aiUsage.groupBy({
      by: ["gymId"],
      where: { createdAt: { gte: monthStart }, gymId: { not: null } },
      _sum: { inputTokens: true, outputTokens: true },
      _count: true,
    }),
  ]);
  const paid = new Set(payers.map((p) => p.gymId));
  const joined = months.map((m) => ({
    label: monthLabel(m.start),
    value: gyms.filter((g) => g.createdAt >= m.start && g.createdAt < m.end).length,
  }));
  // Conversion among gyms whose trial has ended.
  const ended = gyms.filter((g) => g.trialEndsAt < now);
  const converted = ended.filter((g) => paid.has(g.id)).length;
  const conversion = ended.length ? Math.round((converted / ended.length) * 100) : null;
  const convByMonth = months.map((m) => {
    const cohort = ended.filter((g) => g.createdAt >= m.start && g.createdAt < m.end);
    return {
      label: monthLabel(m.start),
      value: cohort.length ? Math.round((cohort.filter((g) => paid.has(g.id)).length / cohort.length) * 100) : 0,
      title: cohort.length ? `${cohort.filter((g) => paid.has(g.id)).length} of ${cohort.length} paid` : "No ended trials",
    };
  });

  const names = new Map(gyms.map((g) => [g.id, g.name]));
  const rate = Number(process.env.AI_COST_INR_PER_M_TOKENS) || 0;
  const ai = aiRows
    .map((r) => ({
      id: r.gymId!,
      name: names.get(r.gymId!) ?? "Demo / removed gym",
      tokens: (r._sum.inputTokens ?? 0) + (r._sum.outputTokens ?? 0),
      calls: r._count,
    }))
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 10);
  const totalTokens = ai.reduce((s, r) => s + r.tokens, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">Gyms joining</CardTitle>
          <CardDescription>
            {joined[5].value} this month · {gyms.length} in total
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BarChart data={joined} label="New gyms per month, last 6 months" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">Trial to paid</CardTitle>
          <CardDescription>
            {conversion == null
              ? "No trials have ended yet."
              : `${conversion}% overall (${converted} of ${ended.length} ended trials paid)`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BarChart data={convByMonth} format={(v) => `${v}%`} label="Trial-to-paid % by signup month" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl">AI use per gym</CardTitle>
          <CardDescription>
            This month · {fmt(totalTokens)} tokens
            {rate ? ` · ≈ ₹${fmt(Math.round((totalTokens / 1e6) * rate))}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {ai.length === 0 && <p className="text-muted-foreground">No AI use yet this month.</p>}
          {ai.map((r) => (
            <Link
              key={r.id}
              href={`/superadmin/gyms/${r.id}`}
              className="hover:bg-muted grid gap-1 rounded-lg px-2 py-1.5"
            >
              <span className="flex justify-between gap-2">
                <span className="truncate">{r.name}</span>
                <span className="tabular-nums">
                  {fmt(r.tokens)}
                  {rate ? ` · ≈ ₹${fmt(Math.round((r.tokens / 1e6) * rate))}` : ""}
                </span>
              </span>
              <span className="bg-muted h-1.5 overflow-hidden rounded-full">
                <span
                  className="bg-primary block h-full rounded-full"
                  style={{ width: `${totalTokens ? Math.max(2, (r.tokens / totalTokens) * 100) : 0}%` }}
                />
              </span>
            </Link>
          ))}
          {!rate && ai.length > 0 && (
            <p className="text-muted-foreground text-xs">
              Set AI_COST_INR_PER_M_TOKENS to see an estimated cost.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
