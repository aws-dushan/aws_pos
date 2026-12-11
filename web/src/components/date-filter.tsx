"use client";

import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A From–To range for a list; both empty = the latest (the list's default days). */
export type DateRange = { from: string; to: string };
export const NO_RANGE: DateRange = { from: "", to: "" };
export const isRange = (r: DateRange) => r.from !== "" || r.to !== "";

/** The range as query parameters for the API ("" when none: the API's latest days). */
export const rangeQuery = (r: DateRange) => `${r.from ? `&from=${r.from}` : ""}${r.to ? `&to=${r.to}` : ""}`;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const short = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** What a list shows, in words: "Last 14 days", "1 Dec – 11 Dec", "From 1 Dec", "To 11 Dec". */
export function rangeLabel(r: DateRange, latest: string) {
  if (r.from && r.to) return r.from === r.to ? short(r.from) : `${short(r.from)} – ${short(r.to)}`;
  if (r.from) return `From ${short(r.from)}`;
  if (r.to) return `Up to ${short(r.to)}`;
  return latest;
}

const field = "h-8 w-[8.75rem] rounded-lg border-0 bg-card px-2 text-[0.8125rem] text-foreground shadow-soft ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * A date filter for a list (Stock → Requests, Deliveries, Returns), sized like the tab's other controls: From – To in one pill; the
 * × clears it, back to the latest. Only From = from that day to today; only To = the list's usual days up to that day.
 */
export function DateFilter({ value, onChange, className }: { value: DateRange; onChange: (r: DateRange) => void; className?: string }) {
  const set = isRange(value);
  return (
    <div className={cn("inline-flex h-10 items-center gap-1 rounded-xl bg-muted p-1", className)}>
      <input type="date" aria-label="From" value={value.from} max={value.to || today()} onChange={(e) => onChange({ ...value, from: e.target.value })}
        className={cn(field, !value.from && "text-muted-foreground")} />
      <span className="px-0.5 text-sm text-muted-foreground">–</span>
      <input type="date" aria-label="To" value={value.to} min={value.from || undefined} max={today()} onChange={(e) => onChange({ ...value, to: e.target.value })}
        className={cn(field, !value.to && "text-muted-foreground")} />
      {set && (
        <button type="button" onClick={() => onChange(NO_RANGE)} title="Clear: back to the latest" aria-label="Clear dates"
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[0.8125rem] font-medium text-muted-foreground hover:bg-card hover:text-foreground">
          <XIcon className="size-3.5" /> Clear
        </button>
      )}
    </div>
  );
}
