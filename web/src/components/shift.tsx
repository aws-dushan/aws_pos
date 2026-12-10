"use client";

import { useState } from "react";
import { ArrowDownToLineIcon, ArrowUpFromLineIcon, DownloadIcon, LandmarkIcon, PrinterIcon, VaultIcon } from "lucide-react";
import { toast } from "sonner";
import { api, newKey } from "@/lib/api";
import { cn } from "@/lib/utils";
import { fmtIn } from "@/lib/num";
import { openDrawerForCash, printReceipt, type ReceiptLine } from "@/lib/device";
import { downloadReportPdf } from "@/lib/report-pdf";
import { cardLabel, METHOD_LABEL, TYPE_LABEL, type OrderType, type PayMethod } from "@/lib/pos";
import { Numpad } from "@/components/numpad";
import { Segmented } from "@/components/kit";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

/*
 * Shifts on the till (REQ DAY-03 … DAY-06): the opening float counted by denomination, cash in / out / safe drops, the X report
 * while open, and the blind closing count (the cashier doesn't see what's expected until it's counted).
 */

const money = (n: number) => fmtIn(n, 2);

export type DayRow = { id: string; date: string; status: "open" | "closed"; openedAt: string; openedByName: string | null; closedAt: string | null; closedByName: string | null; reopened: number };
export type ShiftStatus = "open" | "closed" | "needs_approval" | "not_counted";
export type ShiftRow = {
  id: string; registerId: string; registerName: string; userId: string; userName: string; status: ShiftStatus; openedAt: string; openingFloat: number;
  floatExpected: number; closedAt: string | null; expectedCash: number | null; countedCash: number | null; variance: number | null; note: string | null; approvedByName: string | null;
  /** The till's drawer is shared: several cashiers work in this shift. */
  sharedDrawer?: boolean;
  /** The till's last closing count this shift opened against (first shift of a day), and why the count differed. */
  lastClose?: number | null; lastCloseAt?: string | null; lastCloseBy?: string | null; openingReason?: string | null;
};
/** What a shift opened on this till now is counted against: the till's last closing count (counted, or what it should have held). */
export type LastClose = { amount: number; at: string; by: string; counted: boolean };
/** A cash movement in a shift: in, out, a drop to the safe, or a bank deposit straight from the drawer. */
export type MoveKind = "in" | "out" | "drop" | "deposit";
export type ShiftReport = {
  kind: "X" | "Z"; shift: ShiftRow; expected: number; orders: number;
  cash: { openingFloat: number; cashSales: number; cashRefunds: number; cashIn: number; cashOut: number; drops: number; deposits?: number; expected: number };
  payments: PayLine[];
  /** Orders paid in the shift by type, each delivery platform apart (reports from before it have none). */
  byType?: TypeLine[];
  movements: { kind: MoveKind; amount: number; reason: string; at: string }[];
  /** Who took what (payments less refunds given): several names on a shared drawer. */
  byCashier?: { name: string; cash: number; total: number; payments: number }[];
  /** The branch's cash to bank on the shift's day (still to deposit). */
  toBank?: ToBank | null;
  /** Future orders' advances taken, used and given back in the shift (reports from before have none). */
  advances?: AdvanceReport | null;
};
export type DayReport = {
  date: string; status: string; netSales: number; variance: number; depositTotal: number;
  sales: { orders: number; gross: number; net: number; vat: number; discounts: number; serviceCharge: number; guests: number };
  refunds: { count: number; total: number; vat: number };
  byType: TypeLine[];
  payments: PayLine[];
  voids: { count: number; value: number };
  shifts: { id: string; registerName: string; userName: string; status: ShiftStatus; openingFloat: number; expectedCash: number | null; countedCash: number | null; variance: number | null }[];
  /** `fromRegister`: taken straight from that drawer during a shift; none: from the safe. */
  deposits: { amount: number; bagNo: string | null; takenBy: string; at: string; fromRegister?: string | null; factsStatus?: string | null; factsDoc?: string | null }[];
  /** The day's cash over all its shifts (older stored Z reports don't have it). */
  cash?: {
    openingFloat: number; cashSales: number; cashRefunds: number; cashIn: number; cashOut: number; drops: number; deposits?: number; expected: number; counted: number; uncounted: number;
    /** Taken out (positive) or put in between shifts on the same till: the last count less the next float (reports since 25 Oct). */
    shiftChange?: number;
    /** Tills whose first shift was counted against their last closing count; openingDiff: opened − last close, summed. */
    openingDiff?: number;
    openingChecks?: { register: string; lastClose: number; opened: number; reason: string | null }[];
    movements: { kind: MoveKind; amount: number; reason: string; register: string | null; by: string | null; at: string }[];
  };
  openOrders: { count: number; value: number };
  wastage?: { count: number; value: number };
  /** Items given away for marketing (posted in FACTS as an MCV50 once approved). */
  marketing?: { count: number; value: number };
  noSales?: number;
  /** The branch's cash to bank on that day (still to deposit). */
  toBank?: ToBank | null;
  /** Future orders' advances taken, used and given back that day (reports from before have none). */
  advances?: AdvanceReport | null;
};
export type DayInfo = {
  dayControl: "manual" | "automatic" | "cashier"; defaultFloat: number; tolerance: number; openOrdersAtClose: "carry" | "void_unsent"; autoOpen: string; autoClose: string;
  day: DayRow | null; shifts: ShiftRow[]; pending: ShiftRow[]; myShiftId: string | null; registerId: string | null; report: DayReport | null;
  recent: (DayRow & { z: DayReport | null; toBank?: ToBank | null; advances?: AdvanceReport | null })[]; canManage: boolean; canReopen: boolean; canDeposit: boolean;
  /** Automatic close: when the day closes (with any delay); closingAt: the countdown is on and ends then. */
  closesAt: string | null; closingAt: string | null; delayedMinutes: number; canDelay: boolean; delayStep: number;
  /** A shift opened on this till now is counted against this (null: against the usual float). */
  lastClose?: LastClose | null;
};

