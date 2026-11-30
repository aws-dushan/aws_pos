# 4. FACTS integration

FACTS (SQL Server) is the ERP of the FACTS companies (e.g. European Bakery, EBL). ONE POS **reads** items, prices,
stock, payment methods, deliveries and BOMs from it, and **posts** bills, returns and stock documents to it through
stored procedures. A company with the ERP set to Standalone or AWS One skips all of this.

## Connection

- Set per company by an administrator: Companies & branches → **FACTS connection**. Tested, then encrypted with ASP.NET Data
  Protection (`Erp/ErpConnections.cs`); never shown again.
- Reads open the connection with `ApplicationIntent=ReadOnly` and run SELECTs only.
- Posting uses the same connection with `ApplicationName = "ONE POS posting"` and calls procedures only.
- Each branch maps to a FACTS **location** (e.g. ERBQS Al Qusais), a **wastage location** (e.g. WEBQS), the item types /
  item master / division on its menu, a **price type** (PTM) and **Platform prices from**: the FACTS location whose delivery
  platform price lists (CPL50) it sells at, e.g. ERBQS (one branch can use another's lists). Set under Companies & branches →
  branch → FACTS stock location.

![The FACTS connection dialog: tested, encrypted, never shown again](manual/images/tech-facts-connection.jpg)

![A branch's FACTS stock location: location, wastage location, item types, master, division and price type](manual/images/tech-facts-branch.jpg)

## What is read (`Erp/FactsSync.cs`)

| Data | FACTS source | How often |
| --- | --- | --- |
| Items | `STOCK_MASTER` of the branch's item types / master / division; sub-category (`STK_GRP2`) as menu category; stock unit, its other units (`STOCK_UNIT`) and their decimals (`UNIT_MASTER`) | Hourly, or **Sync items** |
| Outlet prices | `STOCK_PRICE` of the branch's price type (`PRICE_TYPE_MASTER`), VAT added where the branch's prices are before VAT | Every 5 min, or **Sync prices** |
| Platform prices | The platform customer's price lists (CPL50) of the location set as the branch's **Platform prices from** (e.g. ERBQS); newest valid list wins. A branch without it has no platform prices | With prices |
| Stock | `STOCK_LOCATION_MASTER` of the branch's location | Every 5 min, or **Sync stock** |
| Payment methods | `PAYMENT_METHOD` names starting with the location code (e.g. "ERBQS VISA CARD", "ERBQS Talabat") | Hourly, and when a location is set |
| BOMs | Outlet bills of materials (BOMO50) | With the regular sync, or **Sync from FACTS** |
| Deliveries | Stock transfers (STV50) into the branch's location, and its STR50 requests | When the Stock screen asks |
| What sold here | The location's POS documents of the last 14 days | **Switch on what sold here** |

Rules: new items arrive switched off ("New from FACTS"); items inactive or sale-blocked in FACTS switch off; a renamed item
keeps its ONE POS name; **FACTS prices always win** and an item without a FACTS price cannot be sold; every price change is
kept in `item_price_history` and rung-up bills keep their prices. Every run is logged in `erp_sync`.

### Units: "Sold as" (`Pos/SoldAs.cs`)

FACTS keeps an item's stock in one unit and can convert others to it (`STOCK_UNIT`): Sprite is kept in LTR, and
1 PCS = 0.33 LTR. Each FACTS item is sold in one of its units, its **Sold as** unit (`menu_item.erp_unit`; all its units are
in `item_unit`, the stock unit with `per_unit` 1):

| Item | Sold as |
| --- | --- |
| Made from a FACTS BOM | The BOM's unit (the bill's repacking counts in it) |
| Chosen on the item (Menu → item → **Sold as**) | That unit, while FACTS still has it |
| Any other | FACTS' stock unit. Nothing is picked by itself. |

- Bills, returns and wastage go to FACTS in that unit, and FACTS converts to its stock unit: 1 PCS of Sprite takes
  0.33 LTR off stock. Each bill line keeps the unit it was sold in (`order_line.erp_unit`), so a later return goes in the same unit.
- Prices are not converted: the outlet price in FACTS (Sprite 7.00 in price type OP1) is the price of one sold item. On a FACTS-linked platform's bill the platform's CPL50 price is used instead, and the outlet price may be missing.
- Stock read from FACTS is counted in the sold unit (7.92 LTR of Sprite = 24 PCS), so the till's stock left, short-stock
  blocking and the stock report all count cans. Wastage and stock returns recorded in another unit are converted
  (`sold_qty()`).
- `usp_ONEPOS_SaveInvoice` gives a line its batch by the line's quantity in the stock unit (its `STOCK_TRANSACTION`
  row, which FACTS converted), as the batch holds it.

