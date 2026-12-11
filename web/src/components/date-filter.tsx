"use client";

import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** A From–To range for a list; both empty = the latest (the list's default days). */
export type DateRange = { from: string; to: string };
export const NO_RANGE: DateRange = { from: "", to: "" };

/** The range as query parameters for the API ("" when none: the API's latest days). */
export const rangeQuery = (r: DateRange) => `${r.from ? `&from=${r.from}` : ""}${r.to ? `&to=${r.to}` : ""}`;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/**
 * A date filter above a list (Stock → Requests, Deliveries, Returns): From and To; Clear goes back to the latest. Only From = from that
 * day to today; only To = the list's usual days up to that day.
 */
export function DateFilter({ value, onChange, latest }: { value: DateRange; onChange: (r: DateRange) => void; latest: string }) {
  const set = value.from !== "" || value.to !== "";
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">From
        <Input type="date" value={value.from} max={value.to || today()} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-10 w-40" />
      </label>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">To
        <Input type="date" value={value.to} min={value.from || undefined} max={today()} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-10 w-40" />
      </label>
      {set
        ? <Button variant="ghost" className="h-10" onClick={() => onChange(NO_RANGE)}><XIcon /> Clear</Button>
        : <span className="pb-2.5 text-sm text-muted-foreground">Showing {latest}</span>}
    </div>
  );
}
