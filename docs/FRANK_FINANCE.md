# Frank Finance

Shared company credit card log for Marlin Hospitality. Page: `frank.html` (separate from Marlin OS, same Microsoft 365 sign-in).

## Where things are stored

| What | Where |
| --- | --- |
| The log (one row per purchase) | SharePoint list **Frank Finance Log** on the Marlin site. Found by name; created from the page on first use. |
| Receipts and invoices | **Marketing Documents** library, folder `00. OS/Finance/Receipts/<yyyy-mm>/`. File name: `<date> <venue> <supplier> <amount>`. This library opens in the OneDrive app. |

Columns: Supplier (Title), Cardholder, Logged by, Venue, Purchase date, Total paid, GST, Category, Purpose, Receipt (link), Receipt file ID, Receipt file name, Status, Statement period. Venue and Category are plain text so the choices can change in `frank.html` without changing SharePoint.

## One-time setup

1. **Redirect address.** Azure portal → App registrations → the Marlin OS app (client ID `b7e650cb-…`) → Authentication → under *Single-page application*, Add URI → the live address of `frank.html` → Save.
2. **Access.** Every cardholder needs edit access to the Marlin SharePoint site.
3. Open `frank.html`, sign in, and press **Create the shared log** once.

`frank.html?demo=1` shows the page without signing in and saves nothing.

## Build steps

1. Log a purchase from phone or computer, receipt upload — **done**
2. Shared log view with totals by venue and category — **done** (Shared log tab, `frank.html#log`)
3. Auto-read receipts
4. Statement upload and reconciliation
5. Export for Sarah
6. Marketing categories to the marketing hub SharePoint List
7. Reminders

## Still to confirm

category list · Sarah's export columns · statement frequency, bank, number of cards · who can edit after submitting · whether finance data should sit on the Marlin marketing site or a separate finance site.

Venues: The Left Bank, Whitfords Brewing Co, The Ravenswood, Hotel Darwin, Hospitality Management Enterprises (HME), Mustang Bar.
