# Booklet check: Venue Activation Booklets vs the OS

Updated 30 Nov 2026.

Each venue keeps its own **Venue Activation Booklet** (Excel) in its own SharePoint site. The booklets stay where they are and the venues keep editing them as they do now. The OS **only reads them**. It never writes to, reformats or moves a booklet.

## Where it is

**Loaded Rewards → Booklet check** (third tab, next to Campaigns and Venue Offers).

Direct link: the OS address followed by `?panel=loaded&tab=booklets`. The **Copy link** button in the view copies it for you.

## The booklets it reads

| Venue | Site | File (in Documents) |
|---|---|---|
| WBC | WhitfordsBrewingCo | Loaded Rewards/WBC Promotions Schedule/Venue Activation Booklet - WBC.xlsx |
| The Ravenswood | RavenswoodHotel | Loaded Rewards/Ravo Activations Promo Folder/Venue Activation Booklet - Ravenswood Hotel.xlsx |
| Hotel Darwin | TheHotelDarwin | Loaded Rewards/Venue Activation Booklet - Hotel Darwin.xlsx |
| The Left Bank | Leftbank | Loaded Rewards/Venue Activation Booklet 2024-25 - The Left Bank.xlsx |

If a venue moves or renames its booklet, the view says so for that venue. Update the `BOOKLETS` list near the top of the Booklet check code in `index.html`.

The person using the view needs **read access** to each venue site's Documents library. Without it, that venue shows "No access" and the others still work.

## What it does

1. **Reads each booklet with your sign-in** (Microsoft Graph, read-only). It reads the first visible sheet that isn't "DO NOT DELETE", columns A–P only. Some booklets have stray formatting out to column XFC, so the full used range isn't read.
2. **Understands the layout as the venues use it:**
   - Finds the **PROMOTION | DESCRIPTION | APP DESCRIPTION | MEMBER PRICE | REGULAR PRICE | ARTWORK** header row wherever it is.
   - **Month header rows** group the rows below them, in any of the forms the booklets use: `AUGUST`, `August`, `Aug-24`, `Sep 2026`. Months without a year take it from the headers around them, so Left Bank's `AUGUST … JULY, August … December, Jan-26` comes out as Aug 2024 → Dec 2025 → Jan 2026.
   - Skips the **EXAMPLE** row, empty rows and anything to the right of the six columns.
   - When PROMOTION is only a category (`Event`, `BOM`, `WOM`, `Winter Special from 18th May`), the **title comes from DESCRIPTION**. Notes to the Loaded team such as "ADD EVENT TO THE APP EARLY/ASAP please …", "ONLY TO BE DISPLAYED TO MEMBERS WHO …", "please upload asap …" and links are left out of the title.
   - **Prices:** `$10.00` → 10, `125+bf` → 125, `FREE` → 0, `$11.50 / $16.50 / $47` → three prices. `Min spend`, `TBC`, `N/A` and discounts like `$10 off` or `10%` aren't compared.
   - **Flags problems in the booklet itself,** for example a month header that appears twice (Left Bank has "Sep-26" twice; the second one holds Melbourne Cup).
3. **Compares with OS activities** at the same venue whose dates overlap the month. Matching uses shared key words in the titles (as the GDR suggestions do), falling back to the booklet's description, so "BOM" + "Beer of the Month - Feral Hop Hog" matches "BOM November: Feral Hop Hog". Each booklet row matches at most one activity per month. Archived and Done activities are left out.
4. **Shows three groups per venue,** for **this month and next** by default (the month picker shows any single month from a year back to six months ahead):
   - **In booklet, not in OS.** **Create activity** opens the normal activity form pre-filled with: title, venue, the whole month as dates, type and group (Beer/Wine of the Month, Event, or Promotion / Offer), Loaded Rewards ticked, Long Description (from DESCRIPTION), App Long Description (from APP DESCRIPTION), and the member and regular prices when the booklet has a single price. It also shows the closest OS activity that wasn't similar enough to match, in case it's the same thing under another name.
   - **Different.** For each matched pair, the fields that differ: member price, regular price, app description, description, Loaded Rewards flag, and artwork (booklet says provided, but the activity has none). **Update OS from booklet** writes that one field to the activity. Nothing changes until you press it, one field at a time. Artwork and multi-price rows have no button, because they need doing by hand.
   - **In OS, not in booklet.** Loaded Rewards activities at the venue in those months that the booklet doesn't list. This is for information only.
