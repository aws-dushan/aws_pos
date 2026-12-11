# About this manual

This manual covers every ONE POS user, from cashier to administrator, and is organised by task: find the job you want to do, then follow the steps.

ONE POS is the restaurant point of sale for the group's companies and branches. It runs in a web browser, on the till and in the back office, and posts sales to FACTS. What you see depends on your role and on the branch chosen in the header. Each company sees only its own data: the database itself keeps companies apart, not just the screens.

| Role (as set up for a new company) | Mostly uses |
| --- | --- |
| Cashier | Register, Orders, Day & shifts (own shift), Customers |
| Waiter | Floor, Register |
| Kitchen | Kitchen display, Stock (wastage) |
| Supervisor | Everything a cashier does, plus voids, refunds, no sale, reports |
| Branch manager | Everything at the branch except users and reopening a day |
| Head office | Everything, every branch |
| Finance | Reports, FACTS posting, finance invoices |

Roles can be changed by an administrator (see Admin → Users and Roles), so your menu may show more or fewer screens than listed here.

The screenshots come from a demo restaurant ("Marina Grill · Dubai Marina") with made-up data, never from a live branch.

# Getting started

There are two ways in: back-office staff sign in with a user name and password, cashiers sign in at a till with a PIN of at least 4 digits.

## Sign in to the back office

1. Open ONE POS in the browser (live: `https://ralsnahashho.dyndns.org:1000/onepos`).
2. Type your user name and password, then **Sign in**. User names are not case-sensitive.
3. The first time, you are asked to choose a new password: at least 8 characters, letters and digits, not containing your user name.

ONE POS never stores your password itself, only a scrambled form of it that can't be turned back into the password. Five wrong passwords lock the account for 15 minutes.

![The back-office sign-in page](images/login.jpg)

To change your password later: click your name at the top right → **Change password**.

## Sign in at a till

A till is a PC that a manager has set up for one register (user menu → **Use this device as a till**, then pick or create the register, e.g. T3 · Till 3).

1. On the till, the screen shows **Enter your PIN**.
2. Type your PIN on the pad and tap **Sign in**.
3. If the till says **This device isn't a till yet**, ask a manager to set it up with **Manager sign-in**.

