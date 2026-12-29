"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Download, FileUp } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { parseCsv } from "@/lib/csv";
import { importMembers, type ImportRow } from "./actions";

type Plan = { id: string; name: string };
type Checked = { row: ImportRow; problems: string[] };

const SAMPLE =
  "Name,Phone,Email,Gender,Plan,Start date\n" +
  "Ravi Kumar,9876543210,ravi@example.com,Male,Monthly,2026-12-01\n" +
  "Priya Sharma,9123456780,,Female,Quarterly,15/11/2026\n";

const HEAD: Record<string, keyof ImportRow> = {
  name: "fullName", "full name": "fullName", member: "fullName", "member name": "fullName",
  phone: "phone", mobile: "phone", "mobile number": "phone", "phone number": "phone", contact: "phone",
  email: "email", "e-mail": "email", "email id": "email",
  gender: "gender", sex: "gender",
  plan: "planId", package: "planId", membership: "planId",
  "start date": "startDate", start: "startDate", "joining date": "startDate", "joined on": "startDate", doj: "startDate",
};

/** "2026-12-01", "01/12/2026", "1-12-2026" -> "2026-12-01" (Indian day-first). */
function toIso(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return Number.isNaN(Date.parse(iso)) ? null : iso;
  }
  return null;
}

function check(cells: string[][], plans: Plan[]): Checked[] {
  const [header, ...body] = cells;
  const cols = header.map((h) => HEAD[h.toLowerCase().replace(/\*/g, "").trim()]);
  return body.map((r) => {
    const get = (k: keyof ImportRow) => {
      const i = cols.indexOf(k);
      return i >= 0 ? (r[i] ?? "").trim() : "";
    };
    const problems: string[] = [];
    const fullName = get("fullName");
    if (fullName.length < 2) problems.push("name missing");
    const rawPhone = get("phone").replace(/[\s()-]/g, "").replace(/^(\+?91)(?=\d{10}$)/, "");
    const phone = rawPhone || null;
    if (phone && !/^[6-9]\d{9}$/.test(phone)) problems.push("phone not a 10-digit mobile");
    const email = get("email").toLowerCase() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push("email not valid");
    const g = get("gender").toLowerCase();
    const gender = g.startsWith("m") ? "MALE" : g.startsWith("f") ? "FEMALE" : g ? "OTHER" : null;
    const planName = get("planId").toLowerCase();
    const plan = planName ? plans.find((p) => p.name.toLowerCase() === planName) : undefined;
    if (planName && !plan) problems.push(`no plan called "${get("planId")}"`);
    const startRaw = get("startDate");
    const startDate = toIso(startRaw);
    if (startRaw && !startDate) problems.push("start date not understood");
    if (plan && !startDate) problems.push("plan needs a start date");
    return {
      row: { fullName, phone, email, gender, planId: plan?.id ?? null, startDate: plan ? startDate : null },
      problems,
    };
  });
}

export function ImportForm({ plans, maxRows }: { plans: Plan[]; maxRows: number }) {
  const [rows, setRows] = useState<Checked[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<{ created: number; skipped: string[] } | null>(null);
  const [pending, start] = useTransition();
  const good = useMemo(() => rows?.filter((r) => !r.problems.length) ?? [], [rows]);

  async function onFile(f: File | undefined) {
    setResult(null);
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) {
      toast.error("Save the Excel sheet as CSV first: File → Save As → CSV.");
      return;
    }
    if (f.size > 2_000_000) {
      toast.error("That file is too big (2 MB max).");
      return;
    }
    const cells = parseCsv(await f.text());
    if (cells.length < 2) {
      toast.error("The file has no member rows.");
      return;
    }
    const checked = check(cells, plans);
    if (!checked.some((r) => r.row.fullName)) {
      toast.error('Couldn\'t find a "Name" column. Use the sample file\'s headings.');
      return;
    }
    setFileName(f.name);
    setRows(checked.slice(0, maxRows));
    if (checked.length > maxRows) toast.warning(`Only the first ${maxRows} rows will be imported.`);
  }

  const sampleHref = `data:text/csv;charset=utf-8,${encodeURIComponent(SAMPLE)}`;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className={buttonVariants({ size: "lg" }) + " cursor-pointer"}>
          <FileUp /> Choose CSV file
          <input
            type="file"
            accept=".csv,text/csv,.xls,.xlsx"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        <a href={sampleHref} download="unquyt-members-sample.csv" className={buttonVariants({ variant: "outline" })}>
          <Download /> Sample file
        </a>
        {fileName && <span className="text-muted-foreground text-sm">{fileName}</span>}
      </div>

      {result && (
        <div className="bg-primary/5 border-primary/30 grid gap-2 rounded-xl border p-4">
          <p className="font-medium">
            Imported {result.created} member{result.created === 1 ? "" : "s"} ✅
          </p>
          {result.skipped.length > 0 && (
            <ul className="text-muted-foreground list-disc pl-5 text-sm">
              {result.skipped.slice(0, 20).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
          <Link href="/owner/members" className="text-primary text-sm font-medium hover:underline">
            See members →
          </Link>
        </div>
      )}

      {rows && !result && (
        <>
          <p className="text-sm">
            <b>{good.length}</b> ready to import
            {rows.length - good.length > 0 && (
              <>
                {" "}· <span className="text-destructive">{rows.length - good.length} with problems (skipped)</span>
              </>
            )}
          </p>
          <div className="max-h-[420px] overflow-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 sticky top-0 text-left">
                <tr>
                  <th className="p-2">#</th>
                  <th className="p-2">Name</th>
                  <th className="p-2">Phone</th>
                  <th className="hidden p-2 sm:table-cell">Plan</th>
                  <th className="p-2">Check</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t">
                    <td className="text-muted-foreground p-2">{i + 1}</td>
                    <td className="p-2">{r.row.fullName || "—"}</td>
                    <td className="p-2">{r.row.phone ?? "—"}</td>
                    <td className="hidden p-2 sm:table-cell">
                      {plans.find((p) => p.id === r.row.planId)?.name ?? "—"}
                      {r.row.startDate && ` from ${r.row.startDate}`}
                    </td>
                    <td className="p-2">
                      {r.problems.length ? (
                        <span className="text-destructive text-xs">{r.problems.join(", ")}</span>
                      ) : (
                        <Badge variant="outline">OK</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            size="lg"
            className="w-fit"
            loading={pending}
            disabled={!good.length}
            onClick={() =>
              start(async () => {
                const r = await importMembers(good.map((g) => g.row));
                if (r.ok) {
                  setResult(r);
                  toast.success(`Imported ${r.created} members`);
                } else toast.error(r.error);
              })
            }
          >
            Import {good.length} member{good.length === 1 ? "" : "s"}
          </Button>
        </>
      )}
    </div>
  );
}