export const SHIFT_STATUS: Record<ShiftStatus, string> = { open: "Open", closed: "Closed", needs_approval: "Needs approval", not_counted: "Not counted" };

/** UAE dirham notes and coins, largest first. */
const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1, 0.5, 0.25];
type Counts = Record<string, number>;
const countTotal = (c: Counts) => Math.round(DENOMS.reduce((t, d) => t + d * (c[String(d)] ?? 0), 0) * 100) / 100;

/** Counting the drawer by denomination: tap a note or coin, type how many on the pad. The total adds up as you go. */
function CashCount({ counts, onChange, currency, onLast }: { counts: Counts; onChange: (c: Counts) => void; currency: string; onLast?: () => void }) {
  const [sel, setSel] = useState("100");
  const typed = counts[sel] ? String(counts[sel]) : "";
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_15rem]">
      <div className="grid grid-cols-3 gap-2 content-start">
        {DENOMS.map((d) => {
          const k = String(d), n = counts[k] ?? 0, on = sel === k;
          return (
            <button key={k} type="button" onClick={() => setSel(k)}
              className={cn("flex h-16 flex-col items-start justify-center rounded-xl border px-3 text-left transition-[transform,background-color] active:scale-[0.96]",
                on ? "border-primary bg-primary/8 ring-2 ring-primary/30" : "bg-card hover:bg-muted")}>
              <span className="font-heading text-[0.95rem] font-semibold">{d >= 1 ? d : d.toFixed(2)}{d >= 5 ? "" : " coin"}</span>
              <span className={cn("text-xs tabular-nums", n ? "text-foreground" : "text-muted-foreground")}>{n ? `× ${n} = ${money(n * d)}` : "—"}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border bg-muted/50 px-4 py-3">
          <div className="text-xs text-muted-foreground">How many of {Number(sel) >= 1 ? sel : Number(sel).toFixed(2)}?</div>
          <div className="font-heading text-2xl font-semibold tabular-nums">{typed || "0"}</div>
        </div>
        <Numpad value={typed} decimals={0} max={4} onChange={(v) => onChange({ ...counts, [sel]: Number(v || 0) })}
          onEnter={() => { const i = DENOMS.findIndex((d) => String(d) === sel); if (i < DENOMS.length - 1) setSel(String(DENOMS[i + 1])); else onLast?.(); }} />
        <div className="flex items-baseline justify-between border-t pt-3">
          <span className="font-medium">Total</span>
          <span className="font-heading text-2xl font-semibold tabular-nums"><span className="mr-1 text-xs text-muted-foreground">{currency}</span>{money(countTotal(counts))}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Opening a shift on this till: count the float. The till's first shift of the day is counted against its last closing count, and a
 * different count needs a reason; otherwise (no last close) a difference to the branch's usual float is fine but recorded.
 */
export function OpenShiftDialog({ open, defaultFloat, lastClose, currency, onClose, onDone }: {
  open: boolean; defaultFloat: number; lastClose?: LastClose | null; currency: string; onClose: () => void; onDone: () => void;
}) {
  const [counts, setCounts] = useState<Counts>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const total = countTotal(counts);
  const against = lastClose ? lastClose.amount : defaultFloat;
  const diff = Math.round((total - against) * 100) / 100;
  // A branch that keeps no float (default 0, e.g. a cloud kitchen) opens with 0; elsewhere the float is counted.
  const needReason = !!lastClose && diff !== 0;
  const ready = (total > 0 || defaultFloat === 0 || (!!lastClose && lastClose.amount === 0)) && (!needReason || reason.trim().length > 0);
  async function submit() {
    if (!ready) return;
    setBusy(true);
    try {
      await api("/shifts/open", "POST", { openingFloat: total, counts, reason: needReason ? reason.trim() : null });
      toast.success("Shift open");
      setCounts({}); setReason("");
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Open your shift</DialogTitle>
          <DialogDescription>
            {lastClose
              ? <>Count the cash in the drawer. This till last closed with <b className="tabular-nums">{currency} {money(lastClose.amount)}</b>{lastClose.counted ? "" : " (not counted: what it should have held)"} · {new Date(lastClose.at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {lastClose.by}.</>
              : <>Count the float in the drawer. The usual float here is {currency} {money(defaultFloat)}.</>}
          </DialogDescription>
        </DialogHeader>
        <CashCount counts={counts} onChange={setCounts} currency={currency} onLast={() => { if (!busy) void submit(); }} />
        {(total > 0 || needReason || ready) && (diff === 0
          ? <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">✓ Same as {lastClose ? "the last closing count" : "the usual float"}</p>
          : lastClose
            ? <div className="grid gap-2">
                <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">{money(Math.abs(diff))} {diff < 0 ? "less" : "more"} than the last closing count. Give a reason: it shows on the day report.</p>
                <Input id="open-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (needed), e.g. Taken to the office overnight" className="h-11" />
              </div>
            : <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">{diff > 0 ? "More" : "Less"} than the usual float by {money(Math.abs(diff))}. It will be noted.</p>)}
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={onClose}>Not now</Button>
          <Button className="h-12 min-w-40" disabled={busy || !ready} onClick={() => void submit()}>Open shift · {money(total)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The cash in that is owed to the bank, not float (it is added to Cash to bank). */
const TO_BANK = "Cash to deposit to bank";
const MOVE_REASONS = { in: ["Change from the safe", "Float top-up"], out: ["Supplier paid", "Petty cash", "Staff advance"], drop: ["Safe drop"] };

/** Cash put in, taken out, dropped to the safe, or taken to the bank during the shift. */
export function CashMoveDialog({ shiftId, currency, onClose, onDone }: { shiftId: string | null; currency: string; onClose: () => void; onDone: () => void }) {
  const { can, me } = useSession();
  const canDeposit = can("day.deposit") || can("day.manage");
  // No tab is picked when the dialog opens: the cashier chooses Safe drop, Cash in, Cash out or Bank deposit every time, so a bank
  // deposit is not saved as a safe drop by leaving the first tab on.
  const [kind, setKind] = useState<"in" | "out" | "drop" | "deposit" | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [bagNo, setBagNo] = useState("");
  const [takenBy, setTakenBy] = useState("");
  const [busy, setBusy] = useState(false);
  // A cash in owed to the bank (not float): the box then takes an optional note, kept as the remark on Cash to bank.
  const [toBank, setToBank] = useState(false);
  const deposit = kind === "deposit";
  const bank = kind === "in" && toBank;
  // Each time it opens: nothing picked, nothing typed.
  const [openFor, setOpenFor] = useState(shiftId);
  if (openFor !== shiftId) { setOpenFor(shiftId); setKind(null); setAmount(""); setReason(""); setBagNo(""); setTakenBy(""); setToBank(false); }
  const ready = !!kind && Number(amount) > 0 && (deposit ? bagNo.trim() && takenBy.trim() : bank || reason.trim());
  async function submit() {
    setBusy(true);
    try {
      if (deposit) await api(`/shifts/${shiftId}/deposit`, "POST", { amount: Number(amount), bagNo: bagNo.trim(), takenBy: takenBy.trim() });
      else if (bank) await api(`/shifts/${shiftId}/cash`, "POST", { kind, amount: Number(amount), reason: `${TO_BANK}${reason.trim() ? ` · ${reason.trim()}` : ""}`, toBank: true });
      else await api(`/shifts/${shiftId}/cash`, "POST", { kind, amount: Number(amount), reason });
      // Money goes into or out of the drawer, so it opens.
      void openDrawerForCash();
      toast.success(bank ? "Cash in recorded, owed to the bank" : kind === "in" ? "Cash in recorded" : kind === "out" ? "Cash out recorded" : deposit ? "Bank deposit recorded" : "Safe drop recorded");
      setKind(null); setAmount(""); setReason(""); setBagNo(""); setTakenBy(""); setToBank(false);
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Dialog open={!!shiftId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Cash in or out</DialogTitle><DialogDescription>Every movement is counted in the shift and shows in its report.</DialogDescription></DialogHeader>
        <Segmented id="cash-kind" value={kind} onChange={(k) => { setKind(k); setReason(""); setToBank(false); if (k === "deposit" && !takenBy) setTakenBy(me.user.displayName); }} className="w-full"
          options={[{ value: "drop", label: "Safe drop", icon: VaultIcon }, { value: "in", label: "Cash in", icon: ArrowDownToLineIcon }, { value: "out", label: "Cash out", icon: ArrowUpFromLineIcon },
            ...(canDeposit ? [{ value: "deposit" as const, label: "Bank deposit", icon: LandmarkIcon }] : [])]} />
        <div className="rounded-xl border bg-muted/50 px-4 py-3 text-right font-heading text-3xl font-semibold tabular-nums"><span className="mr-1 text-sm text-muted-foreground">{currency}</span>{amount || "0"}</div>
        <Numpad value={amount} onChange={setAmount} onEnter={() => { if (!busy && ready) void submit(); }} />
        {!kind ? (
          <p className="text-center text-sm text-muted-foreground">Pick what this is first: Safe drop, Cash in, Cash out or Bank deposit.</p>
        ) : deposit ? (
          <>
            <Input value={bagNo} onChange={(e) => setBagNo(e.target.value)} maxLength={50} placeholder="Bag or bank slip number (required)" aria-required className="h-11" />
            <Input value={takenBy} onChange={(e) => setTakenBy(e.target.value)} placeholder="Taken by (name or cash-in-transit company)" className="h-11" />
            <p className="text-xs text-muted-foreground">Leaves the drawer and is recorded as the day&apos;s bank deposit.</p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {MOVE_REASONS[kind as keyof typeof MOVE_REASONS].map((r) => (
                <button key={r} type="button" onClick={() => { setReason(r); setToBank(false); }}
                  className={cn("h-10 rounded-full border px-4 text-sm active:scale-[0.97]", !bank && reason === r ? "border-primary bg-primary/10 text-primary" : "bg-card hover:bg-muted")}>{r}</button>
              ))}
              {kind === "in" && (
                <button type="button" onClick={() => { setToBank(true); setReason(""); }}
                  className={cn("h-10 rounded-full border px-4 text-sm active:scale-[0.97]", bank ? "border-primary bg-primary/10 text-primary" : "bg-card hover:bg-muted")}>{TO_BANK}</button>
              )}
            </div>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={bank ? "Note (optional), e.g. Balance from before ONE POS" : "Reason"} className="h-11" />
            {bank && <p className="text-xs text-muted-foreground">Goes into the drawer and is added to what this branch owes the bank (Cash to bank). Any other reason is float.</p>}
          </>
        )}
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={onClose}>Cancel</Button>
          <Button className="h-12 min-w-32" disabled={busy || !ready} onClick={() => void submit()}>Record</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Closing the shift with a blind count (REQ DAY-05). After counting, the report shows the variance. */
export function CloseShiftDialog({ shiftId, currency, onClose, onDone }: { shiftId: string | null; currency: string; onClose: () => void; onDone: (r: ShiftReport) => void }) {
  const [counts, setCounts] = useState<Counts>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const total = countTotal(counts);
  async function submit() {
    setBusy(true);
    try {
      const r = await api<ShiftReport>(`/shifts/${shiftId}/close`, "POST", { countedCash: total, counts, note });
      setCounts({}); setNote("");
      onDone(r);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Dialog open={!!shiftId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Close your shift</DialogTitle>
          <DialogDescription>Count everything in the drawer. You&apos;ll see the difference to what&apos;s expected once you close.</DialogDescription>
        </DialogHeader>
        <CashCount counts={counts} onChange={setCounts} currency={currency} onLast={() => { if (!busy) void submit(); }} />
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="h-11" />
        <DialogFooter>
          <Button variant="outline" className="h-12" onClick={onClose}>Cancel</Button>
          <Button className="h-12 min-w-40" disabled={busy} onClick={() => void submit()}>Close shift · {money(total)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


/** An order type's line; `platform`: a delivery platform's orders (null: not a platform's; missing: a report from before the split). */
type TypeLine = { type: OrderType; platform?: string | null; orders: number; amount: number };
/** Talabat, Deliveroo… by name; the branch's own delivery as "Own delivery" once platforms are split out. */
const typeLabel = (t: TypeLine) => t.platform ?? (t.type === "delivery" && "platform" in t ? "Own delivery" : TYPE_LABEL[t.type] ?? t.type);
/** A payment method's line; `platform`: a platform payment's platform, `cardType`: a card payment's FACTS card type. */
type PayLine = { method: PayMethod; kind: "payment" | "refund"; platform?: string | null; cardType?: string | null; amount: number; count?: number };
/** A payment method's label: platform payments by platform ("Talabat"), card payments by card type ("Card · VISA CARD"). */
const methodLabel = (p: PayLine) => (p.method === "platform" && p.platform ? p.platform
  : p.method === "card" && p.cardType ? `Card · ${cardLabel(p.cardType)}` : METHOD_LABEL[p.method] ?? p.method);

/** A branch's cash to bank on the report's day: brought forward, that day's cash, amounts added, deposits, and still to deposit. */
export type ToBank = { broughtForward: number; cash: number; added: number; deposited: number; stillToDeposit: number; floatPerTill?: number };

const small = (text: string): ReceiptLine => ({ text: `   ${text}`, size: "small" });
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${money(Math.abs(n))}`;
const dayLabel = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/**
 * Block 1, what was sold: each order type, the delivery platforms together on one line (named underneath). `t.platform` set = a
 * platform's orders; reports from before platforms were split have none.
 */
function soldLines(types: TypeLine[]): ReceiptLine[] {
  const out: ReceiptLine[] = [];
  const plats = types.filter((t) => t.platform);
  for (const t of types.filter((x) => !x.platform)) out.push({ text: `   ${typeLabel(t)} (${t.orders})`, right: money(t.amount) });
  if (plats.length) {
    out.push({ text: `   Delivery platforms (${plats.reduce((n, t) => n + t.orders, 0)})`, right: money(plats.reduce((n, t) => n + t.amount, 0)) });
    out.push(small(`   ${plats.map((t) => `${t.platform} ${t.orders}`).join(" · ")}`));
  }
  return out;
}

/**
 * Block 2, how it was paid: card (by card type underneath), the platforms (they pay the outlet), cash and the rest, refunds given back,
 * and a total that matches the sales.
 */
function paidLines(ps: PayLine[]): ReceiptLine[] {
  const out: ReceiptLine[] = [];
  const pay = ps.filter((p) => p.kind === "payment"), back = ps.filter((p) => p.kind === "refund");
  const sum = (xs: PayLine[]) => xs.reduce((t, p) => t + p.amount, 0);
  const cards = pay.filter((p) => p.method === "card");
  if (cards.length) {
    out.push({ text: "Card", right: money(sum(cards)) });
    if (cards.length > 1 || cards[0].cardType) out.push(small(cards.map((p) => `${p.cardType ? cardLabel(p.cardType) : "Card"} ${money(p.amount)}`).join(" · ")));
  }
  const plats = pay.filter((p) => p.method === "platform");
  if (plats.length) {
    out.push({ text: "Platforms (they pay us)", right: money(sum(plats)) });
    out.push(small(plats.map((p) => `${p.platform ?? "Platform"} ${money(p.amount)}`).join(" · ")));
  }
  for (const p of pay.filter((x) => x.method !== "card" && x.method !== "platform")) out.push({ text: METHOD_LABEL[p.method] ?? p.method, right: money(p.amount) });
  if (back.length) {
    out.push({ text: "Given back (returns)", right: `−${money(sum(back))}` });
    out.push(small(back.map((p) => `${methodLabel(p)} ${money(p.amount)}`).join(" · ")));
  }
  out.push({ text: "Total", right: money(sum(pay) - sum(back)), bold: true });
  return out;
}

/**
 * A future order's advance: money taken on one day (or shift) for a bill counted in the sales of another, the day it's collected.
 * `taken`: here, for a bill not sold here (waiting, collected later, cancelled); `used`: earlier, for a bill sold here;
 * `returned`: given back here for a cancelled order.
 */
type AdvanceLine = { ref: string | null; advanceNo: string | null; method: PayMethod; cardType: string | null; amount: number; takenOn: string;
  invoiceNo: string | null; state: "collected" | "waiting" | "cancelled"; stateDate: string | null };
export type AdvanceReport = { taken: AdvanceLine[]; used: AdvanceLine[]; returned: AdvanceLine[] };

const payTotal = (ps: PayLine[]) => ps.reduce((t, p) => t + (p.kind === "refund" ? -p.amount : p.amount), 0);
const shortDay = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * Under "how we were paid": the advances that make the payments differ from the sales, and what was paid for the sales here.
 * Taken here for a later bill: out; taken earlier for a bill sold here: in; given back for a cancelled order: in (it was never a sale).
 */
function advanceLines(a: AdvanceReport | null | undefined, paid: number, forWhat: string): ReceiptLine[] {
  if (!a || (!a.taken.length && !a.used.length && !a.returned.length)) return [];
  const sum = (xs: AdvanceLine[]) => xs.reduce((t, x) => t + x.amount, 0);
  const how = (x: AdvanceLine) => `${cardLabel(x.cardType) ?? METHOD_LABEL[x.method] ?? x.method} ${money(x.amount)}`;
  const ref = (x: AdvanceLine) => x.ref ?? x.advanceNo ?? "Future order";
  const out: ReceiptLine[] = [{ text: "FUTURE ORDERS' ADVANCES", bold: true }];
  if (a.taken.length) {
    out.push({ text: "− Taken for a later bill", right: money(sum(a.taken)) });
    for (const x of a.taken)
      out.push(small(`${ref(x)} · ${how(x)} · ${x.state === "collected" ? `billed ${x.stateDate ? shortDay(x.stateDate) : ""}${x.invoiceNo ? ` (${x.invoiceNo})` : ""}`
        : x.state === "waiting" ? `to collect ${x.stateDate ? shortDay(x.stateDate) : ""}` : "cancelled"}`));
  }
  if (a.used.length) {
    out.push({ text: "+ Paid earlier by advance", right: money(sum(a.used)) });
    for (const x of a.used) out.push(small(`${ref(x)}${x.invoiceNo ? ` · bill ${x.invoiceNo}` : ""} · ${how(x)} taken ${shortDay(x.takenOn)}`));
  }
  if (a.returned.length) {
    out.push({ text: "+ Advance given back (cancelled)", right: money(sum(a.returned)) });
    for (const x of a.returned) out.push(small(`${ref(x)} · ${how(x)} taken ${shortDay(x.takenOn)}`));
  }
  out.push({ text: `= Paid for ${forWhat}`, right: money(paid - sum(a.taken) + sum(a.used) + sum(a.returned)), bold: true });
  return out;
}

/** "Still to deposit" with how it came about (Cash to bank for the day). */
function toBankLines(b: ToBank | null | undefined, label: string): ReceiptLine[] {
  if (!b) return [];
  const parts = [`${money(b.broughtForward)} from before`, `+ ${money(b.cash)} cash`];
  if (b.added) parts.push(`${b.added > 0 ? "+" : "−"} ${money(Math.abs(b.added))} added`);
  if (b.deposited) parts.push(`− ${money(b.deposited)} deposited`);
  return [{ text: label, right: money(b.stillToDeposit), bold: true }, small(parts.join(" "))];
}

/**
 * The drawer as a sum, line by line: the opening count, cash sales and returns, every cash in / cash out / safe drop / bank deposit
 * (with its reason), and money taken out or put in between shifts. The caller adds "= Should be in the drawer", the count and the difference.
 */
function drawerSum(opened: number, sales: number, refunds: number, moves: { kind: MoveKind; amount: number; reason: string; register?: string | null }[], shiftChange?: number): ReceiptLine[] {
  const SIGN: Record<MoveKind, string> = { in: "+", out: "−", drop: "−", deposit: "−" };
  const LABEL: Record<MoveKind, string> = { in: "Cash in", out: "Cash out", drop: "Safe drop", deposit: "Sent to the bank" };
  const out: ReceiptLine[] = [{ text: "Opening count", right: money(opened) }, { text: "+ Cash sales", right: money(sales) }];
  if (refunds) out.push({ text: "− Cash returns", right: money(refunds) });
  for (const m of moves) out.push({ text: `${SIGN[m.kind]} ${LABEL[m.kind]}${m.register ? ` (${m.register})` : ""}`, right: money(m.amount) }, small(m.reason));
  if (shiftChange) out.push({ text: shiftChange > 0 ? "− Taken out between shifts" : "+ Put in between shifts", right: money(Math.abs(shiftChange)) });
  return out;
}

type OpeningCheck = { register: string; lastClose: number; opened: number; reason: string | null };

/**
 * The opening check: each till's first shift of the day against the till's last closing count. Same: one ✓ line; different: both
 * counts, the difference and the reason. None checked (older days, a new till): nothing.
 */
function openingCheckLines(checks: OpeningCheck[], named: boolean): ReceiptLine[] {
  if (!checks.length) return [];
  const out: ReceiptLine[] = [{ text: "OPENING CHECK (against last close)", bold: true }];
  for (const x of checks) {
    const diff = Math.round((x.opened - x.lastClose) * 100) / 100;
    const till = named ? `${x.register}: ` : "";
    if (diff === 0) { out.push({ text: `${till}Same as last close`, right: `${money(x.opened)} ✓` }); continue; }
    out.push({ text: `${till}Last closing count`, right: money(x.lastClose) }, { text: "Opened with", right: money(x.opened) }, { text: "Difference", right: signed(diff), bold: true });
    if (x.reason) out.push(small(x.reason));
  }
  out.push({ rule: true });
  return out;
}
const shiftOpeningCheck = (s: ShiftRow): OpeningCheck[] =>
  s.lastClose == null ? [] : [{ register: s.registerName, lastClose: s.lastClose, opened: s.openingFloat, reason: s.openingReason ?? null }];

/**
 * The float check: with a fixed float per till (Companies & branches), the drawers should hold the float plus the cash still to deposit;
 * what they hold beyond or below that shows (e.g. float spent and not yet topped up). Only once every till is counted.
 */
function floatCheck(b: ToBank | null | undefined, tills: number, counted: number): ReceiptLine[] {
  if (!b || !b.floatPerTill) return [];
  const float = b.floatPerTill * Math.max(1, tills);
  const should = float + b.stillToDeposit;
  const diff = Math.round((counted - should) * 100) / 100;
  return [
    { rule: true }, { text: "FLOAT CHECK (against the fixed float)", bold: true },
    { text: tills > 1 ? `Float set (${money(b.floatPerTill)} × ${tills} tills)` : "Float set for this branch", right: money(float) },
    { text: "+ Still to deposit", right: money(b.stillToDeposit) },
    { text: "= Drawer should hold", right: money(should), bold: true },
    { text: "Counted at close", right: money(counted) },
    diff === 0 ? { text: "Float intact", right: "✓", bold: true } : { text: diff < 0 ? "Float short by" : "Float over by", right: money(Math.abs(diff)), bold: true },
    ...(diff < 0 ? [small("Top the drawer up with Cash in → Float top-up once the money is back.")] : []),
  ];
}

/** A shift's X (open) or Z (closed) report as lines for the receipt printer and the screen: what I sold, how I was paid, my drawer, also. */
export function shiftReportLines(r: ShiftReport, title: string): ReceiptLine[] {
  const s = r.shift;
  const out: ReceiptLine[] = [
    { text: title, align: "center", bold: true },
    { text: `SHIFT REPORT (${r.kind})`, align: "center", bold: true, size: "large" },
    { text: s.sharedDrawer ? `${s.registerName} · shared drawer, opened by ${s.userName}` : `${s.registerName} · ${s.userName}`, align: "center", size: "small" },
    { text: `${new Date(s.openedAt).toLocaleString("en-GB")}${s.closedAt ? ` – ${new Date(s.closedAt).toLocaleTimeString("en-GB")}` : " · still open"}`, align: "center", size: "small" },
    { rule: true },
    { text: "1. WHAT I SOLD", bold: true },
  ];
  const sold = (r.byType ?? []).reduce((t, x) => t + x.amount, 0);
  out.push({ text: "Sales", right: money(sold), bold: true }, { text: `   Bills ${r.orders}`, size: "small" }, ...soldLines(r.byType ?? []));
  out.push({ rule: true }, { text: "2. HOW I WAS PAID", bold: true }, ...paidLines(r.payments), ...advanceLines(r.advances, payTotal(r.payments), "my sales"));
  // A shared drawer: what each cashier took (payments less refunds), so the count can be talked through.
  if (s.sharedDrawer || (r.byCashier?.length ?? 0) > 1)
    for (const x of r.byCashier ?? []) out.push(small(`${x.name}: ${x.payments} bills ${money(x.total)}, cash ${money(x.cash)}`));
  out.push({ rule: true }, ...openingCheckLines(shiftOpeningCheck(s), false), { text: "3. MY DRAWER", bold: true }, ...drawerSum(r.cash.openingFloat, r.cash.cashSales, r.cash.cashRefunds, r.movements));
  // The X report keeps the count blind: it shows what moved, not what the drawer should hold.
  if (r.kind === "Z") {
    out.push({ text: "= Should be in the drawer", right: money(r.expected), bold: true });
    if (s.countedCash !== null) out.push({ text: "Counted at close", right: money(s.countedCash) }, { text: "Difference", right: signed(s.variance ?? 0), bold: true });
    out.push(small(`Status: ${SHIFT_STATUS[s.status]}`));
  } else out.push(small("What the drawer should hold shows once the shift is counted."));
  out.push(...toBankLines(r.toBank, "Still to deposit (branch)"));
  out.push({ rule: true }, { text: `Printed ${new Date().toLocaleString("en-GB")}`, align: "center", size: "small" });
  return out;
}

/** The day's X (open) or Z (closed) report as lines for the receipt printer and the screen: what we sold, how we were paid, cash drawers, also today. */
export function dayReportLines(z: DayReport, title: string): ReceiptLine[] {
  const closed = z.status === "closed";
  const out: ReceiptLine[] = [
    { text: title, align: "center", bold: true },
    { text: `DAY REPORT (${closed ? "Z" : "X"})`, align: "center", bold: true, size: "large" },
    { text: `${dayLabel(z.date)}${closed ? "" : " · still open"}`, align: "center", size: "small" },
    { rule: true },
    { text: "1. WHAT WE SOLD", bold: true },
    { text: "Net sales", right: money(z.netSales), bold: true },
    { text: `   Bills ${z.sales.orders} · Guests ${z.sales.guests}`, size: "small" },
    ...soldLines(z.byType),
    { text: "Discounts given", right: money(z.sales.discounts) },
    ...(z.sales.serviceCharge ? [{ text: "Service charge", right: money(z.sales.serviceCharge) }] : []),
    { text: `Returns (${z.refunds.count})`, right: z.refunds.total ? `−${money(z.refunds.total)}` : money(0) },
    { text: "VAT included", right: money(z.sales.vat) },
    { rule: true },
    { text: "2. HOW WE WERE PAID", bold: true },
    ...paidLines(z.payments),
    ...advanceLines(z.advances, payTotal(z.payments), "this day's sales"),
    { rule: true },
  ];

  // Block 3: the drawers as a sum from the opening count to what they should hold, the count and the difference; then the cash
  // still to deposit, and the float check against the branch's fixed float.
  const tills = [...new Set(z.shifts.map((s) => s.registerName))];
  const k = z.cash;
  out.push(...openingCheckLines(k?.openingChecks ?? [], tills.length > 1));
  out.push({ text: `3. CASH DRAWER${tills.length === 1 ? ` · ${tills[0]}` : "S"}`, bold: true });
  if (k) {
    out.push(...drawerSum(k.openingFloat, k.cashSales, k.cashRefunds, k.movements, k.shiftChange));
    out.push({ text: tills.length > 1 ? "= Should be in the drawers" : "= Should be in the drawer", right: money(k.expected), bold: true });
    const unit = k.shiftChange === undefined ? "shift" : "till";
    out.push({ text: k.uncounted ? `Counted at close (${k.uncounted} ${unit}${k.uncounted === 1 ? "" : "s"} not counted yet)` : "Counted at close", right: money(k.counted) });
  }
  out.push({ text: "Difference", right: signed(z.variance), bold: true });
  const perShift = z.shifts.map((s) => `${tills.length > 1 ? `${s.registerName} ` : ""}${s.userName} ${s.variance === null ? SHIFT_STATUS[s.status].toLowerCase() : signed(s.variance)}`);
  if (perShift.length) out.push(small(perShift.join(" · ")));
  // Deposits from the safe (recorded before deposits were only taken on the till) aren't drawer movements: listed apart.
  for (const x of z.deposits.filter((d) => !d.fromRegister))
    out.push({ text: "Sent to the bank from the safe", right: money(x.amount) }, small(`${x.takenBy}${x.bagNo ? ` · bag ${x.bagNo}` : ""}`));
  out.push(...toBankLines(z.toBank, "Still to deposit"));
  if (k && !k.uncounted && k.counted > 0) out.push(...floatCheck(z.toBank, tills.length, k.counted));

  // Block 4: everything else of the day.
  const also: ReceiptLine[] = [{ text: "Voids", right: `${z.voids.count} · ${money(z.voids.value)}` }];
  if (z.wastage?.count) also.push({ text: "Wastage", right: `${z.wastage.count} · ${money(z.wastage.value)}` });
  if (z.marketing?.count) also.push({ text: "Given away (marketing)", right: `${z.marketing.count} · ${money(z.marketing.value)}` });
  if (z.noSales) also.push({ text: "Drawer opened without a sale", right: String(z.noSales) });
  if (!closed && z.openOrders.count) also.push({ text: "Open bills", right: `${z.openOrders.count} · ${money(z.openOrders.value)}` });
  out.push({ rule: true }, { text: `4. ALSO ${closed ? "THAT DAY" : "TODAY"}`, bold: true }, ...also);
  out.push({ rule: true }, { text: `Printed ${new Date().toLocaleString("en-GB")}`, align: "center", size: "small" });
  return out;
}

/** Prints report lines on this till's receipt printer; false (and a hint) when no device service answers. */
export async function printLines(lines: ReceiptLine[]): Promise<boolean> {
  try {
    await printReceipt(newKey(), lines, false);
    return true;
  } catch {
    toast.message("No receipt printer on this device", { description: "Use the browser's print instead." });
    return false;
  }
}

/**
 * A report shown on screen, as it prints: monospace, receipt width. `viewOnly`: no print buttons (Reports › Closed days).
 * `pdfName`: a Download PDF button that saves it under that name; `title` heads the dialog ("Report" otherwise).
 */
export function ReportDialog({ lines, onClose, viewOnly, title, pdfName }: { lines: ReceiptLine[] | null; onClose: () => void; viewOnly?: boolean; title?: string; pdfName?: string }) {
  const [saving, setSaving] = useState(false);
  const download = async () => {
    if (!lines || !pdfName) return;
    setSaving(true);
    try { await downloadReportPdf(lines, pdfName); } catch { toast.error("Couldn't make the PDF. Try again."); } finally { setSaving(false); }
  };
  return (
    <Dialog open={!!lines} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>{title ?? "Report"}</DialogTitle></DialogHeader>
        <div className="print-area max-h-[65dvh] overflow-y-auto rounded-xl border bg-white px-4 py-3 font-mono text-[0.78rem] leading-relaxed text-black">
          {lines?.map((l, i) => l.rule ? <div key={i} className="my-1.5 border-t border-dashed border-black/40" /> : (
            <div key={i} className={cn("flex justify-between gap-3", l.align === "center" && "justify-center text-center", l.bold && "font-bold", l.size === "large" && "text-base", l.size === "small" && "text-[0.7rem]")}>
              <span>{l.text}</span>{l.right != null && <span className="tabular-nums">{l.right}</span>}
            </div>
          ))}
        </div>
        <DialogFooter>
          {viewOnly ? <>
            <Button variant="outline" className="h-11" onClick={onClose}>Close</Button>
            {pdfName && <Button className="h-11" disabled={saving} onClick={() => void download()}><DownloadIcon /> {saving ? "Saving…" : "Download PDF"}</Button>}
          </> : <>
            <Button variant="outline" className="h-11" onClick={() => window.print()}><PrinterIcon /> Browser print</Button>
            <Button className="h-11" onClick={() => lines && void printLines(lines)}><PrinterIcon /> Print</Button>
          </>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