![The till's PIN pad](images/till-pin.jpg)

Your PIN is yours alone: no two people in the company can have the same PIN, so everything done at the till is recorded under your name. Never share it. Five wrong PINs pause PIN sign-in for 5 minutes; a manager can reset a PIN under Users.

## The header

| Item | What it does |
| --- | --- |
| Company › Branch | Picks the branch you are working in. Every page (menu, customers, reports, stock) follows this branch. |
| Shield icon | Approvals waiting for you, with a count. |
| Newspaper icon | Daily summaries and alerts for your branches. |
| Report a problem | Sends a problem report, with a screenshot, to the administrators. |
| ? | Keyboard shortcuts and help. |
| Your name | Change password, dark theme, reduce animations, use this device as a till, sign out. |

## The main menu

The menu on the left is grouped into **Service** (Dashboard, Floor, Reservations, Register, Kitchen, Day & shifts, Approvals, Orders), **Back office** (Stock, Ingredients, Reports, Customers, Vouchers & loyalty, Delivery platform report, Paper sales, BOM, Discounts, Menu, Tables & floors) and **Administration**. You only see the screens your role allows, and some only appear when the branch uses them (Floor and Reservations need table service, Kitchen needs the kitchen switch). Collapse the menu with the arrow at its foot; on a phone it moves to the bottom.

## The dashboard

The home page shows today's sales, live, compared with the same time yesterday. Cashiers see their own register; managers see the whole branch.

![The dashboard: today's sales, payments, open orders and the shift card](images/dashboard.jpg)

# Cashier

A cashier's day is: open your shift with the float, take orders and payments on the Register, then close your shift with a blind count. The till takes no payment until your shift is open.

```mermaid
flowchart LR
  A[Sign in with your PIN] --> B[Open your shift<br/>count the float]
  B --> C[Take orders<br/>and payments]
  C --> D[Cash in / out<br/>safe drops]
  D --> C
  C --> E[Close your shift<br/>blind count]
  E --> F{Difference within<br/>the tolerance?}
  F -- yes --> G[Shift closed<br/>print the report]
  F -- no --> H[Needs approval<br/>from a manager]
  H --> G
```

## Open your shift

1. On the Dashboard, Register or Day & shifts, find **Open your shift**. On a back-office PC you are first asked **Taking payments on this PC?**: pick the register.
2. Tap each denomination (1000 down to the 0.25 coin) and type how many you have. **Total** adds them up.
3. Tap **Open shift · amount**.

The first shift of the day on a till is checked against that till's **last closing count**, shown at the top with the date and who closed. The same amount shows **✓ Same as the last closing count**. A different amount needs a **reason** (for example, Taken to the office overnight) before the shift opens, and both counts, the difference and the reason print on the shift and day reports under **Opening check**. A till with no earlier close, or a later shift on the same day, is checked against the usual float instead: a difference is only noted. A branch whose usual float is 0 (for example a cloud kitchen that keeps no cash) opens the shift with nothing counted: tap **Open shift · 0.00**.

You can have only one open shift, on one register. Where the branch shares one drawer, you simply sell.

## Take an order

1. Open **Register** and pick **Takeaway** (counter order), **Delivery** (name, phone, address) or **Dine-in** (opens the Floor to seat a table). Only the order types the branch takes are shown. Orders already started are listed under **Open orders**.

![The Register: pick the order type, or carry on with an open order](images/register-start.jpg)

2. Tap item tiles to add them. Use **Search the menu** or the category tabs.
3. Items marked **Options** or **Combo** open a dialog: fill the **Required** groups, add a **Kitchen note (optional)**, then tap **Add · AED x**.

![Choosing options: Cooking is required, Extras are optional](images/register-options.jpg)

4. Items sold by weight (KG, LTR) ask **How much, in kg?**: type the amount and tap **Add**.
5. To change a line, tap it: use **− / +**, **Note**, **Discount** or the bin.

![An order on the Register: items on the left, the order with Send and Pay on the right](images/register-order.jpg)

| Tile shows | Meaning |
| --- | --- |
| Sold out today | Cannot be sold today. |
| No price yet | FACTS has no price for it at this branch: it cannot be sold. Tell your manager. |
| Out of ingredients | Not enough stock for its recipe (branch rule Block). |
| Ingredients low / Only N left | A warning only: you can still sell. |

Once an item has gone to the kitchen, its note cannot change and its quantity cannot go below what was sent. Removing it is a void and needs a supervisor (**This went to the kitchen. Ask a supervisor to void it.**).

```mermaid
flowchart LR
  T[Register:<br/>add items] -- Send --> K[Kitchen display:<br/>New]
  K -- Start --> P[Preparing]
  P -- Ready --> R[Ready to serve /<br/>order-ready TV]
  R -- Served --> S[Served]
  T -- Pay --> PAY[Payment taken<br/>tax invoice number]
  PAY --> RC[Receipt printed]
  PAY --> FX[Sent to FACTS<br/>as POS51]
  PAY -. Orders, Return .-> RET[Credit note<br/>money back, items to stock]
```

## Delivery and platform orders

- **Own delivery** needs the customer's **Phone** and **Delivery address** before it can be paid.
- For Talabat, Deliveroo, Careem and other platforms switched on at this branch, tap the platform's chip and type the **platform order number (needed)**. No phone or address is needed: the platform delivers. The platform's own prices apply.
- A platform whose orders are dine-in (e.g. Talabat Kitchen Dine In) is chosen on a **Dine-in** order: seat the table, tap the platform's chip and type its order number. **Walk-in** takes the platform off again. The kitchen ticket shows the table and the platform's order number.
- The payment screen offers only the payment types the branch takes for that order type. When a branch takes an order type only through platforms (only **Platform** ticked), there is no **Walk-in** or **Own delivery** chip, and with just one platform for that order type a new order starts already as that platform's: type its order number.
- A platform deal goes under the platform's **offer** chip: **We pay** (a discount on our bill) or **the platform pays**.
- The platform chip and offer lock once money has been taken.

## Customers

A customer is optional except for own delivery. In **Customer (optional): name or phone**, type at least 4 digits or 3 letters and tap the match to see visits, spend, points and notes (such as allergies). A new phone with a name becomes a customer when the order is paid. Customers belong to one branch.

## Give a discount

1. Tap the **Discount** chip by the subtotal (whole bill), or **Discount** on a line (one item).
2. Tap a ready-made discount, or under **Type a discount** pick **% off** or **AED off**, add a **Reason**, and tap **Apply**.
3. If it is over your role's limit, **Manager approval** opens (see below).

![The discount window: a ready-made discount, or type your own](images/register-discount.jpg)

**Remove discount** takes it off. A customer with a pre-approved discount gets it automatically.

## Send, bill and pay

- **Send (N)** sends new items to the kitchen (only where the branch has a kitchen). Paying also sends anything not yet sent.
- **Bill** (dine-in) prints the bill marked **BILL · NOT PAID YET**.
- **Pay AED x** opens **Take payment**.

![Take payment: method, amount and the number pad](images/register-pay.jpg)

| Method | What to do |
| --- | --- |
| Cash | Tap **Exact** or a note, or type the amount. **Change to give** shows; the drawer opens. |
| Card | Pick the card type (VISA, MASTER…); optionally the approval code or last 4 digits. |
| Voucher | Type the **Voucher code**, then **Use x**. |
| Points | Customer's loyalty points, usable from the company's minimum. |
| Account | Charge to a **Customer account**. |
| Platform | Platform orders: the platform pays us. |
| Other | Any other agreed method. |

- Paying less than due is a part payment: **Take AED x**, then take the rest.
- **Split payment** adds several parts (e.g. cash and card) and takes them together.
- A 0.00 bill (e.g. 100% complimentary) shows **Complete · nothing to pay**.

ONE POS never sees or keeps card numbers: the bank's terminal takes the card, and ONE POS records only the card type and amount. If the network drops while you pay, just tap again: ONE POS recognises the repeat and never takes the payment twice.

After payment the receipt prints and a message says **Paid. Give AED x change.** with a **Receipt** button. Without a receipt printer, the receipt opens on screen with **Print**. Where the branch's **Receipt after payment** is off, nothing prints: a customer who asks for a receipt gets it from **Orders** → the bill → **Print**.

The tax invoice number (e.g. INV-EBL-01-000123) is given at the moment the bill is fully paid, one unbroken sequence per branch, and the same number goes to FACTS. The receipt shows TAX INVOICE in English and Arabic, the company's TRN, the amount before VAT and the VAT. A paid bill can't be changed or deleted by anyone; a mistake is corrected with **Return**, which makes a credit note referring to it.

## More options (⋯)

| Option | Use it to |
| --- | --- |
| Park & start another | Keep this order open and start a new one. |
| Split bill | Move chosen items to a separate bill or another table (before any payment). |
| Move or join tables / Merge another table's order | Dine-in table changes. |
| No sale (open drawer) | Open the drawer without a sale; pick a reason. Shown on the Z report. |
| Void order | Cancel an unpaid order. Needs a supervisor once items were sent. A future order with no advance voided here is cancelled on **Future orders** too. |

Only one till edits an order at a time. Another till sees **Open on …** and can tap **Take over**.

Every void, no sale and discount is recorded with your name and reason, counted in the day's Z report, and listed in the day-end email to managers.

## Manager approval

When something is over your limit (a discount, a cash out, a refund of an earlier day), the **Manager approval** window offers three ways:

```mermaid
flowchart LR
  X[Discount, cash out or refund<br/>over your limit] --> W{Manager approval}
  W -- Manager here --> M1[Manager types<br/>their PIN]
  W -- Send to a manager --> M2[Manager approves under<br/>Approvals or the shield icon]
  W -- Code --> M3[6-digit code<br/>from the email]
  M1 --> OK[Approved: that one action,<br/>once, within 15 minutes]
  M2 --> OK
  M3 --> OK
  M2 -. rejected .-> AG[Ask again]
```

1. **Manager here**: the manager types their PIN and taps **Approve**.
2. **Send to a manager**: tap **Send request** and wait. The manager approves under Approvals or the shield icon. If rejected, you can **Ask again**.
3. **Code** (discounts only): the 6-digit code from the approval email, valid once, for 24 hours.

An approval covers that one action, once, within 15 minutes. You cannot approve your own request.

## Reprint a receipt or return a bill

1. Open **Orders**. Filter by **All / Open / Paid / Refunded / Voided** or search by number, table, name or phone.

![Orders: today's orders with their status, and Return on paid ones](images/orders.jpg)

2. Tap a paid order, then **Print** to reprint. A voided order shows **VOID · NOT A TAX INVOICE** and can't be printed.
3. To return it, tap **Return**, pick the reason (e.g. **Wrong item**, **Food quality**, **Charged twice**) and tap **Return AED x**.

![Returning a bill: the whole bill comes back, with a reason](images/orders-return.jpg)

The whole bill is returned: each payment goes back the way it was paid, the items go back on stock, and a tax credit note is made (open it from the **Credit note** button). The same business day needs no approval; an earlier day needs a manager. A bill already partly refunded cannot be returned again.

## Future orders

An order for a later day (a cake for Saturday): the customer pays an advance now and the rest when they collect. **Future orders** is in the main menu where the branch has it switched on (Companies & branches).

![Future orders: each order with its collection time, FO number, advance and balance](images/future-orders.jpg)

1. Tap **New future order**. Enter the customer's name and phone, **Collected** or **Delivered** (with the address), the date and time, and a note (e.g. the writing on the cake). Tap **Next: items**.

   ![A new future order](images/future-new.jpg)

2. The register opens with the order: the band at the top shows its FO number and when it is collected. Add the items, then tap **Take advance**. Today's stock doesn't limit a future order: items with no stock left, or sold out today, can still be added, as they are made or delivered for its day.

   ![The register with a future order: payments here are advances](images/future-register.jpg)

3. Type the amount the customer pays now (it starts at 0, up to the total), by any payment method. To split it, tap **Split payment**, **Add** each part, then **Take AED …** takes the parts as they are; the rest is paid on collection.

   ![Taking an advance](images/future-advance.jpg)

   The advance receipt prints: the future order number (FO-…), when it is collected, each advance with its number (ADV-…) and the balance due. It is not a tax invoice.

   ![The advance receipt](images/future-receipt.jpg)

4. The order waits on **Future orders** under **Today**, **Tomorrow**, **Overdue** or **All open**. It is not among the register's open orders. Use **Items & advance** to change the items or take more, **Send** to send it to the kitchen, **Ready** when it is made, ✎ for another date or note, and the receipt button to print the advance receipt again.
5. When the customer comes, tap **Collect**. With a balance, the register opens to take it as on any bill. Paid in full, tap **Hand over**: the tax invoice prints at once. Where the branch blocks selling short of stock, every item must be in stock by then (the bill takes it from FACTS stock): an item not yet received stops the collection with *… has no stock left at this branch. Receive it before collecting the order.*

   ![Collecting an order paid in full](images/future-collect.jpg)

The advance counts in the shift and day it was taken; the balance in the day it is collected. On collection the order takes that day's next order number. The tax invoice is dated the collection day and shows each advance with its date and number, then the balance as paid.

So the day an advance is taken has more payments than sales, and the collection day has more sales than payments. Every place shows why:

| Where | What it shows |
| --- | --- |
| Shift and day X/Z reports | Under **How we were paid**, **Future orders' advances**: **− Taken for a later bill** (each FO number, how it was paid, and when it was billed or is to be collected, or cancelled), **+ Paid earlier by advance** (each FO number, its bill and the day the advance was taken), **+ Advance given back (cancelled)**, then **= Paid for this day's sales** (a shift: **= Paid for my sales**), which matches the sales. Closed days show it too, up to date. |
| Orders | A collected bill paid by an advance on an earlier day shows **Advance 96.00 paid 30 Nov** under its total. |
| Reports → Invoices | **Paid by** names it: **Advance 30 Nov Mastercard 96.00**. |
| Reports → Finance invoices | **Payment type** names it: **Advance 30 Nov · Mastercard**. |
| Reports → Summary | Under **Collection**, after **Total, net collection**: **Advances taken for a bill outside these days** (−), **Paid by advance before these days** (+), **Advances given back (cancelled orders)** (+) and **Total, collected for these sales**, which matches **Total, net sales**. A **Future orders' advances** table lists each one: FO number, the day it was taken, how it was paid, and the bill (billed when, to collect when, or cancelled). An advance taken and collected within the chosen days is in both the collection and the sales, so it isn't listed. The Excel export has the same. |

A shift's sales are the bills it took a payment for other than an advance; a bill paid in full by its advance is in no shift's sales, and its advance shows in the shift that took it.

![The tax invoice on collection: the advance, then the balance](images/future-invoice.jpg)

**Cancel** (⊘): give a reason. The advance goes back in cash from your drawer, the card part too (never back to the card); a voucher advance comes back as a new voucher. The order is voided. As with returning a bill, an advance taken on an earlier day needs a manager.

**Return after collection** (Orders → **Return**, the whole bill only): the bill is returned and only what was paid at collection goes back to the customer. The advance stays: the order goes back to **Future orders** as waiting, with the same FO number, items and advance, to be collected again (change the date with ✎).

**In FACTS** (where the company posts advances, see FACTS posting):

| When | In FACTS |
| --- | --- |
| An advance is taken | A posted QRV51 for it: the cash or card account in, POS CUSTOMER ADVANCES (2802) out |
| The order is collected | The bill (POS51) paid by **ADVANCE** (all its advances together) plus the balance as paid; the bill and its QRV51s show each other's numbers |
| The collected bill is returned | The return (PSR51) puts the advance back on 2802; the next collection takes it off again |
| The order is cancelled | One posted PV51 for the order: POS CUSTOMER ADVANCES (2802) in, the outlet's cash account out for every advance (card ones too); each line shows its QRV51 |

## Cash in and out

With your shift open, tap **Cash in / out**, pick a tab, a reason, the amount, then **Record**. No tab is picked when it opens: choose **Safe drop**, **Cash in**, **Cash out** or **Bank deposit** each time. Cash taken to the bank is always **Bank deposit**, never a safe drop with the slip number as its reason.

![Cash in or out: safe drop, cash in, cash out or bank deposit](images/cash-dialog.jpg)

| Tab | Reasons |
| --- | --- |
| Safe drop | Cash moved to the safe. |
| Cash in | Change from the safe, float top-up (float), or **Cash to deposit to bank**: cash owed to the bank (e.g. held from before ONE POS), added to Cash to bank with the note typed. |
| Cash out | Supplier paid, petty cash, staff advance. Over your limit needs approval. |
| Bank deposit | Cash taken to the bank. The bag or bank slip number and who takes it are required. |

A bank deposit is recorded only here, on the till, before the shift is counted: it comes off the drawer's expected cash, so the count balances. Cash from the safe goes back into a drawer first (**Cash in**, Change from the safe) and is then deposited from it.

## Close your shift

1. Tap **Close shift** (or your name → **Close my shift**).
2. Count the drawer by denomination. You do not see the expected amount first (blind count).
3. Tap **Close shift · x**. The variance shows now; outside the branch tolerance it **Needs approval** from a manager.
4. Print your shift report with **Print**.

![Closing a shift: count each denomination; the difference shows after closing](images/close-shift.jpg)

**X report** shows your shift so far without closing it. Shift and day reports (X so far, Z once closed) read in four blocks:

| Block | Answers |
| --- | --- |
| 1. What we sold | Net sales, by order type (delivery platforms on one line, named underneath), discounts, returns, VAT |
| 2. How we were paid | Card (by card type), platforms (they pay the outlet), cash and the rest; the total matches the sales. Where future orders' advances were taken, used or given back, they are listed underneath with **= Paid for this day's sales** (see Future orders) |
| Opening check | Only when the first shift of the day on a till was checked against its last closing count: **Same as last close ✓**, or the last closing count, what it opened with, the difference and the reason |
| 3. Cash drawer | A sum from the **opening count**: + cash sales, − returns, every cash in, cash out, safe drop and bank deposit with its reason, = what the drawer should hold; the count at close and the difference (each cashier underneath); **Still to deposit**, as on Cash to bank. The day report adds a **float check**: the branch's fixed float (usual float per till) + still to deposit = what the drawer should hold, against the count, so a float spent and not yet topped up shows as **Float short by**. The opening check asks whether money left the drawer between closing and opening; the float check asks whether the whole fixed float is there. A drawer that closed and opened with the same 1,800 against a 2,000 float passes the opening check and shows **Float short by 200.00** until it is topped up |
| 4. Also | Voids, wastage, give-aways, cash in and out |

The shift X report keeps the count blind: it shows what should be in the drawer only once the shift is counted.

![An X report: the shift so far, by order type, payment and cash](images/x-report.jpg)

# Kitchen & floor

The kitchen works from the Kitchen display; waiters work from the Floor. Both only appear at branches that use them (kitchen switch, table service).

## Kitchen display

1. Open **Kitchen**. Pick your station at the top: **All**, **Kitchen** or **Bar**.
2. New tickets arrive in **New** with a chime. Tap **Start** when you begin, **Ready** when done, **Served** when it leaves the pass.
3. A ticket's timer turns amber at 10 minutes and red at 20.

![The kitchen display: New, Preparing and Ready to serve](images/kitchen.jpg)

- A red ticket reading **CANCELLED: don't make, or stop** means the order or item was voided: tap **Got it**.
- The printer icon reprints a ticket.
- A ticket served by mistake can be brought back from **Just served** within 15 minutes.
- **Chime on / Muted** switches the sound.

## Seat a table

1. Open **Floor**. Tables show as **Free**, **Seated**, **Bill** (bill printed) or **Reserved**.
2. Tap a free table, enter the number of guests and tap **Seat N & order**. The Register opens on that table.
3. Tap a busy table to open its order.

![The floor: seated tables with guests, minutes and totals](images/floor.jpg)

**Reserve** holds a free table; **Release** frees it. **Seated on (floor)** lists busy tables, longest first. Moving, joining and merging tables needs the tables right (Waiter and Cashier roles have it).

## Reservations

1. Open **Reservations** and tap **New booking**.
2. Fill **Name**, **Phone**, **Date**, **Time**, **For** (how long), **Guests** and **Tables to hold**, then **Book**.
3. When the guests arrive, tap **Seat** (or **Seat booking** on the Floor, shown in the two hours before).

![A new booking: guests, time and the tables to hold](images/booking.jpg)

![The day's bookings](images/reservations.jpg)

A table cannot be booked twice for overlapping times. Use the row icons for no-show or cancel; **Restore** brings a booking back.

## Order-ready TV

The TV at the counter shows takeaway and delivery numbers under **Preparing** and **Ready to collect**, in English and Arabic, with a chime. Tap the screen once to go full screen and allow sound. Depending on the branch setting, numbers turn ready by themselves (kitchen finishes, or on payment) or when the cashier taps them in the **Tap when ready** strip on the Register. Ready numbers leave by themselves after a few minutes.

## Customer display

On the till's second screen, open **Customer display** from the Register. It shows a welcome screen or pictures between orders, the lines and total during an order, and **Thank you** with the change after payment.

# Manager

Managers run the branch's day, keep the menu and stock right, answer approvals and read the reports. Everything here works on the branch chosen in the header.

## Open and close the business day

1. Open **Day & shifts** and tap **Open the day** (branches on Manual day control; Automatic branches open and close on their schedule).
2. During the day, watch **Shifts today** and approve any shift under **Variances waiting for approval** with a note.
3. At the end, make sure every shift is closed (ONE POS names any still open), then tap **Close the day**. The Z report is kept and the day locks.

Closing the day (by hand or automatically at its closing time) signs everyone out at that branch: each till goes back to the PIN pad, and back-office browsers working in that branch go back to the sign-in page. The next day starts with each cashier typing their own PIN, so no shift is opened under the name of whoever was signed in the night before.

```mermaid
flowchart LR
  O[Open the day] --> SH[Cashiers open<br/>and close shifts]
  SH --> V{Variance over<br/>tolerance?}
  V -- yes --> AP[Approve with a note]
  V -- no --> CL
  AP --> CL[All shifts closed]
  CL --> Z[Close the day:<br/>Z report kept, day locks]
  Z --> SUM[Daily summary and alerts<br/>newspaper icon and email]
```

![Day & shifts: the business day, today's totals and every shift](images/day.jpg)

**Day X report** shows the day so far. **Closed days** lists past days with their **Z report**. **Reopen** works only on the last closed day and needs the reopen right (Head office).

## Approvals

The shield icon in the header shows how many requests are waiting. Open **Approvals**:

- **Till requests** (discount, refund, cash out): **Approve** or **Reject**. You cannot approve your own request, and only within your own limits.
- **Wastage and marketing to approve**, **returns** and **Stock requests to approve**: shown only to that branch's named approver; like the till requests they follow **All my branches** or **This branch** at the top, each with its branch. Tick the lines (or **Select all**), correct quantities if needed, then **Approve and post to FACTS** or **Reject** with a reason. Items waiting 12 hours or more show in red.

![Approvals: stock items and till requests waiting for you](images/approvals.jpg)

## Menu

Items, their codes and their prices come from FACTS. ONE POS decides what each branch sells and adds combos and options.

1. Open **Menu**. The view shows **Sold here**, **New from FACTS**, **No price** or **All items**.
2. To sell an item here, tap **Sell here**; to stop, **Don't sell here**. **Sold out** hides it for today only; **Back on** returns it.
3. **Switch on what sold here** switches on everything the branch sold in FACTS in the last 14 days.
4. **Sync items**, **Sync stock** and **Sync prices** read FACTS now (otherwise items hourly, stock and prices every 5 minutes).

![The Menu: categories, and each item with what it sells for here](images/menu.jpg)

Prices cannot be typed on the Menu for FACTS items: **Price at (branch)** comes from the branch's FACTS price type. To change a price, use **Prices** (below) or change it in FACTS. An item with no FACTS price cannot be sold. **Price history** shows every change.

**Sold as** is the unit an item is sold in at the till. FACTS keeps some items in litres or kilos but sells them by the piece: Sprite is kept in LTR, and one can (PCS) is 0.33 LTR. The list shows the item's units from FACTS with what one of each is, e.g. **PCS – 1 = 0.33 LTR**, and below it what one sale takes off FACTS stock. An item is sold in FACTS' stock unit until you choose another: for Sprite choose **PCS**, so 1 can sold takes 0.33 LTR off stock and the stock shows in cans. An item made from a FACTS BOM stays in the BOM's unit.

![An item: name, Arabic name, price, where it is prepared and its option groups](images/menu-item.jpg)

## Prices

**Prices** sets the selling prices of the items enabled for selling at this branch, at the outlet and on each delivery platform, and posts them in FACTS. The prices are the selling prices with VAT, exactly as the till charges them: 7.00 here is 7.00 on the bill. It needs the **Change selling prices** permission (Roles), which branch managers and head office have.

1. Open **Prices**. Each row is an item: its outlet price, then one price per platform (Talabat, Deliveroo …). An empty cell (—) means no price: the item can't be sold there. A delivery platform's order needs only that platform's price, so a branch that sells only through platforms can leave the outlet price empty. A long list scrolls inside its box, with the column headings and the item name kept in view.
2. Type the new prices. Changed cells are highlighted with the old price underneath. **Missing on a platform** lists the items without a price on some platform.
3. Tap **Post to FACTS…**, add a remark if you like, and **Post to FACTS**. The outlet prices go in as one outlet price import (OSMPI) and the platform prices as one price list (CPL50) per platform, posted straight away as the branch's FACTS user for price posting. The till has the new prices a few seconds later: until then the button shows **Updating the till…**.

**Many prices at once in Excel:** tap **Download template** for an Excel file of the items listed (all, or those of the filter, search or category you chose) with today's prices: a row per item, a column for the outlet and one per platform. Change the prices you want, then tap **Upload Excel** and pick the file. Only prices that differ from today's are taken; an empty cell, a deleted row or a deleted column leaves those prices as they are, so a short file with only a few items works too. Items are found by their code. Before anything changes, a summary shows the changes found, how many prices were the same, and every row or cell left out with the reason (an item not sold here, not a price, an unknown column). **Put on the screen** fills the cells as if typed, and you post them with **Post to FACTS…** as usual. A file made at another branch is refused.

The **History** tab lists the branch's price postings, newest first: when, who, the remark and the FACTS document numbers. Everyone who can open Prices sees them for the branch selected at the top. Tap a posting to see each item's old and new price. If FACTS refuses a document, nothing of it stays in FACTS; the reason shows, and **Post again** sends it once fixed.

## Combos and option groups

Option groups and combos belong to the branch chosen in the header when they are made. Only that branch sees them, sells them and can change them; each branch makes its own, and two branches may use the same name.

1. Under **Option groups**, tap **New group**. Set **Must choose** (Optional or Required) and **At most**, then **Add option** for each choice, linking it to a menu item. Switch on **FACTS** to charge the linked item's FACTS price at this branch.
2. Tap **New combo**, give it a **Name** and **Category**, tap the groups under **Combo choices**, and save.

The **Option groups** tab shows each option with its price at this branch (the linked item's FACTS price, an extra amount, or **Included**) and, for FACTS-priced options, its price on each delivery platform; **No FACTS price** means it can't be chosen here.

A group added to an item from FACTS is asked for only at this branch: other branches sell the same item with their own groups, or none.

A combo is priced by its choices. FACTS receives one line per chosen item, at the price set on the choice. The combo's name is in the bill's narration in FACTS, after the customer's name (for example "Walk-in - Combo: Burger Meal x2").

## BOM (raw materials)

**BOM · raw materials** lists the bills of materials of items made at the branch. They come from FACTS outlet BOMs: to change one, change it in FACTS, then tap **Sync from FACTS**. An item with a BOM sells without stock of its own; its raw materials go to FACTS as a repacking voucher (RPO50).

## Discounts

Open **Discounts**.

- **Promotions** apply by themselves at the till: choose what it **Gives** (% off, AED off each, Fixed price), what it is **On**, the dates, days and times, the **Branches** and the **Orders** it covers.
- **Cashier discounts** are the list cashiers pick from: % or AED, whole bill or one item, and **Who can give it**.

![Discounts: a running promotion](images/discounts.jpg)

An item never gets two discounts: it gets the bigger one.

## Customers

**Customers** lists this branch's customers. **New customer** takes name, phone, email, delivery address and notes (shown at the till, e.g. allergies). With the pre-approve right, set a **Pre-approved discount** (e.g. 100% Owner guest, optionally **Until** a date): it then applies with no approval.

![Customers of this branch, with visits and spend](images/customers.jpg)

## Vouchers & loyalty

Shown only when switched on for the company. **Issue voucher** takes a value, why (Goodwill, Promotion, Sold) and an optional expiry, then prints the code. For a sold voucher, take the money at the till as an order first. **Cancel voucher** stops one. The page shows open vouchers, money still to be spent and points held.

## Stock

Open **Stock**. Its tabs depend on the branch's settings.

```mermaid
flowchart LR
  W[Wastage] --> AP{Branch approver:<br/>Approvals}
  MK[Marketing give-away] --> AP
  RT[Return to the store] --> AP
  DL[Delivery checked in short] --> AP
  RQ[Stock request] --> AP
  AP -- approve --> F[Posted in FACTS<br/>STV50, MCV50 or STR50]
  AP -- reject --> N[Not sent, reason kept]
```

| Tab | What to do | What happens in FACTS |
| --- | --- | --- |
| Wastage | **Find the item**, quantity, reason (Expired, Damaged, Quality, Machine calibration…), **Record**. | After the approver approves: a posted transfer (STV50) to the wastage location. |
| Marketing | **Record a give-away** with a reason (tasting, promotion, influencer, gift). | After approval: a material consumption (MCV50) to the marketing account. |
| Requests | Pick the **Store** and **Needed by**, add items, then **Send for approval** (or **Save draft**). **Print** on a request prints it on the till's receipt printer (or the browser's print): store, needed by, its STR50, each item and a line to sign on receipt. | After approval: a posted stock request (STR50) to the store. |
| Deliveries | Tap **Check in**, enter what was received per line, then **Check in**. | Anything short goes back to where it came from as a return, after approval. |
| Returns | **Return an item**: find it, quantity, reason, **Send for approval**. | After approval: a posted transfer (STV50) back to where its last delivery came from. |

![Stock: record wastage with the item, quantity and reason](images/stock.jpg)

**Find the item** on Wastage and Marketing lists the menu items first, then other FACTS items such as raw materials used in recipes (e.g. a carton of oat drink), marked **FACTS item** with their code and unit. A FACTS item is recorded in its FACTS unit (e.g. 0.5 ltr) and has no value shown, since it has no menu price.

An item made from a BOM (e.g. a cappuccino) is wasted like any other item. On approval, ONE POS checks that the branch has its materials in FACTS, then FACTS first makes it from them (a repacking voucher, RPO50, as for a sale) and then moves it to the wastage location.

**Requests**, **Deliveries** and **Returns** show the latest days: Requests the last 14, Deliveries the last **3 days**, **7 days** or **30 days**, Returns the last 30. To see other days, pick the dates in the date box above the list (only the first: from that day to today). **Clear** in the box goes back to the latest; on Deliveries, picking 3, 7 or 30 days does too. Drafts always show on Requests.

A wastage entry can be taken off the same day by whoever recorded it or by a manager, until it is approved. **Undo check-in** (manager, with a reason) changes only ONE POS, never FACTS.

## Ingredients

For branches using ONE POS recipes: **Receive** deliveries (a new cost per unit becomes the cost), record **Waste**, and **Count** the shelves (the difference is kept). **Food cost** and **Usage** show cost against sales. Recipes are edited from Menu → item → **Recipe**.

## Reports

Open **Reports**, pick **This branch** or **All my branches** and the dates (**Today**, **7 days**, **30 days**, **This month**). Every table sorts, filters and exports to Excel, CSV or PDF. The **Summary** exports on one Excel sheet: its sections one under another, each with its title, headings and bold total.

![Reports: totals, sales by hour and by order type, and the report tabs](images/reports.jpg)

| Tab | Shows |
| --- | --- |
| Items, Categories, Days | What sold, by item, category or day |
| Payment methods, Cashiers | Money taken and refunded |
| Invoices | Every bill with its FACTS status (**Not in FACTS yet** filter) |
| Discounts | Each discount by kind |
| Exceptions | Discounts, voided orders and items, refunds, no-sales, with who did and approved each |
| Returns | Credit notes with their PSR51 number |
| Stock, Stock activity | Stock now; wastage, marketing, requests, deliveries and returns over the days, by item, by category or every line |
| Finance invoices, Summary, Branch comparison, Closed days, Gross profit | Finance users only (FACTS posting right) |

**Closed days**: click a day (or, under **Shifts**, a shift) to see its **Z report**. **Download PDF** saves it as it shows, receipt width, named by branch and day (for example *Z report - MARINA - 09 Dec 2026.pdf*); **Close** goes back to the list.

## Delivery platform report

Shows each platform's orders, sales, refunds, commission and bank fee, and what it owes, for this branch or all the branches you work in. Where payouts are switched on, **Record payout** enters each payment received, and the report shows what each platform still owes.

![The delivery platform report](images/platform-report.jpg)

## Cash to bank

Every cash sale goes to the bank. **Cash to bank** shows, for the branch chosen in the header, what is still owed to the bank: cash sales less cash refunds, less the bank deposits. What isn't deposited carries forward to the next day until it is.

- **Owed to bank now**, and the **oldest cash not deposited** (deposits pay off the oldest cash first).
- **By day**: brought forward, cash sales, cash refunds, deposited and carried forward. An amount owed that isn't a cash sale (e.g. cash held from before ONE POS started) shows under **Added to owed** with its remark.
- **Bank deposits**: each deposit with its bag or slip number, who took it and the drawer it came from.
- **All branches**: what each of your branches owes and since when (administrators see every branch).

The float, cash in and cash out stay in the drawer and don't change what is owed, except a cash in with the reason **Cash to deposit to bank**, which is added to it with its note; a shift's shortage or over stays with the shift. Deposits are recorded on the till (**Cash in / out** → **Bank deposit**).

## Paper sales (outages)

Before an outage, print numbered blank pads (**Print pads**, four per A4). Afterwards, key in each slip under **Enter a paper slip**: slip number, date and time, items, discount and payment, then **Enter slip**. Each becomes a paid order with a tax invoice number; a slip number can be entered only once and nothing goes to the kitchen.

![Paper sales: enter a slip, or print blank pads](images/paper.jpg)

## Tables & floors

In **Tables & floors**, add floors and **Round**, **Square** or **Long** tables, drag them into place and set their seats. A table with an open order cannot be removed.

![Tables & floors: the floor plan designer](images/tables.jpg)

# Admin

Administrators set up companies, branches, people and the link to FACTS. Most settings are switches per branch, off until you need them.

## Set up a new branch: checklist

1. **Companies & branches** → **Add branch**: name, address, phone, Arabic name and address.
2. Set **Table service** or **Quick service**, the **Kitchen** switch, and **Day open and close** (Manual, Automatic or Cashier-run) with the usual float and the accepted variance.
3. FACTS companies: fill **FACTS stock location** (location code, wastage location, item types, price type, platform prices from) and the approvers for wastage, marketing and stock requests.
4. **Users**: give staff this branch under **Branches** and a **Till PIN**.
5. **Devices** on each till PC: install the Device Service, choose the receipt printer, **Test print**.
6. On each till, user menu → **Use this device as a till for (branch)**.
7. **Menu** → **Switch on what sold here**, and check **No price** is empty.
8. **FACTS posting** → **Branches**: set the **Posts from** date (the day the old POS stops posting there).

## Companies & branches

Company settings (administrators): name, legal names in English and Arabic, TRN, currency, VAT rate, whether menu prices include VAT, the ERP (**Standalone**, **AWS One** or **FACTS**), and the **Gift vouchers** and **Loyalty points** switches. **Request stores** lists the FACTS stores branches may request stock from.

**Invoice and credit note numbers** (in the company's settings): by default each branch numbers its own bills (INV-EBL-01-000001) and credit notes (CN-EBL-01-000001). Switch on **One series for all branches** for invoices, credit notes or both, enter the date and time it starts **From**, an optional **Prefix** and the **Starting number**, and **Save**. Without a prefix the numbers are plain (200000, 200001 …); with one they are the prefix and 6 digits (prefix CN, start 1: CN000001, CN000002 …; prefix CN-: CN-000001). The screen shows the first number before you save. From that moment every branch takes the next number from the one series, the same number on the bill and in FACTS; bills before it keep their numbers. The starting number must be above every number with that prefix already used in ONE POS and in FACTS (for example the old outlet POS's bills); saving checks this. Once the first number is given, the prefix and starting number can't change. Switched off, each branch goes back to its own numbers; switched on again, the series continues where it stopped.

![Companies & branches](images/companies.jpg)

Key branch settings:

| Setting | Choices |
| --- | --- |
| Receipts | English and Arabic, or English only |
| Receipt after payment | On: the receipt prints by itself when a bill is paid. Off: it prints only when someone taps **Print** on the bill (advance receipts of future orders still print), and **Receipt & display** shows only the customer display pictures |
| Order types and payments | **Takeaway** and **Delivery** on or off (**Dine-in** comes with table service), and for each order type the payment types the till offers: **Cash**, **Card**, **Other**, **Account**, **Platform** (a delivery platform's order of that type). An order type that's on needs at least one. Voucher and Points follow the company's settings. An order type can be switched off only when it has no open orders. |
| When stock runs short | Allow (sell anyway), Warn, Block |
| Order-ready screen | Off, Automatic, Cashier taps ready |
| Table service | Guests asked when seating, service charge on dine-in (%) |
| Kitchen | Off for a café or counter: no Send, no tickets, no kitchen display |
| Day open and close | Manual, Automatic (opens at, closes at, delays for waiting customers), Cashier-run; orders still open at day close |
| Returns | On or off; **Returns accepted for (days)**, 0 = the same day |
| Future orders | On or off: the **Future orders** page. It can be switched off only when no future order is waiting. |
| Discount approval email | Where approval codes are emailed |
| Wastage approval, Marketing, Stock requests | Approver, email and FACTS username (FACTS companies) |
| Price posting | The FACTS user prices from the **Prices** page are posted as; it must be allowed to post OSMPI and CPL50 in FACTS (FACTS companies) |

![A branch's settings](images/branch-settings.jpg)

![The Future orders switch in a branch's settings](images/future-switch.jpg)

Table service cannot be switched off while dine-in orders are open.

## FACTS connection

On a FACTS company card, open **FACTS connection**, paste the **Connection string**, tap **Test**, then **Save**. Use a read-only login: ONE POS warns if it can write. The saved string is encrypted and never shown again; **Replace with a new connection string** or **Remove** it later.

## Users

1. **Users** → **New user**: name and **Username** (cannot change later).
2. Pick the **Role** and the **Branches** they work at.
3. **Set PIN** for till staff (4–6 digits, unique in the company; easy PINs such as 1111 or 1234 are refused). Give a **Back-office password** only to back-office users.
4. Optionally override the role's limits under **Limits for this user**.
5. Pick their **FACTS salesman**: tap **Choose**, search by name or code, tap the salesman. Everything they do that goes to FACTS (bills, returns, wastage, give-aways, stock requests and returns, advances, deposits, prices) goes with that salesman; without one, the salesman stays empty. It belongs to the person, so it is the same in every company; **Clear** takes it off.

![Users: each person's role, branches and how they sign in](images/users.jpg)

![A user: role, branches, till PIN and limits](images/user-dialog.jpg)

To take back-office access away from someone who should only use the till, open them and tap **Remove password** next to the password, then **Save**: they then sign in only at the till, with their PIN. The password is the person's own, so it goes in every company they belong to. You can't remove your own password. **Remove PIN** works the same way for the till.

Switch **Active** off to stop someone signing in anywhere; **Remove from company** keeps their history. Only an administrator can make someone an **Administrator** (every right, every company, no limits).

## Roles

**Roles** → **New role**, then tap the rights to give or take and set the three limits: largest discount (%), refund and cash-out without approval. Changes apply at each user's next action. The starting roles are Cashier, Waiter, Kitchen, Supervisor, Branch manager, Head office and Finance.

![Roles: the rights and limits of each role](images/roles.jpg)

## FACTS posting

| Part | What it does |
| --- | --- |
| Post to FACTS | The master switch (off by default). Off: bills wait in the queue. |
| Company options | Batches (finance or FIFO with each bill), wastage, BOM items (repacking), refunds (not posted, PSR51 or SR50), future orders' advances (not posted, or QRV51 to advances), bank deposits (not sent, or QRV50 not posted) |
| Future orders' advances | **Not posted**: the bill on collection carries every payment, advances included. **QRV51 to advances**: each advance is posted when taken; the bill waits until its advances are posted. A cancelled order's advances go back as one posted PV51. The log lists them as **Advance ADV-…** and **Advance return ADV-…**. Needs ONE POS' advance procedures (usp_ONEPOS_PostAdvance, usp_ONEPOS_PostAdvanceReturn) created in FACTS first. |
| Bank deposits | **Not sent**: accounts enter deposits in FACTS. **QRV50, not posted**: each bank deposit recorded on a till goes to FACTS at once as a QRV50, saved but not posted: the bank (2322) in, the branch's cash account out, the bag or slip number as its reference. Accounts check it against the bank and post it in FACTS. The log lists them as **Bank deposit &lt;slip&gt;**, and **Cash to bank** shows each deposit's QRV50 number. Accounts don't make an RV50 for these deposits. |
| Branches | Queue counts per branch and the **Posts from** date. The old POS and ONE POS must never post the same day for a branch. |
| Dry run | A day's bills as they would go, with any problems; nothing is sent. |
| Posting log | **All / Failed / Waiting / Posted**; **Push now**, **Re-push failed**, per row **Re-push** or **Leave out** (finance then enters it by hand). |

![FACTS posting: future orders' advances as QRV51](images/tech-facts-advances.jpg)

![The posting log: the advances, then the bill (POS51) that waits for them](images/tech-facts-advances-log.jpg)

## Payments

**Administration → Payments** lists every FACTS payment method of every branch, as read from FACTS: the branch code and the full FACTS name (ERBQS VISA CARD, ERBJM Talabat…). Filter by branch or type, or search.

| Column | What it does |
| --- | --- |
| Type (all branches) | **Cash** (the branch's cash bills post with it), **Card type** (the cashier picks it when paying by card) or **Platform** (chosen for a platform on Delivery platforms). It is set by the name without the location code, so Visa Card is the same at every branch; under it, **Set** or **From its name** and how many other branches have the same method. |
| On at this branch | Off: not offered at that branch's till (a card type it doesn't take) nor for its platforms. Bills already paid with it still post with it. Each branch keeps one cash method on. |

FACTS has no type for its payment methods, so until one is set ONE POS takes it from the name: Cash; names with a card word (Card, Visa, Master, Maestro, Diners, JCB, Union Pay…) are card types; every other name is a platform's. A method read in the last 7 days whose type nobody set is marked **NEW**. **Read FACTS payment methods** reads them at once; otherwise they are read every hour. Every change is in the audit log. Who can: administrators and roles with branch management.

The till's payment buttons per order type (cash, card, platform, account, other) stay in Companies & branches → Order types and payments.

## Delivery platforms

**Add platform** (or **Add quickly:** Talabat, Deliveroo, Careem, Noon Food, Keeta, Smiles) with its **Commission (%)** and **Bank fee (%)**, and link it to its FACTS customer for platform prices. **Its orders are** says what its orders are: **Delivery** (the usual), **Dine-in** (e.g. Talabat Kitchen Dine In, eaten in at a table, at its own commission) or **Takeaway**. Its orders are taken as that order type, where the branch ticks **Platform** for it (Companies & branches → Order types and payments). A platform with different commissions for dine-in and delivery is added twice, e.g. Talabat Kitchen Dine In and Talabat Kitchen Delivery. **On at these branches** picks the branches that take its orders: only they see it at the register and on Prices. A new platform starts on at the branch in the header; tap a branch to switch it on or off. Each platform shows the branches it is on at, and is greyed out where it is off at the header branch. A new branch has no platforms until they are switched on for it. **FACTS payment method** picks, for each of those branches, what its bills are paid by in FACTS (e.g. ERBQS TALABAT). It starts on the method whose name matches the platform; **Not chosen: its bills can't post** means none was found, so choose one. A platform missing one at a branch shows **FACTS payment method not chosen** in red. FACTS payment methods are read by themselves every hour; a new one made in FACTS (e.g. ERBALB PEEKABOX) is read at once with **Read FACTS payment methods** at the top of the page. ONE POS tells them apart by name: **Cash**; card types, the ones with a card word (Card, Visa, Master, Maestro, Diners, JCB, Union Pay…), which the cashier picks when paying by card; every other one counts as a platform's and is offered here. To set a type, or switch a method off at a branch, use **Administration → Payments**. A branch sells on platforms at the FACTS price lists of the location in its **Platform prices from** (Companies & branches → branch, next to Price type), e.g. ERBQS. If it is empty, the branch has no platform prices. **Track platform payouts in ONE POS** adds payouts to the platform report.

![Delivery platforms: each one with its commission and the branches it is on at](images/platforms.jpg)

![A platform: its branches and the FACTS payment method at each](images/platform-dialog.jpg)

## Devices

Settings on **Devices** belong to the PC you are on.

1. If it says **The Device Service isn't running on this PC**, tap **Download the installer**, run it, then **Check again**.
2. Choose the **Receipt printer**, the **Paper width** (80 or 58 mm), **Print using** and whether the drawer opens with cash. **Save**, then **Test print** and **Open drawer**.

   **Print using**: **Printer language (ESC/POS)** suits most thermal printers and is fastest. If the printer prints letters and symbols instead of the receipt, choose **Windows driver**, **Save** and **Test print**: the receipt then goes through the printer's own Windows driver, like any program.
3. Under **Kitchen & bar**, give each station a ticket printer or **No printer (display only)**.

![Devices on a PC without the Device Service](images/devices.jpg)

**This branch's PCs** shows every PC: online or last seen, printer state (Ready, Paper out, Offline) and the last error. The service updates itself; **Update now** forces it.

## Receipt & display

The **Receipt** tab sets the language, the name printed, which header lines show (logo, Arabic names, address, phone, TRN…), table, customer, till and cashier, the QR code to the digital receipt, extra header lines and footer, with a live preview. The **Customer display** tab holds the pictures shown between orders, for every branch or one.

![Receipt & display, with the live receipt preview](images/branding.jpg)

## TV screens

TV screens show menus, offers and pictures with animations on the branch's smart TVs. Each TV shows them in its own web browser, on any Wi-Fi with internet; no cable to a till and no extra box are needed. Prices, photos, sold-out items and today's counts come from the menu, so the TVs keep up by themselves. Designs offer only the categories and items the branch in the header sells, the same as its till.

**Switch it on**

1. Open **TV screens** and switch **On at this branch**.

**Add a TV (once per TV)**

1. On the TV, open its web browser (on many TVs: **Home** → **Apps** → **Browser**) and type the address shown under **TVs** on the TV screens page (it ends in `/tv`).
2. The TV shows **Link this TV** and a 6-digit code.
3. On **TV screens**, type the code under **TVs**, give the TV a name if you like (for example "Counter TV") and tap **Add TV**. A few seconds later the TV shows the menu.
4. On the TV, add the page to its home screen with the browser's own option (for example **Add to launcher** on Hisense, **Add to Home** on Samsung). From then on staff turn the TV on and press that icon.

The TV goes full screen by itself where it allows it; otherwise press **OK** on the remote once. A code is good for 30 minutes; after that the TV shows a new one by itself.

**Choose what each TV plays**

- Type a name for the TV (for example "Counter left").
- **Plays**: the design it shows; **Nothing (black)** leaves it dark.
- **On**: switch a TV off and it goes black within a few seconds; switch it on and it plays again.
- **Status** says **Showing**, **Black** or **Not showing** (the TV is off, or its page is closed).
- The bin removes a TV: it shows a new code, and can be added again with that code.

**Make a design**

1. Under **Designs**, tap **New design**. It starts with five slides made from your menu.
2. On the left are the slides in the order they play. Tap one to change it; use the arrows to move it, the eye to switch it off, and copy or delete it. **Add slide** adds another.
3. The middle shows exactly what the TV will show. **Replay animation** plays the slide again; **Play the loop** plays them all in turn.
4. On the right, set the slide:
   - **Bestseller**: one item, big, with its photo and price, words under the title, a spinning badge and, if you like, how many sold today.
   - **Offer**: an item or picture, the offer price and the price before (shown crossed out with "Save"), and **Ends at**: a countdown runs, and after that time the slide stops playing.
   - **Menu grid**: a category or items you pick, 2 to 4 cards per row, photos, a spotlight that moves from item to item, and tags such as Bestseller or New.
   - **Menu list**: a category or items in two columns with prices, in English and Arabic.
   - **Fresh now**: freshly made items with rolling words, the next batch time and an add-on line (for example "Add one to any coffee +6 AED").
   - **Picture or video**: the whole picture or video, nothing cut off, with a caption if you want one. On these slides the bottom bar is slimmer and sits below the video, not on top of it; where the video's shape differs from the screen, the sides are filled in the bar's colour. A video made at 1920 × 1020 fills the space exactly.
   - **Hero zoom**: one item's photo slowly zooming, a big two-colour title and a price sticker that slams in.
   - **Kinetic words**: up to 4 big words slam in one by one on colour flashes, then the item with its price.
   - **Flash sale**: moving warning stripes, a shaking title, the old price struck through, the new price and a countdown.
   - **Top 5 today**: today's best sellers as growing bars with live counts (or 5 items you pick).
   - **Combo builder**: up to 3 items drop in with + signs, then the combo price (empty: the items added up).
   - **Neon menu**: a category or picked items in glowing neon, with an optional neon sign such as OPEN TILL 1 AM.
   - **Polaroid wall**: up to 4 items as pinned photos with price tags.
   - **This or that**: two items side by side with a pulsing VS and a question at the top.
   - **Story cards**: up to 3 items, one after another, with progress bars like social media stories.
   - **Menu board**: a printed-menu look in three columns. Set the board's **Light** and **Dark** colours, then for each column: **Colour** (light or dark), **Picture** (top, bottom or none, with a torn-paper edge; upload a wide product photo or a video) and one or two **Headings**, each with a category or picked items shown as a **Price list** (up to 14) or **Item photos** (up to 6, with names and prices under them). Prices come from the menu, so the board is always up to date. The picture takes the space the items leave; text that doesn't fit is made a little smaller.
   - For every slide: **Animation** (Rise, Fade, Zoom, Slide in, Pop, Focus or None; the newer layouts have their own), **Speed**, how many seconds it stays on screen, **Background** (theme, a colour, or a picture darkened for readable text) and **When it plays** (all day, or set days and times).
   - **Pictures on this slide**: **Add a picture** (upload, or choose one already added) puts a logo, sticker or photo on top of the slide. Drag it into place on the preview; set its **Size**, **Turn** and **Motion** (Still, Float, Spin, Pulse or Swing). Up to 12 per slide; PNG pictures with a clear background work best.
5. **Theme, ticker and clock** sets the colours (ready-made or your own), the lettering, Arabic names, the move between slides, the background movement, and the bottom strip: logo and branch name, scrolling messages and the clock.
6. Tap **Save**. TVs playing the design change within a few seconds. **All branches** makes the design available at every branch.

To play just a video on a TV, make a design with one **Picture or video** slide. The video then loops without stopping. Turn off the clock, logo and ticker to give it the whole screen.

When ONE POS itself is updated, the TVs load the new version by themselves within about a minute: between two slides, or when a video reaches its end. Nobody needs to touch the TV.

Pictures and videos for designs go under **Pictures and videos** (pictures up to 5 MB, MP4 or WebM videos up to 25 MB), or straight from a slide with **Upload**. They belong to the branch chosen at the top: each branch sees, uses and removes only its own.

## Daily summary & alerts

When a branch closes its day, a summary goes to the newspaper icon (and by email once an email server is set). Set the alert limits (voids, refunds, no-sales, discount %, cash variance, shifts closed without a count), the email list, approval reminders and the **Email server (SMTP)**.

![Daily summary & alerts](images/alerts.jpg)

## Audit log and problem reports

**Audit log** lists every sign-in and change, newest first, with who did it, when, at which branch, and the values before and after; tap a row for details. Entries can't be changed or deleted from ONE POS. **Problem reports** is the inbox for **Report a problem**: set the **Status**, **Priority**, **Assigned to** and a **Resolution** the reporter sees.

![The audit log](images/audit.jpg)

# Troubleshooting

Most messages say what to do. The ones staff ask about most:

| Message | What to do |
| --- | --- |
| Reconnecting to ONE POS… | Wait before taking payments; nothing sent is lost or doubled. If it stays, check the network. |
| Open your shift first: count the float in the drawer | Open your shift on the Dashboard. |
| Pick the register you're at first | Choose the register on the Dashboard, then open your shift. |
| The business day isn't open yet | A manager opens it under Day & shifts. |
| Today's business day was already closed | A manager with the reopen right reopens it under Day & shifts. |
| Close the open shift(s) first: (name) on (till) | Close those shifts before closing the day. |
| You already have a shift open on another register | Close that shift first. |
| (Item) has no price yet / has no price in FACTS for this outlet yet | The price must be set in FACTS (the branch's price type). Sell something else meanwhile. On a delivery platform's order only the platform's price is needed. |
| (Item) is sold out today / Not enough stock in FACTS / Not enough (ingredient) | The branch blocks selling beyond stock. Receive or check the stock, or sell something else. |
| Order #N is open on (till) | Tap **Take over** to work on it here. |
| This went to the kitchen. Ask a supervisor to void it. | A supervisor voids sent items. |
| Your role allows discounts up to X % | Use **Manager approval**: PIN, request or emailed code. |
| That code doesn't work | The code is wrong, used, for another order or a smaller discount, or older than 24 hours. Ask for a new one. |
| Choose the card type. | Pick VISA, MASTER etc. before paying by card. |
| Returns are switched off for this branch | An administrator switches Returns on under Companies & branches. |
| Future orders are switched off for this branch | An administrator switches Future orders on under Companies & branches. |
| Only a manager returns a bill from an earlier day | Ask a manager, or use Manager approval. |
| No receipt printer chosen on this till | Choose one under Devices → Receipt printer. |
| The ONE POS Device Service isn't running on this till | Restart the PC or install it from Devices. Receipts meanwhile open in the browser's print window. |
| Too many wrong PINs. The PIN pad is locked for a few minutes. | Wait a few minutes, or ask a manager to reset the PIN. |
| Wrong PIN, or this user doesn't work at this branch | Check the PIN and the user's branches under Users. |
| This user is switched off | Ask an administrator. |
| This till's register was removed or switched off | A manager sets the till up again (user menu). |
| (Item) isn't a FACTS item (no item code) (posting log) | Fix the item in FACTS, then **Re-push**, or **Leave out** for finance. |
| Some of these were decided meanwhile | Someone else answered first: refresh. |

Still stuck? Use **Report a problem** in the header: describe what happened and keep the screenshot ticked.

# Glossary

| Term | Meaning |
| --- | --- |
| Branch | One outlet. Everything you see follows the branch in the header. |
| Register / till | A cash point of a branch; a till is the PC set up as that register. |
| Shift | One cashier's time on a register, from float count to closing count. |
| Business day | The trading day of a branch, opened and closed once; it may run past midnight. |
| Float | The cash in the drawer when a shift opens. |
| Blind count | Counting the drawer at close without seeing the expected amount. |
| Variance | Counted cash minus expected cash. |
| X report / Z report | A report so far (X) or the final report when a shift or day closes (Z). |
| Safe drop | Cash taken from the drawer to the safe during a shift. |
| No sale | Opening the drawer without a sale. |
| Void | Cancelling an order or item before payment. |
| Return / credit note | Taking back a paid bill; the credit note is the tax document for it. |
| Park | Leaving an order open to start another. |
| Combo | A set menu built from menu items. |
| BOM | Bill of materials: the raw materials one item is made from. |
| Approver | The person named per branch to approve wastage, marketing, returns or stock requests. |
| FACTS | The company's ERP; ONE POS takes items, prices and stock from it and posts sales back. |
| POS51 | FACTS point-of-sale invoice: every paid bill. |
| PSR51 | FACTS point-of-sale return: every returned bill. |
| STV50 | FACTS stock transfer: deliveries in, wastage out, returns to the store. |
| STR50 | FACTS stock transfer request: a branch's request to a store. |
| RPO50 | FACTS repacking voucher: raw materials into made items (BOM). |
| MCV50 | FACTS material consumption: marketing give-aways. |
| Price type (PTM) | The FACTS price list a branch sells at. |
| Platform prices from | The FACTS location whose delivery platform price lists a branch sells at. |
