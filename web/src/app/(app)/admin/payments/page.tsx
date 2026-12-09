"use client";

import { useMemo, useState } from "react";
import { CreditCardIcon, Loader2Icon, RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";
import { api, useApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/session";
import { EmptyState, ErrorNote, LoadingRows, PageHeader, Segmented, Switch, TablePanel } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Kind = "cash" | "card" | "platform";
type Row = { branchId: string; branch: string; code: string; name: string; label: string; kind: Kind; isOff: boolean; platforms: string | null; set: boolean; isNew: boolean };
const KIND_LABEL: Record<Kind, string> = { cash: "Cash", card: "Card type", platform: "Platform" };
const field = "h-10 rounded-xl border bg-card px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/40 dark:bg-input/30";

/**
 * Payments (Administration): every FACTS payment method of every branch, as read from FACTS. Its type, set once for the company
 * by its name without the location code (Visa Card at every branch): Cash (the branch's cash bills post with it), Card type (the
 * cashier picks it when paying by card) or Platform (chosen for a platform on Delivery platforms). Per branch only whether it's on
 * there. A method read lately whose type nobody set is marked NEW; until set, its type is taken from its name.
 */
export default function PaymentsPage() {
  const { can } = useSession();
  const manage = can("branch.manage");
  const list = useApi<Row[]>(manage ? "/erp/payment-modes/setup" : null);
  const [branch, setBranch] = useState("all");
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const branches = useMemo(() => [...new Set(rows.map((r) => r.branch))], [rows]);
  const shown = rows.filter((r) => (branch === "all" || r.branch === branch) && (kind === "all" || r.kind === kind)
    && (!q || `${r.branch} ${r.name} ${r.platforms ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));
  const others = (r: Row) => rows.filter((x) => x.label.trim().toLowerCase() === r.label.trim().toLowerCase()).length - 1;

  async function act(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast.success(ok); list.reload(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  const setType = (r: Row, k: Kind) => act(`${r.branchId}|${r.code}`, () => api("/erp/payment-modes/type", "PUT", { label: r.label, kind: k }),
    `${r.label}: ${KIND_LABEL[k]}${others(r) > 0 ? " at every branch" : ""}.`);
  const setOn = (r: Row, on: boolean) => act(`${r.branchId}|${r.code}`, () => api(`/erp/payment-modes/${r.branchId}/${encodeURIComponent(r.code)}/off`, "PUT", { off: !on }),
    `${r.name} ${on ? "switched on" : "switched off"} at ${r.branch}.`);
  const read = () => act("read", () => api("/erp/sync/payment-modes", "POST"), "FACTS payment methods read.");

  return (
    <div>
      <PageHeader title="Payments" icon={CreditCardIcon} module="admin" count={rows.length || undefined}
        description="Every FACTS payment method of every branch. Its type is the same at every branch: Cash, a Card type the cashier picks when paying by card, or a Platform's (chosen for it on Delivery platforms). Switch one off where a branch doesn't take it."
        actions={manage && (
          <Button size="lg" variant="outline" disabled={!!busy} onClick={() => void read()}>
            {busy === "read" ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />} Read FACTS payment methods
          </Button>
        )} />
      {!manage ? <EmptyState icon={CreditCardIcon} title="Not for your role" module="admin">Payments are set up by whoever manages branches.</EmptyState> : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select className={field} value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Branch">
              <option value="all">All branches</option>
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <select className={field} value={kind} onChange={(e) => setKind(e.target.value as "all" | Kind)} aria-label="Type">
              <option value="all">All types</option>
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
            <input className={cn(field, "min-w-56 flex-1 sm:max-w-xs")} placeholder="Search a payment method or platform" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <ErrorNote message={list.error} />
          {list.loading && !list.data ? <LoadingRows rows={6} /> : !shown.length ? (
            <EmptyState icon={CreditCardIcon} title={rows.length ? "Nothing matches" : "No FACTS payment methods read yet"} module="admin" compact>
              {rows.length ? "Try another branch, type or word." : "A branch needs its FACTS location (Companies & branches); then tap Read FACTS payment methods."}
            </EmptyState>
          ) : (
            <TablePanel>
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="pl-5">Branch</TableHead>
                  <TableHead>FACTS payment method</TableHead>
                  <TableHead>Type (all branches)</TableHead>
                  <TableHead className="pr-5 text-center">On at this branch</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {shown.map((r) => {
                    const key = `${r.branchId}|${r.code}`;
                    return (
                      <TableRow key={key} className={cn(r.isOff && "opacity-60")}>
                        <TableCell className="pl-5 font-mono text-sm">{r.branch}</TableCell>
                        <TableCell>
                          <span className="font-medium">{r.name}</span>
                          {r.isNew && <span className="ml-2 rounded-md bg-amber-100 px-1.5 py-0.5 text-[0.65rem] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">NEW</span>}
                          {r.platforms && <span className="block text-xs text-muted-foreground">Used by {r.platforms}</span>}
                        </TableCell>
                        <TableCell>
                          <Segmented id={`type-${key}`} value={r.kind} size="sm" onChange={(k) => void setType(r, k)}
                            options={(Object.keys(KIND_LABEL) as Kind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
                          <span className="block pt-1 text-xs text-muted-foreground">
                            {r.set ? "Set" : "From its name"}{others(r) > 0 ? ` · same at ${others(r)} other branch${others(r) === 1 ? "" : "es"}` : ""}
                          </span>
                        </TableCell>
                        <TableCell className="pr-5 text-center">
                          {busy === key ? <Loader2Icon className="mx-auto size-4 animate-spin" />
                            : <div className="flex justify-center"><Switch on={!r.isOff} label={`${r.name} at ${r.branch}`} onChange={(on) => void setOn(r, on)} /></div>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TablePanel>
          )}
        </>
      )}
    </div>
  );
}
