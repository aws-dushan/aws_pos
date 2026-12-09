using Dapper;
using OnePos.Api.Data;
using OnePos.Api.Platform;

namespace OnePos.Api.Pos;

/// <summary>
/// Delivery platforms (aggregators) of the company, with their commission. Orders from them are entered at the register from
/// the platform's tablet; what they owe and their commission show over a range of business days. Editing needs branch.manage.
/// </summary>
public static class Platforms
{
    public sealed record PlatformBody(string Name, decimal CommissionPct, bool? IsActive, int? Sort, decimal? BankFeePct = null, Guid[]? BranchIds = null, Dictionary<Guid, string?>? PaymentModes = null, string? OrderType = null);
    public sealed record SettingsBody(bool PayoutsEnabled);
    public sealed record PayoutBody(Guid PlatformId, DateOnly ReceivedOn, DateOnly? PeriodFrom, DateOnly? PeriodTo, decimal Amount, decimal? Commission, string? Reference, string? Note, decimal? BankFee = null);

    public sealed class PayoutRow
    {
        public Guid Id { get; set; }
        public Guid PlatformId { get; set; }
        public string PlatformName { get; set; } = "";
        public DateOnly ReceivedOn { get; set; }
        public DateOnly? PeriodFrom { get; set; }
        public DateOnly? PeriodTo { get; set; }
        public decimal Amount { get; set; }
        public decimal Commission { get; set; }
        public decimal BankFee { get; set; }
        public string? Reference { get; set; }
        public string? Note { get; set; }
        public string? RecordedByName { get; set; }
        public DateTime RecordedAt { get; set; }
        public Guid BranchId { get; set; }
        public string BranchName { get; set; } = "";
    }

    private const string PayoutSql = """
        select x.*, p.name as platform_name, u.display_name as recorded_by_name, b.name as branch_name
        from platform_payout x join delivery_platform p on p.id = x.platform_id join app_user u on u.id = x.recorded_by join branch b on b.id = x.branch_id
        """;

    private static Task<bool> PayoutsOnAsync(Npgsql.NpgsqlConnection c, Npgsql.NpgsqlTransaction tx, Guid companyId) =>
        c.ExecuteScalarAsync<bool>("select platform_payouts from company where id = @companyId", new { companyId }, tx);

