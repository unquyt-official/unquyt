import type { Metadata } from "next";
import { IndianRupee, TrendingDown, TrendingUp, Wallet } from "lucide-react";

import { BarChart } from "@/components/charts/bar-chart";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { expensesByMonth, revenueByMonth } from "@/lib/dashboard";
import { formatDate, formatInr, toDateInput } from "@/lib/labels";
import { todayIST } from "@/lib/membership";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { deleteExpense } from "./actions";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./categories";
import { ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "Expenses · UnQuyt" };

export default async function ExpensesPage() {
  const { gymId } = await requireOwner();
  const today = todayIST();
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const [revenue, spent, recent, byCat] = await Promise.all([
    revenueByMonth(gymId, today),
    expensesByMonth(gymId, today),
    prisma.expense.findMany({
      where: { gymId },
      orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
      take: 60,
    }),
    prisma.expense.groupBy({
      by: ["category"],
      where: { gymId, spentOn: { gte: first } },
      _sum: { amountInr: true },
    }),
  ]);
  const fees = revenue.at(-1)?.value ?? 0;
  const costs = spent.at(-1)?.value ?? 0;
  const profit = revenue.map((r, i) => ({
    label: r.label,
    value: Math.max(0, r.value - (spent[i]?.value ?? 0)),
  }));
  const label = (c: string) =>
    EXPENSE_CATEGORIES[c as ExpenseCategory] ?? c;
  const categories = Object.entries(EXPENSE_CATEGORIES).map(([value, l]) => ({
    value,
    label: l,
  }));

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="Expenses"
        description="Record rent, salaries and other costs to see what the gym really earns."
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={IndianRupee} label="Fees this month" value={formatInr(fees)} />
        <StatCard icon={TrendingDown} label="Expenses this month" value={formatInr(costs)} />
        <StatCard
          icon={fees - costs < 0 ? TrendingDown : TrendingUp}
          featured
          label="Profit this month"
          value={formatInr(fees - costs)}
        />
        <StatCard
          icon={Wallet}
          label="Biggest cost"
          value={
            byCat.length
              ? label(
                  [...byCat].sort(
                    (a, b) => (b._sum.amountInr ?? 0) - (a._sum.amountInr ?? 0),
                  )[0].category,
                )
              : "—"
          }
        />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Profit per month</CardTitle>
              <CardDescription>Fees collected minus expenses, last 6 months.</CardDescription>
            </CardHeader>
            <CardContent>
              <BarChart
                data={profit}
                format={(v) => formatInr(v)}
                label="Profit per month, last 6 months"
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent expenses</CardTitle>
            </CardHeader>
            <CardContent>
              {recent.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  No expenses yet. Start with this month&apos;s rent.
                </p>
              ) : (
                <ul className="divide-y">
                  {recent.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {formatInr(e.amountInr)} · {label(e.category)}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {formatDate(e.spentOn)}
                          {e.note && ` · ${e.note}`}
                        </p>
                      </div>
                      <ConfirmDelete
                        id={e.id}
                        action={deleteExpense}
                        title="Delete this expense?"
                        description={`${formatInr(e.amountInr)} · ${label(e.category)} on ${formatDate(e.spentOn)}`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Add an expense</CardTitle>
          </CardHeader>
          <CardContent>
            <ExpenseForm categories={categories} today={toDateInput(today)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
