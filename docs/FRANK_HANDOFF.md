# Frank Finance: handoff

Everything needed to pick up Frank Finance and the Azure helper behind it: what it does, where each piece lives, how to set it up again, how to change it, and what is still open. It is written so it can be read on its own, by a person or by another AI session.

Last updated: 15 December 2026.

---

## 1. What Frank is

Frank Finance is the shared log for Marlin Hospitality's company credit cards (mainly American Express). Cardholders log each purchase and its receipt from a phone or computer. The marketing manager reconciles each card statement against the log, and accounts (Sarah) receive a filled-in reconciliation form.

| | |
| --- | --- |
| Live page | https://kimberleymarlin.github.io/marlin-gantt/frank.html |
| Preview (no sign-in, saves nothing) | https://kimberleymarlin.github.io/marlin-gantt/frank.html?demo=1 |
| Code | GitHub repository `KimberleyMarlin/marlin-gantt` (public). Frank is the single file `frank.html` |
| AI helper | Azure Function App `marlin-os-photos`, code in `azure/photo-tagger/` |
| Sister app | Marlin OS (`index.html`, same repository and sign-in). Frank links spend to OS activities and the OS shows card spend by activity |
| Other docs | `docs/FRANK_FINANCE.md` (feature notes), `azure/photo-tagger/README.md` (Azure helper) |

The repository is public: no passwords, keys or secrets may ever be put in it. The only secret (the Anthropic API key) lives in the Azure Function App's settings.

---

## 2. Who uses it and how

| Person | What they do |
| --- | --- |
| Cardholders | Log a purchase with a photo or PDF of the receipt; Frank reads the receipt and fills in the details |
| Marketing manager (Kimberley) | Uploads receipts in bulk, reads the card statement, logs missing charges, links spend to OS activities, splits shared charges, then notifies accounts |
| Accounts (Sarah) | Gets an email with **View statement** (opens the form in Frank) and **Open in SharePoint**; downloads the PDF or Excel form; enters it into MYOB AccountRight |

Everyone signs in with their Marlin Microsoft 365 account and needs edit access to the Marketing SharePoint site.

---

## 3. The monthly routine

1. **During the month:** cardholders log purchases (tab **Log a purchase**), or upload many receipts at once (**Upload them all at once**, up to 30). Frank reads the date, supplier, total, GST, invoice number, business and category from each receipt.
2. **Statement arrives:** tab **For accounts** → choose the card → drop the statement PDF (or the CSV from the Amex website). Frank reads every charge and matches it to the log by amount, within 5 days of the date.
3. **Fix the gaps:**
   - **Log all N missing charges** creates a row for each charge not yet logged (no receipt needed yet). Receipts uploaded later attach to them automatically.
   - **Split** a charge that covers several businesses or activities (for example one Meta invoice for three venues).
   - **Move them to the purchase month** (Shared log) fixes purchases filed under the wrong month.
4. **Check:** Balance shows $0.00 when the log matches the statement.
5. **Send:** type the accounts email once and click **Notify accounts**. Sarah gets the email; the purchases are marked as sent.

---

## 4. Features (all live)

| Area | What it does |
| --- | --- |
| Log a purchase | Receipt photo or PDF; auto-read; business, category, purpose, card, month and OS activity; "I'll add the receipt later" |
| Bulk upload | Up to 30 receipts, read two at a time; each can be saved as new, attached to a logged purchase that has no receipt (same amount within 5 days), or skipped as a duplicate; optional email to accounts afterwards |
| Shared log | Every purchase with filters (month, business, category, cardholder, search), totals by business, category and OS activity; Edit, Split, Delete; receipts to add; purchases not yet sent, per card and month |
| Edit | Change any detail, rename the receipt file, change the month (moves the file), replace the receipt |
| Split | One charge into parts, each with its own business, amount, activity and purpose; GST shared in proportion; same receipt on every part; each part is its own line for accounts; still matched to the statement as one charge |
| Cards | List of cards with holder, email and position (SharePoint list **Frank Cards**); Frank picks the signed-in person's card |
| OS activities | Every activity from the Marlin OS, with a search box, grouped: around the purchase date, earlier and later for the business, other businesses |
| Statement check | PDF or CSV; matched / receipt missing / not logged / not on statement |
| Accounts form | Laid out like accounts' Amex reconciliation form: Copy rows, Download CSV, Download Excel form, Download PDF, Open in SharePoint, Mark as sent, Notify accounts |
| Notify accounts | Email from the sender's own Outlook with totals, balance, **View statement** (link opens Frank on that card and statement after sign-in) and **Open in SharePoint** (the month's receipts folder) |
| Receipts on screen | Images and PDFs shown in the page (PDFs as an image), not downloaded |

