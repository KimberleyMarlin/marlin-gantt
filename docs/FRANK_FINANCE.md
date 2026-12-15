# Frank Finance

Shared company credit card log for Marlin Hospitality. Page: `frank.html` (separate from Marlin OS, same Microsoft 365 sign-in).

## Where things are stored

| What | Where |
| --- | --- |
| The log (one row per purchase) | SharePoint list **Frank Finance Log** on the Marlin site. Found by name; created from the page on first use. |
| Card list (who holds each card) | SharePoint list **Frank Cards**: Card (Title, e.g. "Amex ending 1005"), Last 4 digits, Cardholder, Cardholder email, Position. Created when the first card is saved; managed on Frank's For accounts tab. A card used for the first time is added automatically (with the email only when people log their own card). |
| Receipts and invoices | **Marketing Documents** library, folder `00. Marketing OS Files/Finance/<month folder>`. Frank looks up the real folder names (any spelling or capitals) and uses an existing month folder when its name fits (`2026-12`, `December 2026`, `Dec 2026`, `12. December`, or a month inside a `2026` folder); otherwise it creates one in the same style. Folder month is the purchase's Month (changing it in Edit moves the file). File name: `<date> <venue> <supplier> <amount>`. Receipts saved earlier in `00. OS/Finance/Receipts` can be moved from the Shared log. |