## What is posted (`Erp/FactsPosting.cs`)

**Salesman.** Each person can have a FACTS salesman (Users → **FACTS salesman**, `app_user.facts_salesman`, one for every company). When a
document goes to FACTS, the sender adds `<Salesman>` (the salesman of the person it belongs to) to its XML, and ONE POS' procedure puts it on
the header (`*_SMAN_DOCNO`) when FACTS has that salesman; nobody picked = the field stays as before (empty). Whose: a bill, the cashier who
took its payment; a PSR51, who made the credit note (not the bill's salesman); an advance (QRV51) or one given back (PV51), who took or gave the
money; a deposit (QRV50), who recorded it; wastage, a give-away or a return to store, who recorded it (a day's draft STV50: its first entry);
a stock request, who asked; a repacking (RPO50), its bill's cashier or its wastage's recorder; a CPL50 price list, who posted the prices
(none: the customer's last list's salesman, as before). OSMPI has no salesman. SR50 (the FACTS developer's procedure) gets none.

| ONE POS event | Queue kind | FACTS document | Procedure | Posted as |
| --- | --- | --- | --- | --- |
| Bill paid (and paper slip keyed in) | `invoice` | **POS51**, numbered with the invoice number (`INV-<branch>-000001`, or the company's shared plain number) | `usp_FQAPI_PWA_POS_SaveInvoice` (FACTS' own), or `usp_ONEPOS_SaveInvoice` (same, then FIFO batches per line) | ONEPOS |
| Whole bill returned | `refund` | **PSR51** copied from the bill's POS51, numbered with the credit note number | `usp_ONEPOS_PostReturn` | POSBAKERY |
| Bill with BOM items | `repacking` | **RPO50** repacking voucher, posted per bill (or one draft per day) | `usp_ONEPOS_PostRepacking` / `usp_ONEPOS_SaveRepacking` | POSBAKERY |
| Wastage or marketing of BOM items | `repacking` | **RPO50** posted first, making the wasted quantity from its BOM materials (FIFO batches), whatever the repacking setting; the STV50 or MCV50 waits for it (`after_id`). On approval, the materials' stock is checked, not the made item's | `usp_ONEPOS_PostRepacking` | POSBAKERY |
| Wastage approved | `wastage` | **STV50** location → wastage location, FIFO batches | `usp_ONEPOS_PostWastageTransfer` (or draft `usp_ONEPOS_SaveWastageTransfer`) | Approver's FACTS user |
| Return to store approved, check-in shortfall | `return` | **STV50** back to the origin location | `usp_ONEPOS_PostWastageTransfer` | Approver's FACTS user |
| Marketing give-away approved | `marketing` | **MCV50** to the marketing expense account at batch cost | `usp_ONEPOS_PostConsumption` | Marketing FACTS user |
| Future order's advance taken | `advance` | **QRV51** posted: net Dr the payment method's account (card 2315, the outlet's cash) / Cr **2802 POS CUSTOMER ADVANCES**, Ref no `ADV-<branch>-000001`. The bill on collection is a normal POS51 paid by **ADVANCE** plus the balance, sent only once its advances are posted, and linked to them both ways (POS51 `SAL_REFNO2`, QRV51 `QRP_BEFORE_DOCTYPE/DOCNO`). | `usp_ONEPOS_PostAdvance` | POSBAKERY |
| Future order cancelled, advances given back | `advance_return` | **PV51** posted, one per order: the money goes back in cash (a card advance too), so a line per advance Cr the outlet's **cash** account (its FACTS cash payment method, sent as `CashMode`; never 2315), linked to the advance's QRV51 (`RPDET_BEFORE_DOCTYPE/DOCNO`), and one line Dr **2802** for the total; department 102, analysis code 04, Ref no = the first refund's number (`ADV-<branch>-…`). Sent once the order's QRV51s are posted; advances left out of FACTS are left out of it | `usp_ONEPOS_PostAdvanceReturn` | POSBAKERY |
| Stock request approved | `request` | **STR50** store → outlet; salesman = the FACTS salesman picked on the user who made the request (Users); else salesman, division and department copied from the outlet's last STR50 that has a division (a new outlet with none: the division and department most STR50s of the last 90 days carry, no salesman) | `usp_ONEPOS_PostTransferRequest` | Approver's FACTS user |
| Bank deposit recorded on a till | `deposit` | **QRV50** saved, not posted (accounts post it): Dr **2322** EIB collection / Cr the outlet's cash account (its cash payment method's account, e.g. ERBQS CASH → 2205), no sub-ledger, Ref no = bag or slip number, narration "Deposit &lt;slip&gt; &lt;branch&gt; &lt;dd/MM/yyyy&gt; taken by &lt;name&gt;" | `usp_ONEPOS_PostDeposit` | POSBAKERY |
| Prices posted (Prices page, not queued: posted at once, `Pos/Prices.cs`) | — | **OSMPI** outlet price import (the branch's price type, written to STOCK_PRICE by FACTS' own `usp_SIT_XLSTOCKPRICE_INSERT`) and one **CPL50** customer price list per platform at the branch's platform price location, changed items only, valid from today to 31 Dec 2030; FACTS' OSMPI check answers rows with a column twice (DFESDET_MESSAGE), so replies are read first-column-wins; once posted, the page answers at once and the prices are read back from FACTS in the background (the till and the page reload on `menu.changed`) | `usp_ONEPOS_PostPrices` | Branch's FACTS user for price posting |

```mermaid
flowchart TB
  subgraph POS["ONE POS"]
    E1[Bill paid] --> Q
    E2[Bill returned] --> Q
    E3[Wastage / give-away / return / request] --> AP{Branch approver}
    AP -- approve --> Q
    AP -- reject --> X[Not sent]
    Q[(erp_post queue<br/>pending)] --> S[Sender every 30 s]
  end
  S -- Post to FACTS on +<br/>branch has Posts from --> P[FACTS procedure]
  P --> FA{FACTS approval<br/>usp_DocumentAutoApprove}
  FA -- ok --> OK[Document posted<br/>POS51 PSR51 STV50 MCV50 STR50 RPO50]
  FA -- refused --> RB[Procedure removes it]
  OK --> L1[erp_post = posted<br/>FACTS doc no. kept]
  RB --> L2[erp_post = failed<br/>retry 1, 2, 4 … 60 min, 10 tries]
  L2 -. Re-push / Leave out .-> Q
```

Sources of the ONE POS procedures are in `db/facts/`. "Posted" means FACTS' own approval framework ran
(`usp_DocumentAutoApprove` and the document's `DOCUMENT_PROCEDURES` steps), so FACTS shows the document as posted; if FACTS
refuses, the procedure removes what it saved, so nothing half-done stays.

### The invoice XML

The same XML the old outlet POS (Polaris) sends: `/data/Invoice` with invoice number and date, currency, location, gross,
net and VAT, `Party` (walk-in customer AR C0006; `BillToAddress` is required), `ReceiptDetails` per payment (ReceiptMode =
the FACTS payment method name, e.g. "ERBQS VISA CARD"; card type picked by the cashier; a platform's payment = the method
chosen for that platform at the branch in Administration → Delivery platforms, `platform_payment_mode`, e.g. "ERBQS TALABAT";
none chosen = the bill waits with "No FACTS payment method chosen") and `InvoiceDetails` per line
(item code, qty, unit, rate, discount, VAT). The unit is the line's **Sold as** unit (see Units above). Notes:

- **Discounts go on the lines only**; the header discount is 0 and header gross is the lines' total after discount. FACTS
  books header and line discounts both, so sending both took discounts off twice (fixed 31 Oct 2026, 124 bills re-sent).
- A combo sends one line per chosen item with its own code, discount and VAT shared by amount. FACTS has no combo of its own,
  so the combo names go in the narration (`PartyName`, which FACTS reads as at most 200 characters) after the customer and any
  pre-approved discount reason: "Walk-in - Combo: Burger Meal x2, Kids Box".
- A platform's order number goes into the POS51's customer LPO field (`SAL_REFNO`).
- The order type goes as `DeliveryMode` (Dine In, Takeaway, Delivery). FACTS' own procedure ignores it, so `usp_ONEPOS_SaveInvoice` writes it as the bill's delivery terms (`SAL_DELTRM_DOCNO` / `SAL_DELTRM_DESC`): the active `DELIVERYTERM_MASTER` row with that name, spaces aside (DI DINE IN, TA TAKE AWAY, DEL DELIVERY). A dine-in platform order (Talabat Kitchen Dine In) is Dine In. Bills before this were set once by `db/facts/fixes/2026-11-26_pos51_delivery_terms.sql`.
- Document numbers are at most 20 characters (`INV-<branch code>-000001`).
- Sending the same number again makes FACTS **revise** the POS51 (old one deleted, recreated); it never doubles.

### The sender

- Runs every 30 seconds (at once when woken by a new bill) for companies with **Post to FACTS** on, and only for branches
  with a **Posts from** date. That date must be after the old POS's last day at the branch: both must never post the same day.
- Up to 50 due rows per round, oldest first. A bill waits for its own repacking voucher; a PSR51 waits for its bill's POS51.
- On failure it retries up to 10 times, waiting 1, 2, 4 … up to 60 minutes; then the row stays `failed` with its error.
- Administration → **FACTS posting** shows the queue: **Dry run**, **Push now**, **Re-push failed**, **Re-push**, **Leave out**.


![Administration → FACTS posting: the master switch and the company options](manual/images/tech-facts-posting.jpg)

### Company options (FACTS posting page)

| Option | Choices |
| --- | --- |
| Batches | Finance assigns later (batch update), or FIFO batch with each bill (`usp_ONEPOS_SaveInvoice`) |
| Wastage | Finance enters in FACTS, or draft transfer from ONE POS; with a branch approver it is posted on approval |
| BOM items (repacking) | Off, draft per day, posted per bill |
| Refunds | Not posted (finance enters them), returned bills as PSR51, or SR50 via a named procedure |
| Future orders' advances | Not posted (the bill on collection carries every payment, advances included, as normal payments), or QRV51 to advances (each advance posted when taken; the bill paid by ADVANCE) |
| Bank deposits | Not sent (accounts enter them), or QRV50 not posted (each deposit saved in FACTS as soon as it is recorded on a till; accounts post it) |

### Future orders' advances

A future order (`Pos/FutureOrders.cs`) is an order with a collection time (`pos_order.collect_at`, `future_status` waiting →
collected / cancelled, `future_ref` FO-…). While it waits, every payment on it is an advance (`payment.is_advance`, its own
number `advance_no`), counted in the shift and day it was taken; the order stays open even when paid in full. Collecting moves
the order to that business day and gives it that day's next order number, so its tax invoice and POS51 are dated the collection day; the balance is paid as on any bill.
With the QRV51 option, each advance is queued as `advance` (`payment_id`); the bill's XML takes the posted advances as one
`ADVANCE` receipt line, and the sender holds the bill until they are posted. An advance left out of FACTS is sent on the bill as
a normal payment instead (the bill is rebuilt). The bill's XML also carries `FutureOrder` (FO number and its posted advance
numbers), which `usp_ONEPOS_SaveInvoice` uses to link the POS51 and its QRV51s. Cancelling an order gives every advance back
(a `refund` payment each, `reference` = the advance's number) and queues ONE `advance_return` for the order
(`FactsPosting.EnqueueAdvanceReturnAsync`, unique per `order_id`): a line per advance whose `advance` posting isn't skipped. The
sender holds it until those QRV51s are posted; leaving an advance out rebuilds it without that advance (none left: skipped). A collected future order's bill returned whole: the credit note refunds only the balance, the PSR51 (a copy of
the POS51) puts the ADVANCE part back on 2802, and the order goes back to waiting as a new order (same FO number) that takes over
the advance payment rows and their QRV51 postings (`FutureOrders.BackToWaitingAsync`); its next bill is paid by ADVANCE again. FACTS' side (the ADVANCE sign, and QRV51's posting that moves the advance on to 2802) is described in
[FACTS changes for future-order advances](reference/facts-future-order-advances.md); `usp_ONEPOS_PostAdvance` is created in FACTS before the option is switched on.

![FACTS posting: future orders' advances as QRV51 (procedure usp_ONEPOS_PostAdvance)](manual/images/tech-facts-advances.jpg)

![The posting log of a branch: each advance (ADV-…) queued as it was taken, and the collected bill's POS51 waiting for them](manual/images/tech-facts-advances-log.jpg)

| Step | FACTS document | 2802 POS customer advances |
| --- | --- | --- |
| Advance 200 by Visa | QRV51: net Dr 2315 200 / Cr 2802 200 (saved in Others mode with party AR / C0006 and Others account 2315; FACTS' QRV51 posting makes Dr 2315 / Cr C0006 and Dr C0006 / Cr 2802, its default account), Ref no ADV-…; links to its POS51 later in `QRP_BEFORE_DOCTYPE/DOCNO` | 200 held |
| Collected, bill 500 | POS51: receipts ADVANCE 200 (Dr 2802) + Visa 300 (Dr 2315), Cr AR/C0006 500; `SAL_REFNO2` = FO-… advances QRV51 … | 0 |
| Bill returned | PSR51 (copy of the POS51): ADVANCE 200 back (Cr 2802), Visa 300 back | 200 held again |
| Collected again | New POS51 paid by ADVANCE again | 0 |

### Bank deposits

A bank deposit is recorded on a till (amount, bag or slip number, who takes it; `Days.cs` POST `/shifts/{id}/deposit`). With
the **QRV50, not posted** option (`company.facts_deposits = 'qrv50'`), it is queued at once as `deposit` (`erp_post.deposit_id`) for
branches with a FACTS location and a **Posts from** date on or before the deposit's day. Deposits recorded before the option
was on are not sent.

`usp_ONEPOS_PostDeposit` saves one QRV50 in "Others" mode, dated the deposit's business day: party (credited) = the outlet's
cash account with no sub-ledger, Others account (debited) = 2322, default cash account 2202 untouched, division 50, no
department or salesman. FACTS' QRV posting (`usp_QRV_APPR_AccountsUpdation`) asks for a party sub-ledger only when the party
account has `ACMST_SUBLEDGER_EXISTS = 1`; the outlet cash accounts have 0, so accounts can post it as it is. The QRV50 is
**not posted**: accounts check it against the bank statement and post it with FACTS' Approve (Transaction Posting); only then
does it reach the ledger. ONE POS' deposit id is kept in `QRP_UD_LABEL5` ("ONEPOS &lt;id&gt;"), so a retry finds the saved
QRV50 (posted or not) and answers "Already sent"; it never saves a second one and never changes or removes one already saved.
FACTS' ledger keeps only the first 50 characters of the narration and leaves the ledger reference empty, so the slip number
starts the narration.

| Step | FACTS ledger |
| --- | --- |
| Deposit 120.00 at Al Qusais, slip E40118… | QRV50 saved, nothing in the ledger yet |
| Accounts post the QRV50 in FACTS | QRV50: Dr 2322 120.00 / Cr 2205 120.00 |

Cash to bank shows each deposit's QRV50 number (or Sending / Failed). If accounts delete a QRV50 in FACTS, ONE POS still shows
its number. Accounts don't make an RV50 for these deposits.

## Changing anything in FACTS

- ONE POS' procedures are created in FACTS by the business (or by a developer only with their explicit go-ahead), using
  the scripts in `db/facts/`. `tools/facts-create-proc.cs` creates a procedure and never replaces one.
- Before a new posting procedure goes live, run its rehearsal in `db/facts/tests/` (`rehearse_post_*.sql`): it posts one
  document inside a transaction and rolls it back, proving the procedure and FACTS' approval steps work.
- One-off corrections live in `db/facts/fixes/`, dated. They are run by hand in FACTS, never by the app.
- Check posting rights first: FACTS limits who may post some documents (STV50 and MCV50 "Transaction Posting" are restricted
  to named users and roles), which is why stock documents post as the approver's FACTS user.

## Cost of sales

POS51 cost in FACTS is only right after FACTS' cost recalculation. The **Gross profit** report therefore uses
qty × the batch's landed cost (`STOCK_BATCH_MASTER.BATMST_LANDED_COST_RATE`) and shows lines without a batch as "no cost yet".