    public sealed class Row
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public decimal CommissionPct { get; set; }
        public decimal BankFeePct { get; set; }
        public bool IsActive { get; set; }
        public int Sort { get; set; }
        /// <summary>The branches it is switched on at: only they take its orders and see it at the register and on Prices.</summary>
        public Guid[] BranchIds { get; set; } = [];
        /// <summary>On at the branch asking (the header branch, or the till's).</summary>
        public bool Here { get; set; }
        /// <summary>The order type its orders are (dine_in, takeaway, delivery): Talabat Kitchen Dine In is dine-in, at its own commission.</summary>
        public string OrderType { get; set; } = "delivery";
        /// <summary>Per branch it is on at: the FACTS payment method (code) its bills post with there.</summary>
        public Dictionary<Guid, string> PaymentModes { get; set; } = [];
        /// <summary>The platform's FACTS customer (e.g. AR-D0005); its FACTS prices are the platform's prices.</summary>
        public string? FactsCustomer { get; set; }
        public string? FactsCustomerName { get; set; }
        public string? FactsPriceType { get; set; }
        public DateTime? FactsPriceAt { get; set; }
        public int FactsPriced { get; set; }
    }

    public sealed record FactsCustomerBody(string? Customer);
    public sealed record PayoutBranchBody(Guid BranchId);

    private sealed class SummaryRow
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public decimal CommissionPct { get; set; }
        public decimal BankFeePct { get; set; }
        public decimal BankFee { get; set; }
        public int Orders { get; set; }
        public decimal Sales { get; set; }
        public decimal Refunded { get; set; }
        public decimal Commission { get; set; }
        public decimal Owed { get; set; }
    }

    private static PlatformBody Clean(PlatformBody b)
    {
        var name = (b.Name ?? "").Trim();
        if (name.Length is 0 or > 40) throw new DomainException("A platform needs a name (up to 40 characters).");
        if (b.CommissionPct is < 0 or > 100) throw new DomainException("Commission is 0 to 100 %.");
        if (b.BankFeePct is < 0 or > 100) throw new DomainException("Bank fee is 0 to 100 %.");
        var type = b.OrderType?.Trim().ToLowerInvariant().Replace("-", "_");
        if (type is not (null or "dine_in" or "takeaway" or "delivery")) throw new DomainException("A platform's orders are dine-in, takeaway or delivery.");
        return b with { Name = name, OrderType = type };
    }

    /// <summary>
    /// The FACTS payment method per branch its bills post with: only branches it is on at, only that branch's synced methods.
    /// Returns the choice as words for the audit.
    /// </summary>
    private static async Task<string> SaveModesAsync(Npgsql.NpgsqlConnection c, Npgsql.NpgsqlTransaction tx, Guid companyId, Guid platformId, Guid[] branchIds, Dictionary<Guid, string?> modes)
    {
        var chosen = modes.Where(m => branchIds.Contains(m.Key) && !string.IsNullOrWhiteSpace(m.Value)).Select(m => (Branch: m.Key, Code: m.Value!.Trim())).ToList();
        var known = (await c.QueryAsync<(Guid Branch, string Code)>("select branch_id, code from erp_payment_mode where branch_id = any(@b)",
            new { b = chosen.Select(x => x.Branch).ToArray() }, tx)).ToHashSet();
        if (chosen.Any(x => !known.Contains((x.Branch, x.Code)))) throw new DomainException("A FACTS payment method isn't one of that branch's. Reload the page.");
        await c.ExecuteAsync("delete from platform_payment_mode where platform_id = @platformId", new { platformId }, tx);
        foreach (var x in chosen)
            await c.ExecuteAsync("insert into platform_payment_mode (company_id, platform_id, branch_id, mode_code) values (@companyId, @platformId, @Branch, @Code)",
                new { companyId, platformId, x.Branch, x.Code }, tx);
        return await ModesTextAsync(c, tx, platformId);
    }

    private static async Task<string> ModesTextAsync(Npgsql.NpgsqlConnection c, Npgsql.NpgsqlTransaction tx, Guid platformId)
    {
        var rows = (await c.QueryAsync<string>("""
            select coalesce(m.name, pm.mode_code) from platform_payment_mode pm left join erp_payment_mode m on m.branch_id = pm.branch_id and m.code = pm.mode_code
            where pm.platform_id = @platformId order by 1
            """, new { platformId }, tx)).ToList();
        return rows.Count > 0 ? string.Join(", ", rows) : "none";
    }

    /// <summary>The chosen branches that are this company's (others dropped), and their names for the audit.</summary>
    private static async Task<(Guid[] Ids, string Names)> BranchesAsync(Npgsql.NpgsqlConnection c, Npgsql.NpgsqlTransaction tx, Guid[] ids)
    {
        var rows = (await c.QueryAsync<(Guid Id, string Name)>("select id, name from branch where id = any(@ids) order by name", new { ids }, tx)).ToList();
        return (rows.Select(r => r.Id).ToArray(), rows.Count == 0 ? "none" : string.Join(", ", rows.Select(r => r.Name)));
    }

    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/platforms", async (HttpContext http, Db db) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("pos.sell") && !scope.Can("reports.view")) scope.Require("branch.manage");
            return await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var rows = (await c.QueryAsync<Row>("""
                select dp.*, (select count(distinct pp.item_id) from platform_item_price pp where pp.platform_id = dp.id)::int as facts_priced,
                       coalesce(@b = any(dp.branch_ids), false) as here
                from delivery_platform dp order by dp.is_active desc, dp.sort, dp.name
                """, new { b = scope.BranchId }, tx)).ToList();
                var modes = (await c.QueryAsync<(Guid Platform, Guid Branch, string Code)>("select platform_id, branch_id, mode_code from platform_payment_mode", transaction: tx)).ToList();
                foreach (var r in rows) r.PaymentModes = modes.Where(m => m.Platform == r.Id).ToDictionary(m => m.Branch, m => m.Code);
                return rows;
            });
        });

        // Every branch's FACTS payment methods a platform's bills can post with (platform ones first), for its per-branch choice.
        api.MapGet("/platforms/payment-modes", async (HttpContext http, Db db) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            return await db.Company(scope.CompanyId, async (c, tx) => (await c.QueryAsync<(Guid BranchId, string Code, string Name, string Kind, string Label)>(
                "select branch_id, code, name, kind, label from erp_payment_mode where kind = any(array['card','platform']) order by branch_id, kind <> 'platform', label", transaction: tx))
                .Select(m => new { m.BranchId, m.Code, m.Name, m.Kind, m.Label }).ToList());
        });

        // FACTS customers to link a platform to (receivable accounts, e.g. AR-D0005 DELIVERY HERO TALABAT), by code or name.
        api.MapGet("/platforms/facts-customers", async (HttpContext http, Db db, Erp.FactsSync facts, string? q) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            var text = (q ?? "").Trim();
            if (text.Length < 2) return Results.Ok(Array.Empty<object>());
            await using var f = await facts.OpenAsync(scope.CompanyId);
            var rows = await f.QueryAsync<(string Code, string Name, string? PriceType)>("""
                select top 30 ltrim(rtrim(ACMST_ACCODE)), ltrim(rtrim(ACMST_DESC)), ltrim(rtrim(ACMST_PRICE_TYPE_DOCNO)) from ACMST_POPULATED
                where ACMST_ACCODE like 'AR-%' and (ACMST_ACCODE like @like or ACMST_DESC like @like) order by ACMST_DESC
                """, new { like = $"%{text}%" }, commandTimeout: 30);
            return Results.Ok(rows.Select(r => new { code = r.Code, name = r.Name, priceType = r.PriceType }));
        });

        // Link a platform to its FACTS customer (null unlinks it: back to the outlet's prices); its prices are read straight away.
        api.MapPut("/platforms/{id:guid}/facts-customer", async (Guid id, FactsCustomerBody body, HttpContext http, Db db, Erp.FactsSync facts, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            var code = string.IsNullOrWhiteSpace(body.Customer) ? null : body.Customer.Trim().ToUpperInvariant();
            string? name = null;
            if (code is not null)
            {
                await using var f = await facts.OpenAsync(scope.CompanyId);
                name = await f.QuerySingleOrDefaultAsync<string?>("select top 1 ltrim(rtrim(ACMST_DESC)) from ACMST_POPULATED where ACMST_ACCODE = @code", new { code })
                       ?? throw new DomainException($"FACTS has no customer {code}.");
            }
            await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var old = await c.QuerySingleOrDefaultAsync<Row>("select * from delivery_platform where id = @id for update", new { id }, tx) ?? throw new NotFoundException("Platform not found.");
                await c.ExecuteAsync("""
                    update delivery_platform set facts_customer = @code, facts_customer_name = @name,
                      facts_price_type = case when @code is distinct from facts_customer then null else facts_price_type end,
                      facts_price_at = case when @code is distinct from facts_customer then null else facts_price_at end where id = @id
                    """, new { id, code, name }, tx);
                if (code != old.FactsCustomer) await c.ExecuteAsync("delete from platform_item_price where platform_id = @id", new { id }, tx);
                await Audit.RecordAsync(c, tx, scope.CompanyId, null, scope.UserId, "platform", id.ToString(), "changed", $"{old.Name}: FACTS customer {(code is null ? "removed" : code)}",
                    [new("FACTS customer", old.FactsCustomer, code)]);
                return 0;
            });
            object? sync = null;
            if (code is not null) sync = await facts.SyncPricesAsync(scope.CompanyId, scope.UserId);
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            await live.ToCompany(scope.CompanyId, "menu.changed");
            return Results.Ok(new { ok = true, sync });
        });

        api.MapPost("/platforms", async (PlatformBody body, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            var b = Clean(body);
            var row = await db.Company(scope.CompanyId, async (c, tx) =>
            {
                if (await c.ExecuteScalarAsync<bool>("select exists (select 1 from delivery_platform where lower(name) = lower(@Name))", new { b.Name }, tx))
                    throw new ConflictException($"{b.Name} is already on the list.");
                var sort = b.Sort ?? await c.ExecuteScalarAsync<int>("select coalesce(max(sort), 0) + 1 from delivery_platform", transaction: tx);
                // A new platform is on at the branch it was added at, unless branches were chosen.
                var (branchIds, names) = await BranchesAsync(c, tx, b.BranchIds ?? (scope.BranchId is { } here ? [here] : []));
                var id = await c.ExecuteScalarAsync<Guid>("insert into delivery_platform (company_id, name, commission_pct, bank_fee_pct, sort, branch_ids, order_type) values (@co, @Name, @CommissionPct, @fee, @sort, @branchIds, @type) returning id",
                    new { co = scope.CompanyId, b.Name, b.CommissionPct, fee = b.BankFeePct ?? 0, sort, branchIds, type = b.OrderType ?? "delivery" }, tx);
                var modeText = b.PaymentModes is null ? "none" : await SaveModesAsync(c, tx, scope.CompanyId, id, branchIds, b.PaymentModes);
                await Audit.RecordAsync(c, tx, scope.CompanyId, null, scope.UserId, "platform", id.ToString(), "created", $"Delivery platform {b.Name} added ({b.CommissionPct:0.##} %, {OrderSetup.TypeLabel(b.OrderType ?? "delivery")} orders), on at: {names}; FACTS payment: {modeText}");
                return await c.QuerySingleAsync<Row>("select * from delivery_platform where id = @id", new { id }, tx);
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(row);
        });

        api.MapPut("/platforms/{id:guid}", async (Guid id, PlatformBody body, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            var b = Clean(body);
            var row = await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var old = await c.QuerySingleOrDefaultAsync<Row>("select * from delivery_platform where id = @id for update", new { id }, tx) ?? throw new NotFoundException("Platform not found.");
                if (await c.ExecuteScalarAsync<bool>("select exists (select 1 from delivery_platform where lower(name) = lower(@Name) and id <> @id)", new { b.Name, id }, tx))
                    throw new ConflictException($"{b.Name} is already on the list.");
                if (b.OrderType is { } t && t != old.OrderType
                    && await c.ExecuteScalarAsync<int>("select count(*)::int from pos_order where platform_id = @id and status = 'open'", new { id }, tx) is > 0 and var open)
                    throw new DomainException($"Finish the {open} open {old.Name} order{(open == 1 ? "" : "s")} before changing what its orders are.");
                var (_, oldNames) = await BranchesAsync(c, tx, old.BranchIds);
                var oldModes = await ModesTextAsync(c, tx, id);
                var (branchIds, names) = b.BranchIds is null ? (old.BranchIds, oldNames) : await BranchesAsync(c, tx, b.BranchIds);
                await c.ExecuteAsync("update delivery_platform set name = @Name, commission_pct = @CommissionPct, bank_fee_pct = coalesce(@BankFeePct, bank_fee_pct), is_active = coalesce(@IsActive, is_active), sort = coalesce(@Sort, sort), branch_ids = @branchIds, order_type = coalesce(@OrderType, order_type) where id = @id",
                    new { id, b.Name, b.CommissionPct, b.BankFeePct, b.IsActive, b.Sort, branchIds, b.OrderType }, tx);
                // The choice as sent; not sent = kept, less the branches switched off.
                if (b.PaymentModes is not null) await SaveModesAsync(c, tx, scope.CompanyId, id, branchIds, b.PaymentModes);
                else await c.ExecuteAsync("delete from platform_payment_mode where platform_id = @id and not (branch_id = any(@branchIds))", new { id, branchIds }, tx);
                var newModes = await ModesTextAsync(c, tx, id);
                await Audit.RecordAsync(c, tx, scope.CompanyId, null, scope.UserId, "platform", id.ToString(), "changed", $"Delivery platform {old.Name} changed",
                    [new("Name", old.Name, b.Name), new("Commission %", old.CommissionPct, b.CommissionPct), new("Bank fee %", old.BankFeePct, b.BankFeePct ?? old.BankFeePct), new("Active", old.IsActive, b.IsActive ?? old.IsActive),
                     new("Orders are", OrderSetup.TypeLabel(old.OrderType), OrderSetup.TypeLabel(b.OrderType ?? old.OrderType)), new("Branches", oldNames, names), new("FACTS payment method", oldModes, newModes)]);
                return await c.QuerySingleAsync<Row>("select * from delivery_platform where id = @id", new { id }, tx);
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(row);
        });

        // Per platform over business days (this branch, or all): orders, sales, refunds, commission at each order's rate, and what it owes.
        api.MapGet("/platforms/summary", async (HttpContext http, Db db, DateOnly from, DateOnly to, bool? all) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("reports.view")) scope.Require("branch.manage");
            if (to < from || to.DayNumber - from.DayNumber > 366) throw new DomainException("Choose up to a year, from before to.");
            return await db.Company(scope.CompanyId, async (c, tx) =>
            {
                // All branches = the ones this user works in (every branch for an administrator).
                Guid[] ids = all == true ? await Reports.MyBranchesAsync(c, tx, scope) : [scope.Branch];
                var rows = (await c.QueryAsync<SummaryRow>("""
                    select p.id, p.name, p.commission_pct, p.bank_fee_pct, count(o.id)::int as orders, coalesce(sum(o.total), 0) as sales, coalesce(sum(o.refunded), 0) as refunded,
                           coalesce(sum((o.total - o.refunded) * coalesce(o.platform_commission, 0) / 100), 0) as commission,
                           coalesce(sum((o.total - o.refunded) * coalesce(o.platform_bank_fee, 0) / 100), 0) as bank_fee,
                           coalesce((select sum(case when pay.kind = 'payment' then pay.amount else -pay.amount end) from payment pay join pos_order po on po.id = pay.order_id
                                     where po.platform_id = p.id and pay.method = 'platform' and po.branch_id = any(@ids) and po.business_date between @from and @to), 0) as owed
                    from delivery_platform p
                    left join pos_order o on o.platform_id = p.id and o.branch_id = any(@ids) and o.business_date between @from and @to and o.status in ('paid','refunded')
                    group by p.id, p.name, p.commission_pct, p.bank_fee_pct, p.sort, p.branch_ids
                    having p.branch_ids && @ids or exists (select 1 from pos_order po where po.platform_id = p.id and po.branch_id = any(@ids))
                    order by p.sort, p.name
                    """, new { ids, from, to }, tx)).ToList();
                var payouts = await PayoutsOnAsync(c, tx, scope.CompanyId);
                // Payouts are per branch: received in these days, and what each platform still owes these branches to date.
                var settle = payouts ? (await c.QueryAsync<(Guid Id, decimal Received, decimal Balance)>("""
                    select p.id,
                           coalesce((select sum(x.amount) from platform_payout x where x.platform_id = p.id and x.voided_at is null and x.branch_id = any(@ids)
                                       and x.received_on between @from and @to), 0),
                           coalesce((select sum(case when pay.kind = 'payment' then pay.amount else -pay.amount end) from payment pay join pos_order po on po.id = pay.order_id
                                     where po.platform_id = p.id and pay.method = 'platform' and po.branch_id = any(@ids)), 0)
                           - coalesce((select sum(x.amount + x.commission + x.bank_fee) from platform_payout x where x.platform_id = p.id and x.voided_at is null and x.branch_id = any(@ids)), 0)
                    from delivery_platform p
                    """, new { from, to, ids }, tx)).ToDictionary(x => x.Id) : [];
                var items = rows.Select(r => new
                {
                    r.Id, r.Name, rate = r.CommissionPct, feeRate = r.BankFeePct, r.Orders, r.Sales, r.Refunded, net = r.Sales - r.Refunded,
                    commission = Money.Round(r.Commission), bankFee = Money.Round(r.BankFee), r.Owed, payout = Money.Round(r.Owed - r.Commission - r.BankFee),
                    received = settle.TryGetValue(r.Id, out var st) ? st.Received : (decimal?)null,
                    stillOwed = settle.TryGetValue(r.Id, out var sb) ? sb.Balance : (decimal?)null,
                }).ToList();
                return new
                {
                    from, to, payoutsEnabled = payouts, items,
                    totals = new
                    {
                        orders = items.Sum(i => i.Orders), net = items.Sum(i => i.net), commission = items.Sum(i => i.commission), bankFee = items.Sum(i => i.bankFee), owed = items.Sum(i => i.Owed), payout = items.Sum(i => i.payout),
                        received = payouts ? items.Sum(i => i.received ?? 0) : (decimal?)null, stillOwed = payouts ? items.Sum(i => i.stillOwed ?? 0) : (decimal?)null,
                    },
                };
            });
        });

        // The setting: payouts tracked in ONE POS, or managed elsewhere (off).
        api.MapGet("/platforms/settings", async (HttpContext http, Db db) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("reports.view")) scope.Require("branch.manage");
            return await db.Company(scope.CompanyId, async (c, tx) => new { payoutsEnabled = await PayoutsOnAsync(c, tx, scope.CompanyId) });
        });

        api.MapPut("/platforms/settings", async (SettingsBody body, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            scope.Require("branch.manage");
            await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var old = await PayoutsOnAsync(c, tx, scope.CompanyId);
                await c.ExecuteAsync("update company set platform_payouts = @PayoutsEnabled where id = @id", new { body.PayoutsEnabled, id = scope.CompanyId }, tx);
                await Audit.RecordAsync(c, tx, scope.CompanyId, null, scope.UserId, "company", scope.CompanyId.ToString(), "platform-payouts",
                    "Delivery platform payouts setting changed", [new("Track payouts in ONE POS", old, body.PayoutsEnabled)]);
                return 0;
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(new { body.PayoutsEnabled });
        });

        // Payouts received in these days: this branch's, or all branches'.
        api.MapGet("/platforms/payouts", async (HttpContext http, Db db, DateOnly from, DateOnly to, bool? all) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("reports.view")) scope.Require("branch.manage");
            return await db.Company(scope.CompanyId, async (c, tx) =>
            {
                Guid[] ids = all == true ? await Reports.MyBranchesAsync(c, tx, scope) : [scope.Branch];
                return await c.QueryAsync<PayoutRow>($"""
                    {PayoutSql} where x.voided_at is null and x.received_on between @from and @to and x.branch_id = any(@ids)
                    order by x.received_on desc, x.recorded_at desc
                    """, new { from, to, ids }, tx);
            });
        });

        // A payout recorded against the wrong branch (or assigned wrongly when payouts became per branch): moved to another.
        api.MapPut("/platforms/payouts/{id:guid}/branch", async (Guid id, PayoutBranchBody body, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("branch.manage")) scope.Require("day.manage");
            await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var old = await c.QuerySingleOrDefaultAsync<PayoutRow>($"{PayoutSql} where x.id = @id and x.voided_at is null for update of x", new { id }, tx)
                    ?? throw new NotFoundException("Payout not found (or taken off).");
                var name = await c.ExecuteScalarAsync<string?>("select name from branch where id = @BranchId", new { body.BranchId }, tx) ?? throw new DomainException("Choose the branch.");
                await c.ExecuteAsync("update platform_payout set branch_id = @BranchId where id = @id", new { body.BranchId, id }, tx);
                await Audit.RecordAsync(c, tx, scope.CompanyId, body.BranchId, scope.UserId, "platform_payout", id.ToString(), "changed",
                    $"{old.PlatformName} payout of {old.Amount:N2} moved to {name}", [new("Branch", old.BranchName, name)]);
                return 0;
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(new { id });
        });

        api.MapPost("/platforms/payouts", async (PayoutBody body, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("branch.manage")) scope.Require("day.manage");
            if (body.Amount <= 0) throw new DomainException("Enter the amount received.");
            if (body.Commission is < 0) throw new DomainException("Commission can't be negative.");
            if (body.BankFee is < 0) throw new DomainException("Bank fee can't be negative.");
            if (body.PeriodFrom is { } pf && body.PeriodTo is { } pt && pf > pt) throw new DomainException("The period ends before it starts.");
            var row = await db.Company(scope.CompanyId, async (c, tx) =>
            {
                if (!await PayoutsOnAsync(c, tx, scope.CompanyId)) throw new DomainException("Platform payouts aren't tracked in ONE POS for this company (Administration → Delivery platforms).");
                var name = await c.ExecuteScalarAsync<string?>("select name from delivery_platform where id = @PlatformId", new { body.PlatformId }, tx) ?? throw new DomainException("Choose the platform.");
                var id = await c.ExecuteScalarAsync<Guid>("""
                    insert into platform_payout (company_id, branch_id, platform_id, received_on, period_from, period_to, amount, commission, bank_fee, reference, note, recorded_by)
                    values (@co, @b, @PlatformId, @ReceivedOn, @PeriodFrom, @PeriodTo, @amount, @commission, @bankFee, @reference, @note, @u) returning id
                    """, new
                    {
                        co = scope.CompanyId, b = scope.Branch, body.PlatformId, body.ReceivedOn, body.PeriodFrom, body.PeriodTo, amount = Money.Round(body.Amount), commission = Money.Round(body.Commission ?? 0), bankFee = Money.Round(body.BankFee ?? 0),
                        reference = string.IsNullOrWhiteSpace(body.Reference) ? null : body.Reference.Trim(), note = string.IsNullOrWhiteSpace(body.Note) ? null : body.Note.Trim(), u = scope.UserId,
                    }, tx);
                await Audit.RecordAsync(c, tx, scope.CompanyId, scope.Branch, scope.UserId, "platform_payout", id.ToString(), "recorded",
                    $"{name} payout of {body.Amount:N2} received {body.ReceivedOn:dd MMM yyyy} (commission {body.Commission ?? 0:N2})", note: body.Reference);
                return await c.QuerySingleAsync<PayoutRow>($"{PayoutSql} where x.id = @id", new { id }, tx);
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(row);
        });

        api.MapPost("/platforms/payouts/{id:guid}/void", async (Guid id, HttpContext http, Db db, Live live) =>
        {
            var scope = await http.ScopeAsync(db);
            if (!scope.Can("branch.manage")) scope.Require("day.manage");
            await db.Company(scope.CompanyId, async (c, tx) =>
            {
                var n = await c.ExecuteAsync("update platform_payout set voided_at = now(), voided_by = @u where id = @id and voided_at is null", new { id, u = scope.UserId }, tx);
                if (n == 0) throw new NotFoundException("Payout not found (or already taken off).");
                await Audit.RecordAsync(c, tx, scope.CompanyId, null, scope.UserId, "platform_payout", id.ToString(), "voided", "Platform payout taken off");
                return 0;
            });
            await live.ToCompany(scope.CompanyId, "platforms.changed");
            return Results.Ok(new { id });
        });
    }
}
