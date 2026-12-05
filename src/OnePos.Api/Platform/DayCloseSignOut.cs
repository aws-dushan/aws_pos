using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Claims;
using Dapper;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using OnePos.Api.Data;

namespace OnePos.Api.Platform;

/// <summary>
/// Closing a branch's business day signs everyone out there: a sign-in made before the branch's last day close is refused, so the
/// next morning starts at the PIN pad (or the sign-in page) and nobody sells or opens a shift under yesterday's cashier. A till's
/// branch is the one it signed in at; a back-office browser's is the branch it is working in (X-Branch-Id). Each sign-in carries its
/// time (SignedInAtClaim): the cookie's own issue time moves on every renewal, so it can't tell. A session from before the claim
/// existed is stamped with its cookie's issue time on its first request.
/// </summary>
public static class DayCloseSignOut
{
    public const string SignedInAtClaim = "onepos:signed-in-at";

    // Each branch's last day close, read at most every 30 seconds (every request of every till asks).
    private static readonly ConcurrentDictionary<Guid, (DateTimeOffset? ClosedAt, DateTime ReadAt)> LastClose = new();

    public static Claim Stamp(DateTimeOffset at) => new(SignedInAtClaim, at.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture));

    public static async Task ValidateAsync(CookieValidatePrincipalContext ctx)
    {
        var user = ctx.Principal;
        if (user?.Identity is not ClaimsIdentity identity || !identity.IsAuthenticated) return;
        DateTimeOffset signedIn;
        if (long.TryParse(user.FindFirstValue(SignedInAtClaim), NumberStyles.Integer, CultureInfo.InvariantCulture, out var unix))
            signedIn = DateTimeOffset.FromUnixTimeSeconds(unix);
        else
        {
            // Signed in before sign-ins carried their time: stamp it now with the cookie's issue time (kept on later renewals).
            signedIn = ctx.Properties.IssuedUtc ?? DateTimeOffset.UtcNow;
            identity.AddClaim(Stamp(signedIn));
            ctx.ShouldRenew = true;
        }
        var http = ctx.HttpContext;
        // The till's company and branch, else the back office's (the company and branch it is working in).
        var till = Guid.TryParse(user.FindFirstValue(RequestContext.TillBranchClaim), out var tb);
        Guid? branch = till ? tb : Guid.TryParse(http.Request.Headers[RequestContext.BranchHeader].ToString(), out var hb) ? hb : null;
        var companyText = till ? user.FindFirstValue(RequestContext.TillCompanyClaim) : http.Request.Headers[RequestContext.CompanyHeader].ToString();
        Guid? company = Guid.TryParse(companyText, out var co0) ? co0 : null;
        if (branch is not { } b || company is not { } co) return;
        var closed = await LastCloseAsync(http.RequestServices.GetRequiredService<Db>(), co, b);
        if (closed is { } at && signedIn < at)
        {
            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        }
    }

    private static async Task<DateTimeOffset?> LastCloseAsync(Db db, Guid companyId, Guid branchId)
    {
        if (LastClose.TryGetValue(branchId, out var hit) && hit.ReadAt > DateTime.UtcNow.AddSeconds(-30)) return hit.ClosedAt;
        var at = await db.Company(companyId, (c, tx) => c.ExecuteScalarAsync<DateTime?>(
            "select max(closed_at) from business_day where branch_id = @branchId and status = 'closed'", new { branchId }, tx));
        DateTimeOffset? closed = at is { } d ? new DateTimeOffset(DateTime.SpecifyKind(d, DateTimeKind.Utc)) : null;
        LastClose[branchId] = (closed, DateTime.UtcNow);
        return closed;
    }
}