Columns: Supplier (Title), Card used (e.g. "Amex ending 1006", last 4 digits only), Cardholder position, Invoice number, Cardholder, Logged by, Venue, Purchase date, Total paid, GST, Category, Purpose, Receipt (link), Receipt file ID, Receipt file name, Status, Statement period, OS activity ID, OS activity, Month (yyyy-mm: the month the purchase counts in; blank means the purchase date's month). Venue and Category are plain text so the choices can change in `frank.html` without changing SharePoint.

## One-time setup

1. **Redirect address.** Azure portal → App registrations → the Marlin OS app (client ID `b7e650cb-…`) → Authentication → under *Single-page application*, Add URI → the live address of `frank.html` → Save.
2. **Access.** Every cardholder needs edit access to the Marlin SharePoint site.
3. Open `frank.html`, sign in, and press **Create the shared log** once.

`frank.html?demo=1` shows the page without signing in and saves nothing.

## Build steps

1. Log a purchase from phone or computer, receipt upload — **done**
2. Shared log view with totals by venue and category — **done** (Shared log tab, `frank.html#log`)
3. Auto-read receipts — **built, switched off until set up**: `read-receipt` in `azure/photo-tagger`; set `RECEIPT_READER_URL` in `frank.html` (see that folder's README)
4. Statement upload and reconciliation — **done** (For accounts tab): drop the statement CSV (works now) or PDF (once the reader is set up). Charges are matched to the log on amount, within 5 days of the logged date; each line shows Matched, Matched but receipt missing, Not logged (with a Log it button that fills the form), or Not on statement. The statement total fills Total Amex Statement Amount
5. Export for Sarah — **done** (For accounts tab, `frank.html#accounts`): fills in accounts' Amex reconciliation form for a card and statement period. Copy rows for Excel, Download CSV, Download Excel form (same layout and cells as the form), Mark as sent to accounts
6. Marketing categories to the marketing hub SharePoint List
7. Reminders

## Still to confirm

category list · Sarah's export columns · statement frequency, bank, number of cards · who can edit after submitting · whether finance data should sit on the Marlin marketing site or a separate finance site.

Venues: The Left Bank, Whitfords Brewing Co, The Ravenswood, Hotel Darwin, Hospitality Management Enterprises (HME), Mustang Bar.

Business names follow the Business list on accounts' reconciliation form (Marlin Group, Hospitality Mgt, NBC, WBC, Beerland Brewing, Beerland Venues, Leftbank Bar and Cafe, Ravenswood Hotel, Mustang Bar, Universal Bar, Hotel Darwin, Gunapin Ridge, Bombax, Other). Entries saved under the earlier names are read as these names (`VENUE_ALIASES` in `frank.html`).

## Outstanding

The Shared log tab lists purchases saved with "I'll add the receipt later" (each with an Add receipt button) and, per card and month, purchases not yet marked as sent to accounts.

Columns added after the list was first created are added automatically the next time someone with permission to change the list opens Frank.

## Linking spend to Marlin OS activities

Each purchase can be linked to an activity in the OS (the campaigns list, `LIST_IDS.campaigns`), when it is logged or later from the Shared log ("Link to an activity"). Frank stores the activity's SharePoint item id (`ActivityId`) and its title (`Activity`). The activity list is narrowed to the purchase's business (`BUSINESS_VENUE_KEYS` in `frank.html`) and sorted by closeness to the purchase date.

- Frank's Shared log shows "By OS activity": marketing spend per activity against its budget, plus marketing spend not linked.
- The OS Finance page shows "Card spend by activity": budget, card spend and what is left for each activity, read from the Frank Finance Log.

## Several receipts at once

"Upload them all at once" on the Log a purchase tab takes up to 30 photos or PDFs. Each is read (two at a time) and listed for checking. Each receipt can be saved as a new purchase, attached to a purchase already in the log that has no receipt (same amount within 5 days, offered first), or skipped (offered first when the same supplier and amount already has a receipt). One card and an optional business apply to all of them.

Ticking "Email accounts when they're saved" sends one email (Microsoft Graph `me/sendMail`, from the person's own mailbox, so it is in their Sent Items) listing the receipts saved, the total and GST, with links to each receipt, the month folders and Frank's For accounts tab. The address is remembered on the device. The first time, Microsoft asks the person to allow Frank to send email (`Mail.Send`); if the tenant needs an administrator to approve that, Frank offers the same email in the person's email app instead.

## Notifying accounts

When a statement is finalised (the balance is $0.00), enter the accounts email address once (Frank remembers it) and click **Notify accounts**. Frank emails them from your own Outlook with:

- the card, statement date, total and whether it balances;
- a **View statement** button. It opens Frank on that card and statement after they sign in with their Marlin Microsoft account.

The email also has an **Open in SharePoint** button for the statement month's receipts folder (the same button is on the Accounts form). It then marks those purchases as sent to accounts. On the form, **Download PDF** and **Download Excel form** save a copy. The first time, Microsoft asks you to allow Frank to send email.

The person receiving it needs access to the Marketing SharePoint site to see the form and receipts.

## Logging every missing charge at once

After reading a statement, the statement check shows **Log all N missing charges** when more than one charge isn't logged. It opens the bulk panel with one row per charge (date, supplier, amount and GST filled in, no receipt). Add the business, category, purpose and, if you like, the Marlin OS activity (with a search box), then **Save all**. When the receipts arrive, bulk-upload them: each one attaches to its charge by amount and date.

## Splitting a purchase

**Split** (on the Shared log, or **Split across businesses or activities** in Edit) divides one charge into parts, each with its own business, amount, OS activity and purpose. The GST is shared in proportion and every part keeps the same receipt. Each part is its own row in the log (`SplitGroup` = the first part's ID, `SplitTotal` = the whole charge), so it shows on its own line on the accounts form under its business. Statement matching, receipt matching and receipts to add treat the parts as one charge. **Change the split** edits the parts; removing all but one undoes it. Deleting one part keeps the receipt for the others.

A full handoff (setup, storage, Azure, open items) is in `docs/FRANK_HANDOFF.md`.

## Statement month

Statements close on the 29th (`STATEMENT_DAY` in `frank.html`; the 28th in a short February). The For accounts tab opens on the latest statement that has closed, from the previous 29th to the 29th (for example 29 Oct to 29 Nov). Purchases on this card dated in that period but filed under another month are listed above the form, with a button to file them all under the statement month (their receipts move too). **Statement month** picks any of the last 12 statements and lists the purchases filed under that month (each purchase's Month, changed in Edit), whatever their exact date. Changing the dates by hand shows "Other dates" and lists the purchases dated between them. Reading a statement sets its own dates.

## Statement total check

When a statement PDF is read, Frank adds up the charges it read and compares them with the statement's own total new charges. If they differ, a warning above the statement check says by how much: charges not read (look for another card member's section, a fee, an overseas purchase, or the last page), or more read than the total (a charge read twice, or a refund read as a charge). A CSV has no total, so it isn't checked.