---

## 5. Where everything is stored

### SharePoint (Marlin site `MarlinHospitalityMarketing`)

Site ID used in code: `marlingroupaus.sharepoint.com,9932d19c-c701-44f9-9aa6-f6e64e2be3e8`.

**List "Frank Finance Log"** (one row per purchase, or per part of a split). Found by name; created from Frank on first use. Missing columns are added automatically when someone allowed to change the list opens Frank.

| Column (internal name) | Meaning |
| --- | --- |
| Title | Supplier |
| PurchaseDate | Date on the receipt |
| Amount | Total paid, including GST |
| GST | GST |
| Venue | Business (names follow accounts' form; old names are mapped by `VENUE_ALIASES`) |
| Category, Purpose, InvoiceNumber | As named |
| Card | e.g. "Amex ending 1006" (last 4 digits only) |
| Cardholder, CardholderPosition, LoggedBy | People |
| Month | yyyy-mm the purchase counts in; blank = purchase date's month; decides the receipt folder |
| ReceiptLink, ReceiptFileId, ReceiptName | The receipt file |
| Status, StatementPeriod | "Logged" or "Sent to accounts", and which statement |
| ActivityId, Activity | Linked Marlin OS activity (ID and title) |
| SplitGroup, SplitTotal | Parts of a split share SplitGroup (the first part's ID); SplitTotal is the whole charge |

**List "Frank Cards"**: Title (card, e.g. "Amex ending 1006"), Last4, Holder, HolderEmail, Position.

**OS activities list** (read only from Frank): ID `269191b2-47c7-4c0c-94bb-52c25ecb467f`, fields Title, Start, End, Venue, BudgetAllocated, Status.

**Receipts:** library **Marketing Documents**, folder `00. Marketing OS Files/Finance/<month folder>`. Frank uses an existing month folder whose name fits (`2026-12`, `December 2026`, `Dec 2026`, `12. December`, or a month inside a `2026` folder) and otherwise creates one in the same style. File name: `<date> <business> <supplier> <amount>`. Receipts from early versions sat in `00. OS/Finance/Receipts`; a button on the Shared log moves them.

### Microsoft 365 app registration

| | |
| --- | --- |
| App (client) ID | `b7e650cb-f871-4884-b5ba-3f55c1d8d20b` (shared with Marlin OS) |
| Tenant ID | `cafae2a4-6902-432a-9d2f-914bf980f181` |
| Redirect URI | the live `frank.html` address, as a Single-page application |
| Permissions | `User.Read`, `Sites.ReadWrite.All`; `Mail.Send` is asked for only when someone first emails accounts |

### Azure Function App (AI reading)

| | |
| --- | --- |
| Name / resource group | `marlin-os-photos` / `marlin-os` (Flex Consumption, Australia East) |
| Address | `https://marlin-os-photos-dteuc4g7fcgkc9df.australiaeast-01.azurewebsites.net` |
| Endpoints | `/api/read-receipt` (Frank), `/api/read-statement` (Frank), `/api/tag-photo` (OS Photo Tagging) |
| Settings | `ANTHROPIC_API_KEY` (secret, entered in Azure only), `ALLOWED_TENANT_ID` (the tenant ID above), `RECEIPT_ALLOWED_USERS` (comma-separated emails allowed to use receipt and statement reading; blank = anyone at Marlin), optional `ALLOWED_USERS` (photo tagging) |
| CORS | `https://kimberleymarlin.github.io` |
| Model | Claude Opus 5.5 (`claude-opus-5-5`) through the Anthropic API, with structured JSON output; the statement reader runs at high effort and streams |
| Security | Each call carries the user's Microsoft sign-in token; the function rejects other tenants and users not on the allowed list. The API key never reaches the browser |

Azure is on a free trial: upgrade the subscription to pay-as-you-go before the trial ends, or the readers stop. Anthropic charges per use (roughly a cent or two per receipt or photo, more for a long statement), billed to the Anthropic account that owns the key.

---

## 6. Changing things

**Frank's page:** edit `frank.html` in the repository. GitHub Pages publishes `main` within a minute or two. Key settings near the top of the script:

| Setting | What it is |
| --- | --- |
| `BUSINESSES`, `VENUE_ALIASES` | Business list (matches accounts' form) and old-name mapping |
| `CATEGORIES`, `MARKETING_CATEGORIES` | Category list |
| `FINANCE_FOLDER` | `00. Marketing OS Files/Finance` |
| `RECEIPT_READER_URL` | Address of `/api/read-receipt`; the statement reader's address is derived from it |
| `MATCH_DAYS` | Days either side for matching (5) |
| `STATEMENT_DAY` | Day the card statement closes (29); sets the default dates and the Statement month list |
| `LOG_LIST_NAME`, `CARDS_LIST_NAME`, `OS_ACTIVITIES_LIST` | SharePoint lists |

The business names the receipt reader can return are in `azure/photo-tagger/src/receipt.js` (`RECEIPT_BUSINESSES`); keep them in step with `BUSINESSES` (a test checks this).

**The Azure helper:** after any change under `azure/photo-tagger/` is merged, redeploy. In portal.azure.com open Cloud Shell (the `>_` icon), choose Bash ("No storage account required" is fine), paste:

```bash
cd ~ && rm -rf marlin-gantt && git clone --depth 1 https://github.com/KimberleyMarlin/marlin-gantt.git && cd marlin-gantt/azure/photo-tagger && npm ci --omit=dev && zip -qr ~/photo-tagger.zip . -x '.gitignore' 'test/*' 'README.md' && cd ~ && az functionapp deployment source config-zip -g marlin-os -n marlin-os-photos --src photo-tagger.zip
```

and wait for "Deployment was successful."

**Tests:** `cd azure/photo-tagger && npm test` (Node 20+). Frank itself has no automated tests; check changes in the preview (`?demo=1`), which uses sample purchases, sample receipt readings and a sample statement.

**Giving someone access:**
1. Edit access to the Marketing SharePoint site.
2. To use receipt and statement reading, add their email to `RECEIPT_ALLOWED_USERS` in the Function App (Settings → Environment variables), or leave it blank for everyone at Marlin.
3. Add their card on the For accounts tab (Cards).

---

## 7. Working method used so far

- Small steps, each shown working before the next.
- Every change goes through a pull request on branch `claude/epic-hopper-13qn85`; it is merged only when Kimberley says so.
- Design follows the Marlin Hospitality design system (`design-system/README.md`): semantic tokens, Work Sans, no red (rust `--attention` for problems), no shadows or gradients, Australian spelling, no exclamation marks.
- Never ask for passwords, keys or client secrets in chat; say where to enter them.

---

## 8. Open items

| Item | Status |
| --- | --- |
| MYOB | Accounts use MYOB AccountRight, a separate company file per business, Amex not on a bank feed, In Tray not used, account codes not to hand. Options: (1) account and tax codes on the form, (2) email each receipt to the matching business's In Tray, (3) an import file per business (Spend Money). Option 2 is on hold; option 3 needs the account codes |
| Sarah's SharePoint access | She could not open the site earlier; confirm she can before relying on View statement |
| Older OS activities | Reported missing in the activity list. The search box now says how many activities Frank sees and how far back; next step is to compare that with a named missing activity |
| Statement reading | Improved (all pages, all card members, foreign purchases as one AUD line). Waiting on a real statement to confirm nothing is missed. A warning when the charges read don't add up to the statement total is still to build |
| Photo search (OS) | AI tagging switched on (Photo Tagging page). Next: tag a small folder, check the tags, then the rest of the library |
| Azure trial | Upgrade to pay-as-you-go before it expires |
| Who can edit | Everyone with site access can edit and delete; consider limiting to the owner, Kimberley and Sarah |
| Marketing hub feed, reminders | Not started |

---

## 9. History

Built in pull requests 201 to 218 on `KimberleyMarlin/marlin-gantt` (December 2026): logging, shared log, accounts form, statement matching, receipt reading, editing, cards and OS activity links, month folders, bulk upload, email to accounts, View statement and PDF, logging missing charges, the month fix, and the split.
