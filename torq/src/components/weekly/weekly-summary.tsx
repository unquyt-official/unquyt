import Link from "next/link";
import { CalendarCheck } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DayStats } from "@/lib/tracking";
import { streak } from "@/lib/tracking";
import { ShareButton } from "./share-button";

/** Last 7 days in one card, with a ready-to-share message. */
export function WeeklySummary({
  history,
  visits,
  firstName,
  compact = false,
}: {
  history: DayStats[];
  visits: number;
  firstName: string;
  compact?: boolean;
}) {
  const week = history.slice(-7);
  const before = history.slice(-14, -7);
  const workouts = week.filter((d) => d.workoutDone).length;
  const foodDays = week.filter((d) => d.calories > 0);
  const avgCal = foodDays.length
    ? Math.round(foodDays.reduce((s, d) => s + d.calories, 0) / foodDays.length)
    : 0;
  const lastW = [...week].reverse().find((d) => d.weightKg != null)?.weightKg ?? null;
  const prevW =
    [...before].reverse().find((d) => d.weightKg != null)?.weightKg ??
    week.find((d) => d.weightKg != null)?.weightKg ??
    null;
  const change =
    lastW != null && prevW != null ? Math.round((lastW - prevW) * 10) / 10 : null;
  const days = streak(history);
  const loggedDays = week.filter((d) => d.logged).length;

  const items = [
    { label: "Workouts", value: `${workouts}` },
    { label: "Gym visits", value: `${visits}` },
    { label: "Avg calories", value: avgCal ? avgCal.toLocaleString("en-IN") : "—" },
    {
      label: "Weight",
      value: change == null ? "—" : `${change > 0 ? "+" : ""}${change} kg`,
    },
    { label: "Day streak", value: `${days}` },
  ];
  const text = [
    `My week on UnQuyt 💪`,
    `🏋️ ${workouts} workout${workouts === 1 ? "" : "s"} · 📍 ${visits} gym visit${visits === 1 ? "" : "s"}`,
    avgCal ? `🍽️ ${avgCal.toLocaleString("en-IN")} kcal a day on average` : null,
    change != null ? `⚖️ ${change > 0 ? "+" : ""}${change} kg this week` : null,
    days ? `🔥 ${days}-day streak` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const verdict =
    workouts >= 4
      ? `Brilliant week, ${firstName}! 🏆`
      : workouts >= 2
        ? `Solid week, ${firstName}. Aim for one more workout next week.`
        : loggedDays
          ? `A quiet week. Next week, try for 3 workouts.`
          : `Nothing logged this week yet. Start with one workout.`;

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="text-primary size-5" /> Your week
        </CardTitle>
        <CardDescription>{verdict}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {items.map((i) => (
            <li key={i.label} className="bg-background/60 rounded-xl p-3 text-center">
              <p className="font-heading text-xl font-bold tabular-nums">{i.value}</p>
              <p className="text-muted-foreground text-xs">{i.label}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-3">
          <ShareButton text={text} label="Share my week" />
          {compact && (
            <Link href="/member/progress" className="text-primary self-center text-sm font-medium hover:underline">
              See all progress →
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
