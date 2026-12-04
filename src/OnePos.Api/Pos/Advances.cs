using Dapper;
using Npgsql;

namespace OnePos.Api.Pos;

/// <summary>
/// Future orders' advances on the X/Z reports. An advance is money taken on one day for a bill counted in sales on another (the day
/// it's collected), so a day's payments and its sales differ by it. Each report lists:
///  - taken: advances taken here for an order not sold here (waiting, collected later, or cancelled): in the payments, not the sales;
///  - used: advances taken earlier for an order sold here: in the sales, not the payments;
///  - returned: advances given back here for a cancelled order: in the payments (as given back), never a sale.
/// So payments − taken + used + returned = what was paid for the sales here. Worked out fresh each time (an advance's order is
/// collected or cancelled after the report was stored), for days and for shifts.
/// </summary>
public static class Advances
{
    public sealed class Line
    {
        public string Part { get; set; } = "";             // taken | used | returned
        public Guid Key { get; set; }                       // the shift, or the day's branch (with Date)
        public DateOnly Date { get; set; }
        public string? Ref { get; set; }                    // FO-EBL-01-000006
        public string? AdvanceNo { get; set; }
        public string Method { get; set; } = "";
        public string? CardType { get; set; }
        public decimal Amount { get; set; }
        public DateOnly TakenOn { get; set; }
        public string? InvoiceNo { get; set; }
        public string State { get; set; } = "";             // collected | waiting | cancelled
        public DateOnly? StateDate { get; set; }            // collected on / to collect on
    }

    public sealed record Report(IEnumerable<object> Taken, IEnumerable<object> Used, IEnumerable<object> Returned);

    private static object Shape(Line x) => new { x.Ref, x.AdvanceNo, x.Method, x.CardType, x.Amount, x.TakenOn, x.InvoiceNo, x.State, x.StateDate };

    private static Report Group(IEnumerable<Line> xs)
    {
        var list = xs.ToList();
        return new Report(list.Where(x => x.Part == "taken").Select(Shape).ToList(), list.Where(x => x.Part == "used").Select(Shape).ToList(),
            list.Where(x => x.Part == "returned").Select(Shape).ToList());
    }

    // What each advance's order became: collected (invoiced) on its day, still waiting for its day, or cancelled.
    private const string Cols = """
        o.future_ref as ref, p.advance_no, p.method, p.card_type, p.amount, p.business_date as taken_on, o.invoice_no,
        case when o.status in ('paid','refunded') then 'collected' when o.future_status = 'waiting' then 'waiting' else 'cancelled' end as state,
        case when o.status in ('paid','refunded') then o.business_date when o.future_status = 'waiting' then (o.collect_at at time zone b.time_zone)::date end as state_date
        """;

    /// <summary>Advances of branch days (branch, date): those days' Z/X reports.</summary>
    public static async Task<Dictionary<(Guid Branch, DateOnly Date), Report>> ForDaysAsync(NpgsqlConnection c, NpgsqlTransaction tx, IReadOnlyList<(Guid Branch, DateOnly Date)> days)
    {
        if (days.Count == 0) return [];
        var rows = await c.QueryAsync<Line>($"""
            with k(key, date) as (select * from unnest(@bs::uuid[], @ds::date[]))
            select 'taken' as part, k.key, k.date, {Cols}
            from k join payment p on p.branch_id = k.key and p.business_date = k.date and p.kind = 'payment' and p.is_advance
            join pos_order o on o.id = p.order_id join branch b on b.id = o.branch_id
            where not (o.status in ('paid','refunded') and o.business_date = k.date)
            union all
            select 'used', k.key, k.date, {Cols}
            from k join pos_order o on o.branch_id = k.key and o.business_date = k.date and o.status in ('paid','refunded')
            join payment p on p.order_id = o.id and p.kind = 'payment' and p.is_advance and p.business_date <> k.date join branch b on b.id = o.branch_id
            union all
            select 'returned', k.key, k.date, {Cols}
            from k join payment p on p.branch_id = k.key and p.business_date = k.date and p.kind = 'refund' and p.is_advance
            join pos_order o on o.id = p.order_id join branch b on b.id = o.branch_id
            where not (o.status in ('paid','refunded') and o.business_date = k.date)
            order by taken_on, ref
            """, new { bs = days.Select(d => d.Branch).ToArray(), ds = days.Select(d => d.Date).ToArray() }, tx);
        var by = rows.GroupBy(r => (r.Key, r.Date)).ToDictionary(g => g.Key, g => Group(g));
        return days.Distinct().ToDictionary(d => d, d => by.GetValueOrDefault(d) ?? Group([]));
    }

    public static async Task<Report> ForDayAsync(NpgsqlConnection c, NpgsqlTransaction tx, Guid branchId, DateOnly date) =>
        (await ForDaysAsync(c, tx, [(branchId, date)]))[(branchId, date)];

    /// <summary>
    /// Advances of shifts. A shift's sales are the bills it took a payment for other than an advance (a bill paid in full by its
    /// advance is in no shift's sales: its advance shows where it was taken).
    /// </summary>
    public static async Task<Dictionary<Guid, Report>> ForShiftsAsync(NpgsqlConnection c, NpgsqlTransaction tx, IReadOnlyList<Guid> shiftIds)
    {
        if (shiftIds.Count == 0) return [];
        var rows = await c.QueryAsync<Line>($"""
            with k(key) as (select * from unnest(@ids::uuid[])),
            sold as (select distinct k.key, x.order_id from k join payment x on x.shift_id = k.key and x.kind = 'payment' and not x.is_advance
                     join pos_order so on so.id = x.order_id and so.status in ('paid','refunded'))
            select 'taken' as part, k.key, p.business_date as date, {Cols}
            from k join payment p on p.shift_id = k.key and p.kind = 'payment' and p.is_advance
            join pos_order o on o.id = p.order_id join branch b on b.id = o.branch_id
            where not exists (select 1 from sold s where s.key = k.key and s.order_id = o.id)
            union all
            select 'used', k.key, p.business_date, {Cols}
            from k join sold s on s.key = k.key join pos_order o on o.id = s.order_id
            join payment p on p.order_id = o.id and p.kind = 'payment' and p.is_advance and p.shift_id is distinct from k.key join branch b on b.id = o.branch_id
            union all
            select 'returned', k.key, p.business_date, {Cols}
            from k join payment p on p.shift_id = k.key and p.kind = 'refund' and p.is_advance
            join pos_order o on o.id = p.order_id join branch b on b.id = o.branch_id
            where not exists (select 1 from sold s where s.key = k.key and s.order_id = o.id)
            order by taken_on, ref
            """, new { ids = shiftIds.ToArray() }, tx);
        var by = rows.GroupBy(r => r.Key).ToDictionary(g => g.Key, g => Group(g));
        return shiftIds.Distinct().ToDictionary(id => id, id => by.GetValueOrDefault(id) ?? Group([]));
    }

    public static async Task<Report> ForShiftAsync(NpgsqlConnection c, NpgsqlTransaction tx, Guid shiftId) =>
        (await ForShiftsAsync(c, tx, [shiftId]))[shiftId];
}