5. **Shows when each booklet changed:** "Updated <date, time> by <name>", when you checked it, and your previous check. If the booklet changed since then, it's tagged **Changed since your last check**. Your last check is remembered in this browser.

## Optional: email when a booklet is updated (Power Automate, standard connectors)

This tells you a booklet changed, with a link to the Booklet check. It only reads file properties and never edits the booklet. You need read access to the venue site. Build one flow per venue (about 10 minutes each), or build one and use **Save As** for the others.

**A word on noise:** Excel saves as people type (AutoSave), so "on every change" can mean several emails an hour while a venue is editing. Option 2 sends one email a day instead. Pick one.

### Option 1: an email each time it changes

1. Go to **make.powerautomate.com** → **+ Create** → **Automated cloud flow**.
2. Name it `Booklet updated – WBC`. Search the triggers for **When a file is created or modified (properties only)** (SharePoint) → **Create**.
3. In the trigger:
   - **Site Address:** choose the venue site, e.g. `WhitfordsBrewingCo`. If it isn't listed, choose **Enter custom value** and paste `https://marlingroupaus.sharepoint.com/sites/WhitfordsBrewingCo`.
   - **Library Name:** `Documents`.
4. Limit it to the booklet: on the trigger, select **… → Settings → Trigger conditions → + Add**, paste this (with the venue's file name), then **Done**:
   ```
   @equals(triggerOutputs()?['body/{FilenameWithExtension}'], 'Venue Activation Booklet - WBC.xlsx')
   ```
   File names for the others: `Venue Activation Booklet - Ravenswood Hotel.xlsx`, `Venue Activation Booklet - Hotel Darwin.xlsx`, `Venue Activation Booklet 2024-25 - The Left Bank.xlsx`.
5. To cut AutoSave repeats, still under **Settings**, turn **Concurrency control** on and set **Degree of Parallelism** to `1`. Then add a step: **+ New step → Delay**, Count `30`, Unit `Minute`. A burst of saves then produces one email per 30-minute window, more or less.
6. **+ New step → Send an email (V2)** (Office 365 Outlook):
   - **To:** your email.
   - **Subject:** `WBC booklet updated by ` then, from Dynamic content, **Modified By DisplayName**.
   - **Body:** `The WBC Venue Activation Booklet was updated by ` **Modified By DisplayName** ` at ` **Modified** `. Open Booklet check: ` then paste the link from **Copy link** in the Booklet check.
7. **Save.** Don't edit the booklet to test it: wait for the venue's next edit, or test the flow on a copy of the file in your own library first.
8. Repeat for each venue: **… → Save As**, then change the Site Address, the file name in the trigger condition and the venue name in the email.

### Option 2: one email a day, only if something changed

1. **+ Create → Scheduled cloud flow**, name `Booklets changed today`. Set it to repeat every **1 Day** at **7:00 am**, and set the time zone to **(UTC+08:00) Perth**.
2. For each venue, add **Get file properties** (SharePoint):
   - **Site Address:** the venue site.
   - **Library Name:** `Documents`.
   - **Id:** open the file's folder in the picker and choose the booklet.
3. Add **Compose** with this expression, adding a similar line per venue (change the step name in each). It lists the venues changed in the last 24 hours:
   ```
   concat(if(greater(body('Get_file_properties')?['Modified'], addDays(utcNow(), -1)), concat('WBC (', body('Get_file_properties')?['Editor']?['DisplayName'], ') '), ''))
   ```
4. **Condition:** **Outputs** of Compose **is not equal to** (leave the value empty).
5. **If yes → Send an email (V2)**: subject `Booklets updated: ` + **Outputs**. Body: `Open Booklet check: <link>`.

## Testing done

- **Synthetic WBC booklet** (596 rows, same layout): the title cell, the header row from column B, the EXAMPLE row, 28 month headers from Aug-24, mixed prices (`$125+bf`, `$11.50 / $16.50 / $47`, `FREE`, `Min spend`), Yes / not yet / N/A artwork, and stray text in column N. Graph is stubbed and every booklet call is a GET.
- **The real Left Bank booklet's contents** (read once, without changing it): 160 rows across Nov 2024 – Oct 2026, years correct, and the repeated "Sep-26" flagged. Titles read cleanly ("Beer Club - Feral Brewing Co Thursday 7th August", "Giveaway for the AFL Derby…", "Mother's Day").
- **Errors:** a missing file and no access each show their own message, and the other venues still load.
