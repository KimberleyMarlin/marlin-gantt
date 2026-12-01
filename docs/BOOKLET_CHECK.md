# Booklet check: Venue Activation Booklets → OS, automatically

Updated 30 Nov 2026.

Each venue keeps its own **Venue Activation Booklet** (Excel) in its own SharePoint site and keeps editing it as it does now. Twice a day, at **7am and 2pm Perth time**, a Power Automate flow reads each booklet and checks it against the OS:

- **On the booklet but not in the OS** → the flow **creates the activity in Submissions** (stage Intake), tagged **From booklet** in the OS. You check it and approve it as usual.
- **Already in the OS** (made by hand, by an earlier run, or from a venue's design request) → the flow **attaches** the booklet row to that activity instead of making a second one.
- **Maybe already in the OS** (only a loose match) → the flow **asks instead of creating**: it shows "Possible match" in the OS for you to decide.
- **Different from the OS** (price, description, Loaded flag, artwork) → the flow **doesn't change the OS**. It logs the difference in the **Booklet Check** list, and you decide in the OS.
- **A Loaded activity in the OS but not in the booklet** → logged in Booklet Check, for your information.
- **Something wrong in the booklet itself** (for example a month header that appears twice) → logged as a booklet note.
- **A design request (GDR) for the same promotion** that isn't linked yet → the flow sets it as **Suggested** for the activity. You confirm the link in Submissions, as with any GDR.
- **Anything new** → you get **one email per booklet**, for example "WBC booklet: 3 new activities added to Submissions, 2 items to review, 1 GDR suggested". No email when nothing changed.

### Booklet ↔ GDR: one promotion, one activity

Venues often send the same promotion two ways: a **Jotform design request (GDR)** for the artwork, and a row in their **booklet**. Both should end up on **one** activity, so **whichever arrives first creates the activity, and the other attaches to it**:

- **GDR first:** the GDR flow creates the activity, as in the GDR guide. When the booklet row is checked, the booklet flow finds that activity and attaches to it. It doesn't create a second one. It also looks a couple of weeks either side of the month, because GDR activities are dated on the artwork deadline, often the month before the promotion. It stamps the activity with the booklet's key and logs any differences, for example the member price.
- **Booklet first:** the booklet flow creates the activity. When the GDR arrives later, the GDR flow suggests that activity, and you confirm the link in Submissions.
- **An unlinked GDR for a booklet promotion:** the booklet flow suggests the activity on the GDR (status **Suggested**). It never links it for you.
- **Not sure:** if the titles only share a word or two, nothing is created. You get a **Possible match** to decide on.

Both flows use the same matching settings from the **OS Settings** list (stop words, minimum word length, date window), so they agree on what counts as "the same promotion".

**The booklets are never changed.** The script only reads them, and the flow never saves, moves or reformats them.

It uses only **standard connectors** (SharePoint, Excel Online (Business) with Office Scripts, and Office 365 Outlook). That means no premium licence, no IT request and no Claude usage. Setup takes about an hour the first time, then about 10 minutes for each extra booklet.

## Contents

1. [What you need before you start](#1-what-you-need-before-you-start)
2. [Set up the OS side (2 minutes)](#2-set-up-the-os-side-2-minutes)
3. [Create the Office Script "BookletToJson"](#3-create-the-office-script-booklettojson)
4. [Build the flow for WBC](#4-build-the-flow-for-wbc)
5. [Test it](#5-test-it)
6. [Copy the flow for the other three booklets](#6-copy-the-flow-for-the-other-three-booklets)
7. [Using it day to day](#7-using-it-day-to-day)
8. [Troubleshooting](#8-troubleshooting)
9. [How it decides (the rules)](#9-how-it-decides-the-rules)
10. [The script to copy](#10-the-script-to-copy)

## 1. What you need before you start

- [ ] **Your Marlin Microsoft 365 account.** You'll build the flow at **make.powerautomate.com**. A normal business licence is enough.
- [ ] **Read access to each venue's SharePoint site:** WhitfordsBrewingCo, RavenswoodHotel, TheHotelDarwin and Leftbank. If you can open the booklet in your browser, you have it.
- [ ] **Edit access to the Marketing site's lists** (Activities and the new Booklet Check list). You have this if you can edit activities in the OS.
- [ ] **Office Scripts switched on.** It's on by default. To check, open any workbook in Excel on the web: you should see an **Automate** tab. If there's no Automate tab, see [Troubleshooting](#8-troubleshooting).
- [ ] **The OS Settings list and the Design Requests list on the Marketing site.** Both come from the GDR setup: **Admin & Schema → OS Settings list** and **Admin & Schema → Design Requests list**. If OS Settings doesn't exist yet, see step 9b.
- [ ] **The OS address.** In the OS, go to **Loaded Rewards → Booklet check → Copy link**. Paste it somewhere and delete everything from `?` onwards. That's your OS address, for example `https://…/index.html`.

The four booklets:

| Venue (as in the OS) | Site | File (in Documents) |
|---|---|---|
| Whitfords Brewing Co | WhitfordsBrewingCo | Loaded Rewards → WBC Promotions Schedule → Venue Activation Booklet - WBC.xlsx |
| The Ravenswood | RavenswoodHotel | Loaded Rewards → Ravo Activations Promo Folder → Venue Activation Booklet - Ravenswood Hotel.xlsx |
| Hotel Darwin | TheHotelDarwin | Loaded Rewards → Venue Activation Booklet - Hotel Darwin.xlsx |
| The Left Bank | Leftbank | Loaded Rewards → Venue Activation Booklet 2024-25 - The Left Bank.xlsx |

## 2. Set up the OS side (2 minutes)

1. Open the OS and go to **Admin & Schema**.
2. Under **Proposed SharePoint columns**, click **Add missing**. Check that **Booklet Key** is in the list it creates on Activities.
3. Scroll to **Booklet Check list (Venue Activation Booklets)** and click **Create the Booklet Check list**, then **OK**. It should say **✓ Ready** and **✓ Activities has the Booklet Key column**.

## 3. Create the Office Script "BookletToJson"

The script lives in **your** OneDrive, and the flow runs it on each booklet. You create it once.

1. Go to **office.com → Excel → Blank workbook**. Use a new blank workbook, **not** a booklet, so nothing touches the venues' files. Name it `Booklet script holder`.
2. Click the **Automate** tab → **New script**. A code editor opens on the right.
3. Select everything in the editor (**Ctrl+A**) and delete it.
4. Copy the whole script from [section 10](#10-the-script-to-copy), from `// BookletToJson` down to the last `}`, and paste it into the editor.
5. At the top of the editor, click the name **Script 1** and rename it to `BookletToJson`.
6. Click **Save script**. Don't click **Run**: the script needs the flow's inputs.

You can close the blank workbook. The script is saved under **OneDrive → Documents → Office Scripts → BookletToJson.osts**.

## 4. Build the flow for WBC

You build the flow once for WBC, test it, then copy it for the other three venues.

**Names matter.** The expressions below refer to steps by name. Rename each step exactly as shown: click the step's **…** → **Rename**, or click its title in the new designer. A space in a step's name becomes `_` in expressions. For example, "Get activities" is `Get_activities`.

**Expressions:** when a box says *expression*, click in the box, choose **fx** (or the **Expression** tab), paste, then click **Add** or **OK**.

### 4.1 The schedule

1. Go to **make.powerautomate.com → + Create → Scheduled cloud flow**.
2. **Flow name:** `Booklet → OS check – WBC`. **Starting:** today, **7:05 AM**. **Repeat every:** `1` **Day**. Click **Create**.
3. Click the **Recurrence** step and fill it in. This runs it twice a day, at 7:05am and 2:05pm Perth time:
   - **Time zone:** `(UTC+08:00) Perth`
   - **At these hours:** select **7** and **14**
   - **At these minutes:** `5`

### 4.2 Two settings

4. **+ New step → Initialize variable**. Rename it to `Init FromMonth`.
   - **Name:** `FromMonth` · **Type:** String
   - **Value** (*expression*):
     ```
     formatDateTime(convertFromUtc(utcNow(),'W. Australia Standard Time'),'yyyy-MM')
     ```
   Booklet rows from this month onwards are acted on. Earlier months are read, but nothing is created or logged for them.
5. **+ New step → Initialize variable**. Rename it to `Init ForceRun`.
   - **Name:** `ForceRun` · **Type:** Boolean · **Value:** `false`
   Set it to `true` only while testing (section 5).

### 4.3 7am: always. 2pm: only if the booklet changed

6. **+ New step → SharePoint → Get file metadata**. Rename it to `Get booklet info`.
   - **Site Address:** choose **WhitfordsBrewingCo**. If it isn't listed, choose **Enter custom value** and paste `https://marlingroupaus.sharepoint.com/sites/WhitfordsBrewingCo`.
   - **File Identifier:** click the folder icon, then go **Shared Documents → Loaded Rewards → WBC Promotions Schedule** and pick **Venue Activation Booklet - WBC.xlsx**.
7. **+ New step → Condition**. Rename it to `Should it run`.
   - Left box (*expression*):
     ```
     or(variables('ForceRun'), equals(formatDateTime(convertFromUtc(utcNow(),'W. Australia Standard Time'),'HH'),'07'), greater(ticks(outputs('Get_booklet_info')?['body/LastModified']), ticks(addMinutes(utcNow(),-425))))
     ```
   - Middle: **is equal to**
   - Right box (*expression*): `true`
   - In **If no**: **Add an action → Terminate**, **Status:** Succeeded.
   - Leave **If yes** empty. Every step below goes **after** the Condition, not inside it: hover under the Condition and click **+**.

   In words: run if you're testing, or it's the 7am run (the full daily pass), or the booklet changed since the 7:05am run (the last 7 hours 5 minutes).

### 4.4 Read what's in the OS now

8. **+ New step → SharePoint → Get items**. Rename it to `Get activities`.
   - **Site Address:** the Marketing site (**Marlin Hospitality Marketing**). **List Name:** **Activities**.
   - Click **Show advanced options**.
   - **Filter Query** (type it in; the `@{…}` part becomes a token):
     ```
     Venue eq 'Whitfords Brewing Co' and End ge '@{formatDateTime(addDays(concat(variables('FromMonth'),'-01'),-31),'yyyy-MM-dd')}T00:00:00Z'
     ```
     It reaches back a month, so activities made from a GDR (dated on the artwork deadline, often the month before) are found too.
   - **Top Count:** `1000`
9. **+ New step → SharePoint → Get items**. Rename it to `Get booklet check items`.
   - **Site Address:** the Marketing site. **List Name:** **Booklet Check**.
   - **Filter Query:** `Venue eq 'Whitfords Brewing Co'`
   - **Top Count:** `5000`

**9a.** **+ New step → SharePoint → Get items**. Rename it to `Get design requests`.
   - **Site Address:** the Marketing site. **List Name:** **Design Requests**.
   - **Filter Query:** `Venue eq 'Whitfords Brewing Co'`
   - **Top Count:** `1000`

**9b.** **+ New step → SharePoint → Get items**. Rename it to `Get settings`.
   - **Site Address:** the Marketing site. **List Name:** **OS Settings**. No filter.
   - These are the matching settings the GDR flow uses too: `Match_StopWords`, `Match_MinWordLength` and `Match_DateWindowDays`. Without a row, the defaults apply: no extra stop words, 3 letters and 14 days.
   - **If the OS Settings list doesn't exist yet,** skip this step and type `[]` in **settingsJson** at step 10. Add the step later.

### 4.5 Run the script on the booklet

10. **+ New step → Excel Online (Business) → Run script**. Rename it to `Run BookletToJson`.
    - **Location:** **WhitfordsBrewingCo**. If it isn't listed, choose **Enter custom value** and paste the site address from step 6.
    - **Document Library:** **Documents**
    - **File:** browse to the same booklet as step 6.
    - **Script:** **BookletToJson**. Seven boxes appear:
      - **venue:** `Whitfords Brewing Co` (exactly as the OS writes it)
      - **osActivitiesJson** (*expression*): `string(outputs('Get_activities')?['body/value'])`
      - **checkLogJson** (*expression*): `string(outputs('Get_booklet_check_items')?['body/value'])`
      - **gdrJson** (*expression*): `string(outputs('Get_design_requests')?['body/value'])`
      - **settingsJson** (*expression*): `string(outputs('Get_settings')?['body/value'])`
      - **fromMonth** (*expression*): `variables('FromMonth')`
      - **osLink:** your OS address from section 1, without the `?…` part.

### 4.6 Create the missing activities

11. **+ New step → Apply to each**. Rename it to `Create activities`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/toCreate']`
    - Inside it, first make the activity's **Job Folder**: **Add an action → SharePoint → Create new folder**. Rename it to `Create job folder`.
      - **Site Address:** the Marketing site · **List or Library:** **Documents**
      - **Folder Path** (type it; the `@{…}` part becomes a token):
        ```
        00. Marketing OS Files/00. Marketing Activities/@{items('Create_activities')?['jobFolderName']}
        ```
      The name follows the agreed rule, the same as the OS's **Create folder** button: `<VENUE CODE>_<MMM><YY>_<TITLE>`, for example `WBC_DEC26_OYSTER_SUNDAYS_&_BUBBLES`. Venue codes are LB, RAV, WBC, HD, MB and BL; "Loaded Rewards" and "All Venues" stay as they are; anything else is MISC. Months are three letters (SEP, not SEPT).
    - Under it, **Add an action → SharePoint → Create item**. Rename it to `Create activity`.
      - **Before filling it in:** on **Create activity**, click **… → Configure run after**, tick **is successful** *and* **has failed**, then **Done**. The activity is still created if the folder can't be.
      - **Site Address:** Marketing site. **List Name:** **Activities**. Then fill in these fields. All are *expressions*. For a choice field (Venue, Activity Type, Group, Subtype, Workflow Stage, Status), open its dropdown, choose **Enter custom value**, then add the expression.

      | Field | Expression (or value) |
      |---|---|
      | Title | `items('Create_activities')?['title']` |
      | Venue | `items('Create_activities')?['venue']` |
      | Start | `concat(items('Create_activities')?['monthStart'],'T12:00:00Z')` |
      | End | `concat(items('Create_activities')?['monthEnd'],'T12:00:00Z')` |
      | Activity Type | `items('Create_activities')?['activityType']` |
      | Activity Group | `items('Create_activities')?['activityGroup']` |
      | Activity Subtype | `items('Create_activities')?['activitySubtype']` |
      | Workflow Stage | `Intake` (type it as a custom value) |
      | Status | `Active` (custom value) |
      | Loaded Rewards | **Yes** |
      | Loaded Base Price (member price) | `if(empty(items('Create_activities')?['memberPriceNumber']),null,float(items('Create_activities')?['memberPriceNumber']))` |
      | Regular Price | `if(empty(items('Create_activities')?['regularPriceNumber']),null,float(items('Create_activities')?['regularPriceNumber']))` |
      | Description | `items('Create_activities')?['descriptionWithSource']` |
      | Long Description | `items('Create_activities')?['description']` |
      | App Description (App Long Description) | `items('Create_activities')?['appDescription']` |
      | Booklet Key | `items('Create_activities')?['bookletKey']` |
      | Job Folder URL | `if(equals(actions('Create_job_folder')?['status'],'Succeeded'),coalesce(outputs('Create_job_folder')?['body/{Link}'],items('Create_activities')?['jobFolderUrl']),'')` |

      Leave every other field empty. The Description ends with the source line, for example "Source: Venue Activation Booklet (WBC, Dec 2026, row 562). Artwork in the Loaded folder: Yes". When the booklet lists several prices (like "$11.50 / $16.50 / $47"), the price fields stay empty and the Description lists the prices instead.
    - Still inside **Create activities**, under **Create activity**: **Add an action → Condition**. Rename it to `Folder failed`.
      - Left (*expression*): `actions('Create_job_folder')?['status']` · **is equal to** · Right: `Failed`
      - In **If yes**: **SharePoint → Create item**, Marketing site, list **Booklet Check**. This logs it for you, and the flow carries on:

        | Field | Expression (or value) |
        |---|---|
        | Title | `items('Create_activities')?['title']` |
        | Diff Key | `items('Create_activities')?['folderDiffKey']` |
        | Kind | `Job folder` (custom value) |
        | Venue | `items('Create_activities')?['venue']` |
        | Month | `items('Create_activities')?['month']` |
        | Booklet Value | `items('Create_activities')?['folderNote']` |
        | Activity ID | `outputs('Create_activity')?['body/ID']` |
        | Status | `Open` (custom value) |
    - Still inside **Create activities**, under **Folder failed**: **Add an action → Condition**. Rename it to `GDR to suggest`.
      - Left (*expression*): `empty(items('Create_activities')?['gdrId'])` · **is equal to** · Right (*expression*): `false`
      - In **If yes**: **SharePoint → Send an HTTP request to SharePoint**. Rename it to `Suggest the new activity on the GDR`:
        - **Site Address:** the Marketing site · **Method:** `POST`
        - **Uri** (type it; the `@{…}` part becomes a token): `_api/web/lists/getbytitle('Design Requests')/items(@{items('Create_activities')?['gdrId']})`
        - **Headers** (four rows):

          | Key | Value |
          |---|---|
          | `Accept` | `application/json;odata=nometadata` |
          | `Content-Type` | `application/json;odata=nometadata` |
          | `IF-MATCH` | `*` |
          | `X-HTTP-Method` | `MERGE` |
        - **Body:**
          ```
          {"SuggestedActivityId": @{outputs('Create_activity')?['body/ID']}, "Status": "Suggested"}
          ```
      This only **suggests**: the GDR's **Activity** stays empty until you confirm in Submissions.

### 4.6b Attach to activities that are already there

11b. **+ New step → Apply to each** (after **Create activities**, not inside it). Rename it to `Stamp booklet keys`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/toStamp']`
    - Inside: **SharePoint → Send an HTTP request to SharePoint**, with the same **Headers** as above:
      - **Site Address:** Marketing site · **Method:** `POST`
      - **Uri:** `_api/web/lists(guid'269191b2-47c7-4c0c-94bb-52c25ecb467f')/items(@{items('Stamp_booklet_keys')?['activityId']})` (that GUID is the Activities list)
      - **Body:** `{"BookletKey": "@{items('Stamp_booklet_keys')?['bookletKey']}"}`
    This writes only the Booklet Key on activities the booklet matched (for example one made from a GDR). Nothing else on the activity changes.

11c. **+ New step → Apply to each**. Rename it to `Suggest GDRs`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/gdrSuggestions']`
    - Inside: **Send an HTTP request to SharePoint**, with the same **Headers**:
      - **Uri:** `_api/web/lists/getbytitle('Design Requests')/items(@{items('Suggest_GDRs')?['gdrId']})`
      - **Body:** `{"SuggestedActivityId": @{items('Suggest_GDRs')?['activityId']}, "Status": "Suggested"}`

### 4.7 Log differences in Booklet Check

12. **+ New step → Apply to each** (after **Create activities**, not inside it). Rename it to `Log new items`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/logToCreate']`
    - Inside: **SharePoint → Create item**, Marketing site, list **Booklet Check**:

      | Field | Expression |
      |---|---|
      | Title | `items('Log_new_items')?['title']` |
      | Diff Key | `items('Log_new_items')?['diffKey']` |
      | Kind | `items('Log_new_items')?['kind']` (custom value) |
      | Venue | `items('Log_new_items')?['venue']` |
      | Month | `items('Log_new_items')?['month']` |
      | Field | `items('Log_new_items')?['field']` |
      | Booklet Value | `items('Log_new_items')?['bookletValue']` |
      | OS Value | `items('Log_new_items')?['osValue']` |
      | Activity ID | `items('Log_new_items')?['activityId']` |
      | Row Number | `items('Log_new_items')?['rowNumber']` |
      | Update Column | `items('Log_new_items')?['updateColumn']` |
      | Update Value | `items('Log_new_items')?['updateValue']` |
      | Status | `Open` (custom value) |

13. **+ New step → Apply to each**. Rename it to `Update changed items`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/logToUpdate']`
    - Inside: **SharePoint → Update item**, Marketing site, list **Booklet Check**:
      - **Id:** `items('Update_changed_items')?['id']`
      - **Title:** `items('Update_changed_items')?['title']`
      - **Booklet Value:** `items('Update_changed_items')?['bookletValue']`
      - **OS Value:** `items('Update_changed_items')?['osValue']`
      - **Update Value:** `items('Update_changed_items')?['updateValue']`
      - **Status:** `Open` (custom value). A changed difference you'd resolved comes back for review.
14. **+ New step → Apply to each**. Rename it to `Resolve old items`.
    - **Select an output** (*expression*): `outputs('Run_BookletToJson')?['body/result/logToResolve']`
    - Inside: **SharePoint → Update item**, Marketing site, list **Booklet Check**:
      - **Id:** `items('Resolve_old_items')?['id']`
      - **Title:** `items('Resolve_old_items')?['title']`
      - **Status:** `Resolved` (custom value)
    These are items that no longer apply: someone fixed the OS or the booklet, or the month has passed.

### 4.8 One summary email

15. **+ New step → Condition**. Rename it to `Anything new`.
    - Left (*expression*): `outputs('Run_BookletToJson')?['body/result/sendEmail']`
    - **is equal to** · Right (*expression*): `true`
    - In **If yes**: **Office 365 Outlook → Send an email (V2)**:
      - **To:** your email address
      - **Subject** (*expression*): `outputs('Run_BookletToJson')?['body/result/emailSubject']`
      - **Body:** click **</>** (code view), then add (*expression*): `outputs('Run_BookletToJson')?['body/result/emailHtml']`
16. Click **Save**.

## 5. Test it

1. In **Init ForceRun**, change the **Value** to `true`. **Save**.
2. Click **Test → Manually → Test → Run flow → Done**.
3. Open the run. Every step should have a green tick. Click **Run BookletToJson → Show raw outputs** and look at:
   - `rowsRead`: about the number of filled rows in the booklet.
   - `months`: the months found, oldest first.
   - `notes`: any problems in the booklet's layout.
   - `toCreate`, `logToCreate`: what it acted on.
4. In the OS, check:
   - **Submissions:** new activities tagged **From booklet**, with the right venue, month and prices.
   - **Loaded Rewards → Booklet check:** the logged items under **From the booklet flow**.
5. Check your inbox for the summary email.
6. **Run the test a second time.** It should create **nothing**, log **nothing new**, and send **no email**. That's the proof it doesn't duplicate.
7. Set **Init ForceRun** back to `false` and **Save**. From now on it runs on its own.

If the first run would create more than you expect (dozens of activities), stop and check `FromMonth`. It should be this month, for example `2026-11`.

## 6. Copy the flow for the other three booklets

For each venue:

1. Open the WBC flow → **… → Save As**, then name it, for example, `Booklet → OS check – Ravenswood`. Open the copy and **turn it on** (copies start off).
2. Change these five steps. Nothing else changes.

   | Step | Change |
   |---|---|
   | Get booklet info | **Site Address** and **File Identifier** → that venue's site and booklet (table in section 1) |
   | Get activities | `Venue eq '…'` → the venue's OS name, e.g. `The Ravenswood` |
   | Get booklet check items | `Venue eq '…'` → the same venue name |
   | Get design requests | `Venue eq '…'` → the same venue name |
   | Run BookletToJson | **Location** and **File** → the venue's site and booklet; **venue** → the venue's OS name |

3. Test it as in section 5 (ForceRun `true`, run twice, back to `false`).

The OS names are exactly: `Whitfords Brewing Co`, `The Ravenswood`, `Hotel Darwin`, `The Left Bank`.

### Prefer it to run on every save instead?

You can swap the schedule for **SharePoint → When a file is created or modified (properties only)**. Set it up on the venue site's **Documents** library, with a trigger condition limiting it to the booklet:

```
@equals(triggerOutputs()?['body/{FilenameWithExtension}'], 'Venue Activation Booklet - WBC.xlsx')
```

Then turn on **Settings → Concurrency control** with **Degree of Parallelism** `1`, and add a **Delay** of 30 minutes as the first step. This is needed because Excel AutoSave fires on every keystroke pause. In **Should it run**, use just `true`.

The schedule is recommended: changes are picked up by the next 7am or 2pm run, you get at most two emails a day per booklet, and the 7am run is the full daily pass.

## 7. Using it day to day

- **Loaded Rewards → Booklet check** (or the link in the email) shows **From the booklet flow** first:
  - **Added from booklets, waiting in Submissions:** what the flow created. Approve or edit these as usual in Submissions, where they're tagged **From booklet**. If the flow also suggested a GDR for one, you'll see the suggestion on the GDR in Submissions.
  - **Possible matches:** a booklet row that looks a bit like an existing activity (for example one that came in as a GDR):
    - **Same activity** attaches the booklet row to it. The next run then compares them.
    - **Create it** makes it as a new activity in Submissions, as the flow would have.
    - **Ignore** leaves both as they are.
  - **Different from the OS:** booklet value and OS value side by side.
    - **Update OS from booklet** writes that one field to the activity and resolves the item.
    - **Mark resolved** leaves the OS as it is.
    - **Already matches** means someone has fixed it since the flow ran, so just mark it resolved.
  - **In OS, not in booklet:** for information only. Mark resolved, or ask the venue to add it to their booklet.
  - **Problems in a booklet:** for example "Sep-26 repeats Sep 2026". Tell the venue, then mark resolved.
  - **Job folders the flow couldn't create:** usually because a folder with that name already exists. Open the activity, use **Link folder** (or **Create folder**), then mark it resolved.
- **Job Folders:** every activity the flow creates gets its folder in **00. Marketing OS Files → 00. Marketing Activities**, linked on the activity, named as the **Create folder** button names it. Activities the booklet attaches to (for example from a GDR) keep the folder they already have. **Create it** on a possible match makes the folder too.
- **Check a booklet now (live, read-only)** reads the booklets on the spot, without waiting for the flow. You can use it for any month.
- **Nothing in the OS changes until you click.** The flow only creates new activities in Submissions and writes to the Booklet Check list.

## 8. Troubleshooting

| What you see | What to do |
|---|---|
| No **Automate** tab in Excel on the web, or Run script says Office Scripts are disabled | Office Scripts are switched off for the organisation. They're on by default; a Microsoft 365 admin turns them on in **Admin center → Settings → Org settings → Office Scripts**. |
| **BookletToJson** isn't in the Script list | The script is saved in the OneDrive of whoever created it. Build the flow with the same account, or create the script again in this account (section 3). |
| Get booklet info or Run script fails with **403 / Forbidden** | Your account can't read that venue's site. Ask the site owner for read access to its Documents library. |
| **File not found** | The venue moved or renamed the booklet. Re-pick it in **Get booklet info** and **Run BookletToJson**. |
| Run script **timed out** | Very rare: the booklets are small. Run it again, then check the booklet hasn't grown thousands of filled rows. The script reads at most 4,000 rows, and only columns A–P. |
| Create activity fails with **"invalid choice"** or similar | A choice column (Activity Type, Group, Subtype, Workflow Stage, Status) doesn't have that value. In the OS, **Admin & Schema → choice checks** adds missing values. Or edit the column's choices in SharePoint. |
| Create activity fails on a **price** | Make sure you used the `if(empty(…),null,float(…))` expression, not the raw value. |
| **Same activity created twice** | Check that the **Booklet Key** field is filled in **Create activity**, and that **Get activities** returns that activity. Its End date must be this month or later. |
| **An email every run about the same items** | The log steps aren't saving. Check **Log new items** ran without errors, and that the **Booklet Check** list has the **Diff Key** column. |
| **Create job folder** fails | Most often a folder with that name already exists. The activity is still created, and a **Job folder** item appears in Booklet Check. Link the existing folder from the activity. If **Create activity** didn't run, check its **Configure run after** has **has failed** ticked. |
| An activity got **two Job Folders** | Another flow also made one (for example a folder flow that runs on approval). That flow should skip activities that already have a **Job Folder URL**. Delete the empty duplicate. |
| **Get settings** fails: list not found | The OS Settings list doesn't exist yet. Create it in **Admin & Schema → OS Settings list**, or delete the step and type `[]` in **settingsJson**. |
| **Send an HTTP request** fails with "Column 'BookletKey' does not exist" | Add the Booklet Key column: OS → **Admin & Schema → Add missing**. |
| **Suggest… on the GDR** fails with "SuggestedActivityId does not exist" | The Design Requests list is missing its **Suggested Activity** column. In the OS, go to **Admin & Schema → Design Requests list → Add the missing columns**. |
| A booklet promotion and a GDR ended up as **two activities** | Merge them as usual (**Merge into…** on the activity). To stop it happening again, check the GDR's activity has the right **Venue**, and that its title shares a key word with the booklet. You can also raise **Match_DateWindowDays** in OS Settings. |
| Power Automate says an expression **"contains invalid expression(s)"** | It rejects `(` or `)` inside a quoted string in an expression. None of the expressions here have one. If you add one, write `decodeUriComponent('%28')` for `(` and `decodeUriComponent('%29')` for `)`. The **Uri** and **Body** boxes of *Send an HTTP request* are plain text, so brackets there are fine. |
| `notes` says **No PROMOTION header row found** | The venue changed the sheet layout. Nothing was created. Ask them to keep the PROMOTION / DESCRIPTION / APP DESCRIPTION / MEMBER PRICE / REGULAR PRICE / ARTWORK header row. |
| Rows land in the **wrong month** | Check the booklet's month header rows. A repeated or misspelled header shows up in **Problems in a booklet**. |
| Did the flow change the booklet? | It shouldn't: the script only reads. To check, open the booklet's **Version history** in SharePoint: the flow's runs should not appear as versions. |

## 9. How it decides (the rules)

The script and the OS's live check use the same rules. `scripts/booklet/test.mjs` runs both on the same workbooks and checks they agree.

- **Sheet:** the first visible sheet that isn't "DO NOT DELETE". Columns **A–P only**: some booklets have stray formatting out to column XFC.
- **Header row:** the row with **PROMOTION** in it, wherever it is. Columns are found by their headings: PROMOTION, DESCRIPTION, APP DESCRIPTION, MEMBER PRICE, REGULAR PRICE, ARTWORK.
- **Months:** a row whose only text is a month (`AUGUST`, `August`, `Aug-24`, `Sep 2026`) starts a month. Months without a year take it from the headers around them. For example, Left Bank's `AUGUST … JULY, August … December, Jan-26` reads as Aug 2024 → Dec 2025 → Jan 2026.
- **Skipped:** the EXAMPLE row, empty rows, rows above the first month, and anything right of the six columns.
- **Title:** PROMOTION, unless it's only a category (`Event`, `BOM`, `WOM`, `Winter Special from 18th May`). In that case the title is the start of DESCRIPTION, without notes to the Loaded team ("ADD EVENT TO THE APP EARLY/ASAP please", "ONLY TO BE DISPLAYED TO MEMBERS WHO…", "please upload asap") or links. When PROMOTION holds a long note and DESCRIPTION a short name (`XMAS EVE 2026 the event has just been launched, so…` / `Xmas Eve 2026`), the short name is used.
- **Prices:** `$10.00` → 10, `125+bf` → 125, `FREE` → 0, `$11.50 / $16.50 / $47` → three prices. These aren't compared: `Min spend`, `TBC`, `N/A`, `$10 off` and `10%`.
- **Artwork:** `Yes…` → Yes, `No` / `not yet` → No, `N/A`.
- **Booklet Key:** `venue|yyyy-MM|title-in-lowercase-with-dashes`, for example `Whitfords Brewing Co|2026-12|christmas-day-lunch`.
- **Matching:** an activity at the same venue whose dates overlap the month, with the same Booklet Key or a similar title. "Similar" means most key words are shared: "BOM" + "Beer of the Month - Feral Hop Hog" matches "BOM November: Feral Hop Hog". Each row matches at most one activity per month. Done and archived activities don't count.
- **Never created twice:** a row isn't created if any OS activity has its Booklet Key, even after the activity is renamed.
- **Shared settings (OS Settings list):** extra stop words (`Match_StopWords`, a JSON list), minimum word length (`Match_MinWordLength`, default 3) and date window (`Match_DateWindowDays`, default 14). The GDR flow uses the same three, so both routes agree.
- **Activities from a GDR** (with a Jotform Submission ID, or "GDR #" in the Description) are matched within the date window either side of the month. This is because they're dated on the artwork deadline.
- **Attach:** when a row matches an activity without a Booklet Key, the activity gets the row's key ("toStamp").
- **Possible match:** a row that matches nothing well, but shares at least one key word with an activity that month, is logged as a Possible match and **not** created.
- **GDR suggestions:** an unlinked GDR at the same venue (no Activity and no Suggested Activity, not Closed) that shares a key word with a booklet row is suggested for that row's activity. A deadline in the month only breaks ties. Each GDR is suggested once, and is never linked automatically.
- **Differences:**
  - member and regular price (when the booklet has one price, or the OS price isn't one of several)
  - app description and description (when they share less than half their words)
  - not marked Loaded Rewards
  - artwork provided but none on the activity (not checked on activities the flow created)
- **Logged once:** each difference has a Diff Key (`WBC|2026-11|beer-of-the-month-feral-hop-hog|Member price`). The same difference updates its row instead of adding a new one. When the values change it's reopened. When it no longer applies it's resolved automatically.
- **Job Folder:** made for each activity the flow creates (not for ones it attaches to) as `00. Marketing OS Files/00. Marketing Activities/<VENUECODE>_<MMM><YY>_<TITLE>`, the same name as the OS's Create folder button. If it can't be made, the activity is still created and a **Job folder** item is logged. The script never resolves those items itself.
- **Email:** only when something was created, newly logged, reopened or a GDR was suggested.

## 10. The script to copy

Copy everything in the box below into the Office Scripts editor (section 3). The same file is in the repository as `scripts/booklet/BookletToJson.ts`.

```typescript
// BookletToJson — Office Script for the Venue Activation Booklet check (docs/BOOKLET_CHECK.md).
//
// READ-ONLY: this script only reads the booklet. It never writes, formats or saves anything in it.
//
// Power Automate runs it with Excel Online (Business) → "Run script" and passes:
//   venue            e.g. "Whitfords Brewing Co" (as written in the OS)
//   osActivitiesJson the venue's Activities from SharePoint "Get items":  string(outputs('Get_items')?['body/value'])
//   checkLogJson     the venue's rows from the Booklet Check list:        string(outputs('Get_booklet_check_items')?['body/value'])
//   gdrJson          the venue's rows from the Design Requests list:      string(outputs('Get_design_requests')?['body/value'])
//   settingsJson     the rows of the shared OS Settings list:             string(outputs('Get_settings')?['body/value'])
//                    (Match_StopWords, Match_MinWordLength, Match_DateWindowDays; the GDR flow reads the same ones)
//   fromMonth        first month to act on, "yyyy-MM" (earlier months are only read, never created or logged)
//   osLink           the OS address, for the links in the summary email
//
// It returns ready-made lists, so the flow only loops and writes:
//   toCreate      booklet rows with no matching activity → Create item in Activities (stage Intake);
//                 a row's gdrId, when set, is a GDR to point at the new activity (Suggested, never linked)
//                 and jobFolderName/jobFolderUrl: its Job Folder in "00. Marketing OS Files/00. Marketing Activities",
//                 named like the OS's Create folder button (VENUECODE_MMMYY_TITLE)
//   toStamp       existing activities the booklet matched that have no Booklet Key yet → stamp it
//   gdrSuggestions unlinked GDRs that look like an activity the booklet matched → Suggested Activity
//   logToCreate   new differences / FYIs / booklet notes   → Create item in Booklet Check
//   logToUpdate   known ones whose values changed          → Update item in Booklet Check (reopened)
//   logToResolve  Open ones that no longer apply           → Update item in Booklet Check (Status Resolved)
//   sendEmail, emailSubject, emailHtml                      → one summary email, only when something is new
//
// The parsing and matching rules are the same as the OS's Booklet check view (index.html, "BOOKLET CHECK");
// scripts/booklet/test.mjs runs both on the same workbooks and checks they agree.

interface SpChoice { Value?: string; Url?: string; Description?: string; }
type SpField = string | number | boolean | SpChoice | null;
interface SpItem { [key: string]: SpField; }

interface BookletRow {
  venue: string; month: string; monthStart: string; monthEnd: string; rowNumber: number;
  promotion: string; title: string; description: string; appDescription: string;
  memberPrice: string; regularPrice: string; artwork: string; artworkProvided: string; bookletKey: string;
}
interface OsActivity {
  id: string; title: string; start: string; end: string; stage: string; status: string; loadedRewards: boolean;
  loadedBasePrice: number; regularPrice: number; appDescription: string; longDescription: string; description: string;
  hasArtwork: boolean; bookletKey: string; fromGdr: boolean;
}
interface Diff { field: string; booklet: string; os: string; updateColumn: string; updateValue: string; why: string; }
interface CreateItem {
  bookletKey: string; title: string; venue: string; month: string; monthStart: string; monthEnd: string; rowNumber: number;
  promotion: string; description: string; appDescription: string; memberPriceText: string; regularPriceText: string;
  memberPriceNumber: string; regularPriceNumber: string; artworkProvided: string;
  activityType: string; activityGroup: string; activitySubtype: string; sourceNote: string; descriptionWithSource: string;
  gdrId: string; gdrNumber: string;
  jobFolderName: string; jobFolderUrl: string; folderDiffKey: string; folderNote: string;
}
interface Gdr { id: string; gdrNumber: string; title: string; venue: string; status: string; activityId: string; suggestedId: string; dates: string[]; }
interface Stamp { activityId: string; activityTitle: string; bookletKey: string; }
interface GdrSuggestion { gdrId: string; gdrNumber: string; gdrTitle: string; activityId: string; activityTitle: string; }
interface LogItem {
  id: string; diffKey: string; kind: string; venue: string; month: string; title: string; field: string;
  bookletValue: string; osValue: string; activityId: string; rowNumber: string; updateColumn: string; updateValue: string; status: string;
}
interface BookletResult {
  venue: string; sheet: string; fromMonth: string; rowsRead: number; months: string[]; notes: string[];
  rows: BookletRow[]; toCreate: CreateItem[]; toStamp: Stamp[]; gdrSuggestions: GdrSuggestion[];
  logToCreate: LogItem[]; logToUpdate: LogItem[]; logToResolve: LogItem[];
  matched: number; settings: Settings; sendEmail: boolean; emailSubject: string; emailHtml: string;
}

// Shared matching settings (OS Settings list). Defaults apply when a row is missing.
interface Settings { minWordLength: number; stopWords: string[]; dateWindowDays: number; }
let SETTINGS: Settings = { minWordLength: 3, stopWords: [], dateWindowDays: 14 };
const MAX_ROWS = 4000;
const LAST_COL = "P";
const VENUE_CODES: { [venue: string]: string } = {
  "Whitfords Brewing Co": "WBC", "The Ravenswood": "Ravenswood", "Hotel Darwin": "Hotel Darwin", "The Left Bank": "Left Bank"
};

function main(workbook: ExcelScript.Workbook, venue: string, osActivitiesJson: string, checkLogJson: string, gdrJson: string, settingsJson: string, fromMonth: string, osLink: string): BookletResult {
  SETTINGS = parseSettings(settingsJson);
  // 1. The venue sheet: the first visible sheet that isn't "DO NOT DELETE".
  const sheets = workbook.getWorksheets()
    .filter(s => !/do\s*not\s*delete/i.test(s.getName()) && s.getVisibility() === ExcelScript.SheetVisibility.visible)
    .sort((a, b) => a.getPosition() - b.getPosition());
  const code = VENUE_CODES[venue] || venue;
  const fm = /^\d{4}-\d{2}$/.test(fromMonth || "") ? fromMonth : thisMonth();
  if (!sheets.length) return emptyResult(venue, fm, ["No venue sheet found in the workbook (only \"DO NOT DELETE\")."]);
  const sheet = sheets[0];
  // 2. Read only columns A–P of the used rows, as displayed text ("Aug-24" stays "Aug-24").
  //    The used range can run thousands of columns wide because of stray formatting.
  const used = sheet.getUsedRange(true);
  if (!used) return emptyResult(venue, fm, ["The venue sheet is empty."]);
  const lastRow = Math.min(MAX_ROWS, used.getRowIndex() + used.getRowCount());
  const texts = sheet.getRange(`A1:${LAST_COL}${lastRow}`).getTexts();
  const parsed = parseBooklet(texts, venue);

  // 3. Compare with the OS, from fromMonth onwards.
  const os = parseOsActivities(osActivitiesJson);
  const log = parseLog(checkLogJson);
  const gdrs = parseGdrs(gdrJson).filter(g => !g.activityId && !g.suggestedId && g.status !== "Closed" && (!g.venue || g.venue === venue));
  const months = uniq(parsed.rows.map(r => r.month)).sort();
  const actMonths = months.filter(m => m >= fm);
  const toCreate: CreateItem[] = [];
  const toStamp: Stamp[] = [];
  const gdrSuggestions: GdrSuggestion[] = [];
  const gdrUsed: { [id: string]: boolean } = {};
  const stamped: { [id: string]: boolean } = {};
  const wanted: LogItem[] = [];
  let matched = 0;
  // An unlinked GDR that looks like this booklet row: same venue and a shared key word. A deadline in the month
  // only breaks ties: on its own it would pair unrelated requests that happen to be due the same month.
  const findGdr = (r: BookletRow): Gdr | null => {
    let best: Gdr | null = null, bestScore = 0;
    gdrs.forEach(g => {
      if (gdrUsed[g.id]) return;
      const t = tokens(r.title), u = tokens(g.title);
      const shared = t.filter(x => u.indexOf(x) >= 0).length;
      const inMonth = g.dates.some(d => d >= r.monthStart && d <= r.monthEnd);
      if (!shared) return;
      const sc = shared * 2 + (inMonth ? 1 : 0);
      if (sc > bestScore) { best = g; bestScore = sc; }
    });
    return best;
  };
  actMonths.forEach(month => {
    const rows = parsed.rows.filter(r => r.month === month);
    const range = monthRange(month);
    // Activities at the venue in this month. Ones that came from a GDR are dated on the artwork deadline,
    // often the month before, so they count within DateWindowDays either side of the month.
    const wStart = addDays(range.start, -SETTINGS.dateWindowDays), wEnd = addDays(range.end, SETTINGS.dateWindowDays);
    const evs = os.filter(e => e.start && !isArchived(e) && (
      (e.start <= range.end && (e.end || e.start) >= range.start) ||
      (e.fromGdr && e.start <= wEnd && (e.end || e.start) >= wStart)));
    const pairs: { ri: number; ei: number; s: number }[] = [];
    rows.forEach((r, ri) => evs.forEach((e, ei) => {
      const s = e.bookletKey && e.bookletKey === r.bookletKey ? 2 : score(r, e);
      if (s >= MATCH_MIN) pairs.push({ ri, ei, s });
    }));
    pairs.sort((x, y) => y.s - x.s);
    const rUsed: boolean[] = [], eUsed: boolean[] = [], eAsked: boolean[] = [];
    pairs.forEach(p => {
      if (rUsed[p.ri] || eUsed[p.ei]) return;
      rUsed[p.ri] = true; eUsed[p.ei] = true; matched++;
      const r = rows[p.ri], e = evs[p.ei];
      // Attach: the activity (from a GDR, by hand or an earlier run) is this booklet row. Stamp its Booklet Key.
      if (!e.bookletKey && !stamped[e.id]) { stamped[e.id] = true; toStamp.push({ activityId: e.id, activityTitle: e.title, bookletKey: r.bookletKey }); }
      const g = findGdr(r);
      if (g) { gdrUsed[g.id] = true; gdrSuggestions.push({ gdrId: g.id, gdrNumber: g.gdrNumber, gdrTitle: g.title, activityId: e.id, activityTitle: e.title }); }
      diffs(r, e).forEach(d => wanted.push(logItem(`${code}|${month}|${slug(r.title)}|${d.field}`, "Different", venue, month, r.title, d.field, d.booklet, d.os, e.id, String(r.rowNumber), d.updateColumn, d.updateValue)));
    });
    rows.forEach((r, i) => {
      if (rUsed[i]) return;
      // A booklet key on any OS activity (another month, archived) means it was already created once: don't recreate.
      if (os.some(e => e.bookletKey && e.bookletKey === r.bookletKey)) return;
      // A weak match (shared key word, not similar enough): don't create, ask. Kim picks "Same activity" or "Create it".
      const weak = evs.map((e, ei) => ({ e, ei, n: sharedWords(r, e) })).filter(x => !eUsed[x.ei] && x.n > 0).sort((a, b) => b.n - a.n)[0];
      const item = createItem(r, code);
      if (weak) {
        eAsked[weak.ei] = true;
        wanted.push(logItem(`${code}|${month}|${slug(r.title)}|possible`, "Possible match", venue, month, r.title, "Possible match",
          `Booklet row ${r.rowNumber}: ${r.title}${r.memberPrice ? " · member " + r.memberPrice : ""}`, `A-${weak.e.id} ${weak.e.title}`, weak.e.id, String(r.rowNumber), "BookletKey", JSON.stringify(item)));
        return;
      }
      const g = findGdr(r);
      if (g) { gdrUsed[g.id] = true; item.gdrId = g.id; item.gdrNumber = g.gdrNumber; }
      toCreate.push(item);
    });
    evs.forEach((e, i) => {
      const inMonth = e.start <= range.end && (e.end || e.start) >= range.start;
      if (!eUsed[i] && !eAsked[i] && e.loadedRewards && inMonth) wanted.push(logItem(`${code}|${month}|os|${e.id}`, "In OS only", venue, month, e.title, "", "Not in the booklet", e.title, e.id, "", "", ""));
    });
  });
  parsed.notes.forEach(n => wanted.push(logItem(`${code}|note|${slug(n).slice(0, 80)}`, "Booklet note", venue, "", "Booklet layout", "", n, "", "", "", "", "")));

  // 4. Against the Booklet Check list: new, changed (reopened) and no longer applying.
  const byKey: { [key: string]: LogItem } = {};
  log.forEach(l => { byKey[l.diffKey] = l; });
  const wantedKeys: { [key: string]: boolean } = {};
  const logToCreate: LogItem[] = [], logToUpdate: LogItem[] = [], logToResolve: LogItem[] = [];
  wanted.forEach(w => {
    if (wantedKeys[w.diffKey]) return;
    wantedKeys[w.diffKey] = true;
    const have = byKey[w.diffKey];
    if (!have) { logToCreate.push(w); return; }
    // A possible match Kim already decided on stays decided while it's unchanged.
    if (have.bookletValue !== w.bookletValue || have.osValue !== w.osValue) logToUpdate.push({ ...w, id: have.id, status: "Open" });
  });
  // Job folder notes are written by the flow itself, not by this script, so only Kim resolves them.
  log.forEach(l => { if (l.status === "Open" && l.kind !== "Job folder" && !wantedKeys[l.diffKey]) logToResolve.push({ ...l, status: "Resolved" }); });

  const reopened = logToUpdate.length;
  const sendEmail = toCreate.length + logToCreate.length + reopened + gdrSuggestions.length + toCreate.filter(c => c.gdrId).length > 0;
  const review = logToCreate.length + reopened;
  const subjectParts = [
    toCreate.length ? `${toCreate.length} new ${toCreate.length === 1 ? "activity" : "activities"} added to Submissions` : "",
    review ? `${review} ${review === 1 ? "item" : "items"} to review` : "",
    gdrSuggestions.length + toCreate.filter(c => c.gdrId).length ? `${gdrSuggestions.length + toCreate.filter(c => c.gdrId).length} GDR${gdrSuggestions.length + toCreate.filter(c => c.gdrId).length === 1 ? "" : "s"} suggested` : ""
  ].filter(Boolean);
  return {
    venue, sheet: sheet.getName(), fromMonth: fm, rowsRead: parsed.rows.length, months, notes: parsed.notes,
    rows: parsed.rows.filter(r => r.month >= fm), toCreate, toStamp, gdrSuggestions, logToCreate, logToUpdate, logToResolve, matched, settings: SETTINGS,
    sendEmail, emailSubject: `${code} booklet: ${subjectParts.join(", ") || "no changes"}`,
    emailHtml: emailHtml(code, toCreate, logToCreate.concat(logToUpdate), gdrSuggestions, osLink)
  };
}

// ── Parsing (same rules as index.html parseBooklet) ──
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
interface Header { m: number; y: number; hasYear: boolean; i: number; label: string; key: string; }

function monthHeader(text: string): { m: number; y: number; hasYear: boolean } | null {
  const t = String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!t) return null;
  let m = t.match(/^([a-z]+)\.?[\s\-\/']*(\d{2}|\d{4})?$/);
  if (m) {
    const word = m[1];
    const i = MONTH_NAMES.findIndex(n => word.length >= 3 && (n.indexOf(word) === 0 || (word === "sept" && n === "september")));
    if (i < 0) return null;
    if (!m[2]) return { m: i, y: 0, hasYear: false };
    return { m: i, y: m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]), hasYear: true };
  }
  m = t.match(/^\d{1,2}\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (m) {
    const mi = Number(m[1]) - 1;
    if (mi < 0 || mi > 11) return null;
    return { m: mi, y: m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]), hasYear: true };
  }
  return null;
}
// Headers without a year ("AUGUST") take it from their neighbours: forwards from the first header with
// a year, backwards before it. With none at all, the last header is placed no later than six months ahead.
function assignYears(headers: Header[]): void {
  if (!headers.length) return;
  let k = headers.findIndex(h => h.hasYear);
  if (k < 0) {
    const now = new Date();
    const limit = now.getFullYear() * 12 + now.getMonth() + 6;
    const last = headers[headers.length - 1];
    let y = now.getFullYear() + 1;
    while (y * 12 + last.m > limit) y--;
    last.y = y; last.hasYear = true; k = headers.length - 1;
  }
  for (let j = k + 1; j < headers.length; j++) { const h = headers[j], p = headers[j - 1]; if (!h.hasYear) { h.y = p.y + (h.m < p.m ? 1 : 0); h.hasYear = true; } }
  for (let j = k - 1; j >= 0; j--) { const h = headers[j], n = headers[j + 1]; if (!h.hasYear) { h.y = n.y - (h.m > n.m ? 1 : 0); h.hasYear = true; } }
}
const COLS: [string, RegExp][] = [["promotion", /^promotion/], ["appDescription", /^app\s*desc/], ["description", /^desc/], ["memberPrice", /^member\s*price/], ["regularPrice", /^regular\s*price|^rrp/], ["artwork", /^artwork/]];

function parseBooklet(rows: string[][], venue: string): { rows: BookletRow[]; notes: string[] } {
  const clean = (v: string | number | boolean) => String(v === null || v === undefined ? "" : v).replace(/ /g, " ").trim();
  const notes: string[] = [];
  const hi = rows.findIndex(r => (r || []).some(c => /^promotion\b/i.test(clean(c))));
  if (hi < 0) return { rows: [], notes: ["No PROMOTION header row found, so the sheet layout has changed. Nothing was compared."] };
  const col: { [k: string]: number } = {};
  (rows[hi] || []).forEach((c, i) => {
    const t = clean(c).toLowerCase();
    const hit = COLS.find(([k, re]) => col[k] === undefined && re.test(t));
    if (hit) col[hit[0]] = i;
  });
  const get = (r: string[], k: string) => col[k] === undefined ? "" : clean((r || [])[col[k]]);
  const dataCols = ["description", "appDescription", "memberPrice", "regularPrice", "artwork"];
  const headers: Header[] = [];
  rows.forEach((r, i) => {
    if (i === hi) return;
    const first = get(r, "promotion") || clean((r || []).find(c => clean(c) !== "") || "");
    if (!first || dataCols.some(k => get(r, k) !== "")) return;
    const h = monthHeader(first);
    if (h) headers.push({ m: h.m, y: h.y, hasYear: h.hasYear, i, label: first, key: "" });
  });
  assignYears(headers);
  const seen: { [key: string]: Header } = {};
  headers.forEach(h => {
    h.key = `${h.y}-${pad(h.m + 1)}`;
    if (seen[h.key]) notes.push(`"${h.label}" (row ${h.i + 1}) repeats ${monthLabel(h.key)} from row ${seen[h.key].i + 1}. Rows under it are counted in ${monthLabel(h.key)}: check the header.`);
    else seen[h.key] = h;
  });
  for (let j = 1; j < headers.length; j++) if (headers[j].key < headers[j - 1].key) notes.push(`"${headers[j].label}" (row ${headers[j].i + 1}) comes after ${monthLabel(headers[j - 1].key)}, so the months are out of order there.`);
  const out: BookletRow[] = [];
  let hp = -1, orphans = 0;
  rows.forEach((r, i) => {
    while (hp + 1 < headers.length && headers[hp + 1].i <= i) hp++;
    if (i === hi || (hp >= 0 && headers[hp].i === i)) return;
    const promotion = get(r, "promotion"), description = get(r, "description"), appDescription = get(r, "appDescription");
    if (!promotion && !description && !appDescription) return;
    if (/^example\b/i.test(promotion)) return;
    if (hp < 0) { orphans++; return; }
    const month = headers[hp].key, range = monthRange(month);
    const artwork = get(r, "artwork");
    const title = bookletTitle(promotion, description, appDescription);
    out.push({
      venue, month, monthStart: range.start, monthEnd: range.end, rowNumber: i + 1, promotion, title, description, appDescription,
      memberPrice: get(r, "memberPrice"), regularPrice: get(r, "regularPrice"), artwork, artworkProvided: artworkFlag(artwork),
      bookletKey: `${venue}|${month}|${slug(title)}`.slice(0, 250)
    });
  });
  if (orphans) notes.push(`${orphans} row${orphans === 1 ? "" : "s"} above the first month header ${orphans === 1 ? "was" : "were"} skipped.`);
  return { rows: out, notes };
}
function artworkFlag(v: string): string {
  const t = String(v || "").trim().toLowerCase();
  if (!t) return "";
  if (/^y(es)?\b/.test(t)) return "Yes";
  if (/^(no|not)\b/.test(t)) return "No";
  if (/^n\/?a$/.test(t)) return "N/A";
  return "";
}
// PROMOTION is often just a category ("Event", "BOM", "Winter Special from 18th May"); the name is then in DESCRIPTION.
const GENERIC = "event events promo promos promotion promotions bom wom food drink drinks special specials loaded deal deals group function functions offer offers giveaway competition sponsorship day winter summer spring autumn happy hour hours from the of month beer wine cocktail member members only and new".split(" ");
function isGeneric(s: string): boolean {
  const w = String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(x => x !== "");
  return !w.length || w.every(x => GENERIC.indexOf(x) >= 0 || MONTH_NAMES.some(n => n.indexOf(x) === 0 && x.length >= 3) || /^\d+(st|nd|rd|th)?$/.test(x));
}
// Notes to the Loaded team at the start of a cell, and links, aren't part of the name.
function stripInstruction(text: string): string {
  let t = String(text || "").trim();
  t = t.replace(/^add (the )?(event )?to (the )?app\b.*?\bplease\b\s*[-–:]?\s*/i, "").replace(/^add (the )?(event )?to (the )?app\b[^-–:]*[-–:]\s*/i, "");
  if (/^only to be displayed\b/i.test(t)) t = t.replace(/^(?:[^a-z\s]+\s+)+/, "").replace(/^in their app\s*/i, "");
  t = t.replace(/^please\s+(could\s+you\s+)?(upload|add)(\s+(this|it|to\s+the\s+app))*(\s+(asap|early|now))*\s*[-–:]?\s*/i, "");
  return t.replace(/\s*[-–]?\s*https?:\/\/\S+/g, "").trim();
}
function bookletTitle(promotion: string, description: string, appDescription: string): string {
  let t = isGeneric(promotion) ? (description || appDescription || promotion) : promotion;
  // A long note typed into PROMOTION ("XMAS EVE 2026 the event has just been launched, so…") with a short name in DESCRIPTION.
  const p = stripInstruction(promotion), d = stripInstruction(description);
  if (!isGeneric(promotion) && p.length > 45 && d && d.length < p.length && d.length <= 60) t = description;
  t = stripInstruction(t).split(/\n|;|\.\s|\s[-–]\s*please\b/i)[0].trim();
  if (t.length > 70) t = t.slice(0, 70).replace(/\s+\S*$/, "") + "…";
  return t || promotion || "Untitled";
}
// "$10.00" → [10]; "$11.50 / $16.50 / $47" → [11.5,16.5,47]; "FREE" → [0]; "Min spend", "TBC", "$10 off", "10%" → [].
function priceNums(v: string): number[] {
  const t = String(v || "").toLowerCase().replace(/(\d)\.\s+(\d)/g, "$1.$2");
  if (!t.trim() || /%|\boff\b/.test(t)) return [];
  if (/^\s*free\b/.test(t)) return [0];
  const re = /\$/.test(t) ? /\$\s*(\d+(?:\.\d+)?)/g : /(\d+(?:\.\d+)?)/g;
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) { const n = Number(m[1]); if (isFinite(n)) out.push(n); }
  return out;
}

// ── Matching (same rules as index.html bkScore / bkDiffs) ──
const STOP = "the a an of for and with on in at to our your my we us join enjoy members member loaded rewards month this every all is are be from by per pint pints only plus get grab it its".split(" ");
const SYN: { [w: string]: string } = { bom: "beer", wom: "wine", parmy: "parma", parmi: "parma", parmigiana: "parma", xmas: "christmas", nye: "new year" };
const MATCH_MIN = 0.6;
function tokens(s: string): string[] {
  const out: string[] = [];
  String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).forEach(w => {
    if (!w || STOP.indexOf(w) >= 0 || SETTINGS.stopWords.indexOf(w) >= 0 || /^\d/.test(w) || w.length < SETTINGS.minWordLength) return;
    (SYN[w] || w).split(" ").forEach(x => {
      const y = x.length > 3 ? x.replace(/s$/, "") : x;
      if (SETTINGS.stopWords.indexOf(y) < 0 && out.indexOf(y) < 0) out.push(y);
    });
  });
  return out;
}
function score(r: BookletRow, e: OsActivity): number {
  const a = tokens(r.title), b = tokens(e.title);
  if (!a.length || !b.length) return 0;
  const n = a.filter(x => b.indexOf(x) >= 0).length;
  if (!n) return 0;
  let s = n / Math.min(a.length, b.length);
  if (s < 0.6) {
    const d = tokens(`${r.promotion} ${r.description}`);
    const m = b.filter(x => d.indexOf(x) >= 0).length;
    s = Math.max(s, 0.9 * m / b.length);
  }
  return s;
}
// Key words shared by the booklet row (title and description) and an activity's title: the GDR flow's rule.
function sharedWords(r: BookletRow, e: OsActivity): number {
  const a = tokens(`${r.title} ${r.promotion} ${r.description}`), b = tokens(e.title);
  return b.filter(x => a.indexOf(x) >= 0).length;
}
function normText(s: string): string { return String(s || "").toLowerCase().replace(/[^a-z0-9$]+/g, " ").trim(); }
function similar(a: string, b: string): boolean {
  const x = normText(a), y = normText(b);
  if (!x || !y) return false;
  if (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
  const A = tokens(a), B = tokens(b);
  if (!A.length || !B.length) return false;
  return A.filter(t => B.indexOf(t) >= 0).length / Math.max(A.length, B.length) >= 0.5;
}
function money(n: number): string { return n ? `$${n.toFixed(2)}` : "none"; }
function diffs(r: BookletRow, e: OsActivity): Diff[] {
  const d: Diff[] = [];
  const price = (field: string, text: string, osVal: number, column: string) => {
    const nums = priceNums(text);
    if (!nums.length) return;
    if (osVal && nums.some(n => Math.abs(n - osVal) < 0.005)) return;
    if (!osVal && nums.indexOf(0) >= 0) return;
    d.push({ field, booklet: text, os: money(osVal), updateColumn: nums.length === 1 ? column : "", updateValue: nums.length === 1 ? String(nums[0]) : "", why: nums.length === 1 ? "" : "Several prices in the booklet, so update this one by hand." });
  };
  price("Member price", r.memberPrice, e.loadedBasePrice, "LoadedBasePrice");
  price("Regular price", r.regularPrice, e.regularPrice, "RegularPrice");
  if (r.appDescription && !similar(r.appDescription, e.appDescription)) d.push({ field: "App description", booklet: r.appDescription, os: e.appDescription || "none", updateColumn: "AppDescription", updateValue: r.appDescription, why: "" });
  const osDesc = e.longDescription || e.description || "";
  if (r.description && !similar(r.description, osDesc)) d.push({ field: "Description", booklet: r.description, os: osDesc || "none", updateColumn: "LongDescription", updateValue: r.description, why: "" });
  if (!e.loadedRewards) d.push({ field: "Loaded Rewards", booklet: "In the Loaded booklet", os: "Not marked Loaded Rewards", updateColumn: "LoadedRewards", updateValue: "true", why: "" });
  // Activities the flow created from the booklet carry the artwork note in their source line, so they are not flagged again.
  if (r.artworkProvided === "Yes" && !e.hasArtwork && !e.bookletKey) d.push({ field: "Artwork", booklet: `Provided in the Loaded folder (${r.artwork})`, os: "No artwork on the activity", updateColumn: "", updateValue: "", why: "Add the artwork on the activity itself." });
  return d;
}
function activityShape(r: BookletRow): { type: string; group: string; subtype: string } {
  const t = `${r.promotion} ${r.title}`.toLowerCase();
  if (/\bbom\b|beer of the month/.test(t)) return { type: "Promotion / Offer", group: "Food & Beverage", subtype: "Beer of the Month" };
  if (/\bwom\b|wine of the month/.test(t)) return { type: "Promotion / Offer", group: "Food & Beverage", subtype: "Wine of the Month" };
  if (/\bevent|club\b|night|party|ticket|trivia|cup\b|eve\b|kids/.test(t)) return { type: "Event", group: "Events & Entertainment", subtype: /ticket|\+\s*bf/i.test(`${r.description} ${r.memberPrice}`) ? "Ticketed Event" : "Free Event" };
  if (/happy hour/.test(t)) return { type: "Promotion / Offer", group: "Promotions & Offers", subtype: "Happy Hour" };
  return { type: "Promotion / Offer", group: "Promotions & Offers", subtype: "Member Exclusive" };
}
// Job Folder name, the same as the OS's Create folder button (index.html suggestedJobFolderName):
// <VENUECODE>_<MMM><YY>_<TITLE> in capitals, spaces as "_", without " * : < > ? / \ |. SEP, not SEPT.
const FOLDER_CODES: { [venue: string]: string } = {
  "The Left Bank": "LB", "The Ravenswood": "RAV", "Whitfords Brewing Co": "WBC", "Hotel Darwin": "HD", "Mustang Bar": "MB",
  "Beerland Brewing": "BL", "Loaded Rewards": "Loaded Rewards", "All Venues": "All Venues"
};
const MONTHS_UPPER = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
function sanitizeFolderName(str: string): string { return String(str || "").replace(/["*:<>?/\\|]/g, "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, ""); }
function jobFolderName(venue: string, start: string, title: string): string {
  const code = FOLDER_CODES[venue] || "MISC";
  const m = /^(\d{4})-(\d{2})/.exec(start || "");
  const monthYear = m ? MONTHS_UPPER[Number(m[2]) - 1] + m[1].slice(2) : "";
  const titlePart = sanitizeFolderName(title).toUpperCase().replace(/\s+/g, "_");
  return [code, monthYear, titlePart].filter(x => x !== "").join("_");
}
const JOB_FOLDER_BASE = "https://marlingroupaus.sharepoint.com/sites/MarlinHospitalityMarketing/Shared%20Documents/00.%20Marketing%20OS%20Files/00.%20Marketing%20Activities/";
function createItem(r: BookletRow, code: string): CreateItem {
  const shape = activityShape(r);
  const mp = priceNums(r.memberPrice), rp = priceNums(r.regularPrice);
  const sourceNote = `Source: Venue Activation Booklet (${code}, ${monthLabel(r.month)}, row ${r.rowNumber})${r.artwork ? `. Artwork in the Loaded folder: ${r.artwork}` : ""}`;
  return {
    bookletKey: r.bookletKey, title: r.title, venue: r.venue, month: r.month, monthStart: r.monthStart, monthEnd: r.monthEnd, rowNumber: r.rowNumber,
    promotion: r.promotion, description: r.description, appDescription: r.appDescription,
    memberPriceText: r.memberPrice, regularPriceText: r.regularPrice,
    memberPriceNumber: mp.length === 1 ? String(mp[0]) : "", regularPriceNumber: rp.length === 1 ? String(rp[0]) : "",
    artworkProvided: r.artworkProvided, activityType: shape.type, activityGroup: shape.group, activitySubtype: shape.subtype,
    gdrId: "", gdrNumber: "",
    jobFolderName: jobFolderName(r.venue, r.monthStart, r.title),
    jobFolderUrl: JOB_FOLDER_BASE + encodeURIComponent(jobFolderName(r.venue, r.monthStart, r.title)),
    folderDiffKey: `${code}|folder|${slug(r.title)}|${r.month}`.slice(0, 250),
    folderNote: `The flow couldn't create the Job Folder "${jobFolderName(r.venue, r.monthStart, r.title)}". A folder with that name may already exist. Open the activity and use Link folder or Create folder.`,
    sourceNote, descriptionWithSource: [r.description, (mp.length > 1 || rp.length > 1) ? `Prices in the booklet: member ${r.memberPrice || "—"}, regular ${r.regularPrice || "—"}` : "", sourceNote].filter(Boolean).join("\n\n")
  };
}
function logItem(diffKey: string, kind: string, venue: string, month: string, title: string, field: string, bookletValue: string, osValue: string, activityId: string, rowNumber: string, updateColumn: string, updateValue: string): LogItem {
  return { id: "", diffKey: diffKey.slice(0, 250), kind, venue, month, title, field, bookletValue, osValue, activityId, rowNumber, updateColumn, updateValue, status: "Open" };
}

// ── Reading what the flow passes in ──
function fieldText(v: SpField): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return String(v.Value || v.Url || "");
  return String(v);
}
function fieldNum(v: SpField): number { const n = Number(fieldText(v)); return isFinite(n) ? n : 0; }
function fieldBool(v: SpField): boolean { const t = fieldText(v).toLowerCase(); return t === "true" || t === "yes" || t === "1"; }
function stripHtml(s: string): string { return s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
function parseOsActivities(json: string): OsActivity[] {
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  return (items || []).map(f => ({
    id: fieldText(f["ID"] || f["Id"] || f["id"]), title: fieldText(f["Title"]),
    start: fieldText(f["Start"]).slice(0, 10), end: fieldText(f["End"]).slice(0, 10),
    stage: fieldText(f["WorkflowStage"]), status: fieldText(f["Status"]), loadedRewards: fieldBool(f["LoadedRewards"]),
    loadedBasePrice: fieldNum(f["LoadedBasePrice"]), regularPrice: fieldNum(f["RegularPrice"]),
    appDescription: stripHtml(fieldText(f["AppDescription"])), longDescription: stripHtml(fieldText(f["LongDescription"])),
    description: stripHtml(fieldText(f["Description"])),
    hasArtwork: !!(fieldText(f["EventImageUrl"]) || fieldText(f["Artwork_x0020_File"]) || fieldText(f["ArtworkFile"])),
    bookletKey: fieldText(f["BookletKey"]),
    // Created from a Jotform GDR (JOB TICKET's Flow A): dated on the artwork deadline, so matched with a date window.
    fromGdr: !!fieldText(f["JotformSubmissionId"]) || /GDR #/.test(fieldText(f["Description"]))
  }));
}
function parseLog(json: string): LogItem[] {
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  return (items || []).map(f => ({
    id: fieldText(f["ID"] || f["Id"] || f["id"]), diffKey: fieldText(f["DiffKey"]), kind: fieldText(f["Kind"]), venue: fieldText(f["Venue"]),
    month: fieldText(f["Month"]), title: fieldText(f["Title"]), field: fieldText(f["Field"]), bookletValue: fieldText(f["BookletValue"]),
    osValue: fieldText(f["OSValue"]), activityId: fieldText(f["ActivityId"]), rowNumber: fieldText(f["RowNumber"]),
    updateColumn: fieldText(f["UpdateColumn"]), updateValue: fieldText(f["UpdateValue"]), status: fieldText(f["Status"]) || "Open"
  }));
}
// Lookup columns arrive from "Get items" as {Id, Value}, or as <Name>Id / <Name>#Id.
function lookupId(f: SpItem, name: string): string {
  const v = f[name];
  if (v && typeof v === "object") { const o = v as SpChoice & { Id?: number }; if (o.Id) return String(o.Id); }
  return fieldText(f[name + "Id"] || f[name + "#Id"] || f[name + "LookupId"]);
}
function parseGdrs(json: string): Gdr[] {
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  return (items || []).map(f => ({
    id: fieldText(f["ID"] || f["Id"] || f["id"]), gdrNumber: fieldText(f["GdrNumber"]), title: fieldText(f["Title"]), venue: fieldText(f["Venue"]),
    status: fieldText(f["Status"]) || "New", activityId: lookupId(f, "Activity"), suggestedId: lookupId(f, "SuggestedActivity"),
    dates: ["FirstDraftDue", "FinalVersionDue", "ExpectedDelivery"].map(k => fieldText(f[k]).slice(0, 10)).filter(d => d !== "")
  }));
}
function parseSettings(json: string): Settings {
  const out: Settings = { minWordLength: 3, stopWords: [], dateWindowDays: 14 };
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  (items || []).forEach(f => {
    const key = fieldText(f["Title"]), val = fieldText(f["Value"]).trim();
    if (key === "Match_MinWordLength" && Number(val) > 0) out.minWordLength = Number(val);
    if (key === "Match_DateWindowDays" && Number(val) >= 0 && val !== "") out.dateWindowDays = Number(val);
    if (key === "Match_StopWords") {
      try { const a = JSON.parse(val) as string[]; if (Array.isArray(a)) out.stopWords = a.map(w => String(w).toLowerCase().trim()).filter(w => w !== ""); }
      catch (e) { out.stopWords = val.split(/[,\n]/).map(w => w.toLowerCase().trim()).filter(w => w !== ""); }
    }
  });
  return out;
}
function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function isArchived(e: OsActivity): boolean {
  return ["Cancelled", "Archive", "Archived"].indexOf(e.status) >= 0 || ["Done", "Cancelled"].indexOf(e.stage) >= 0;
}

// ── Small helpers ──
function pad(n: number): string { return (n < 10 ? "0" : "") + n; }
function thisMonth(): string { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function monthRange(key: string): { start: string; end: string } {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${key}-01`, end: `${key}-${pad(last)}` };
}
function monthLabel(key: string): string {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}
function slug(s: string): string { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120); }
function uniq(a: string[]): string[] { return a.filter((x, i) => a.indexOf(x) === i); }
function esc(s: string): string { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function emptyResult(venue: string, fromMonth: string, notes: string[]): BookletResult {
  return { venue, sheet: "", fromMonth, rowsRead: 0, months: [], notes, rows: [], toCreate: [], toStamp: [], gdrSuggestions: [], logToCreate: [], logToUpdate: [], logToResolve: [], matched: 0, settings: SETTINGS, sendEmail: false, emailSubject: "", emailHtml: "" };
}
function emailHtml(code: string, created: CreateItem[], review: LogItem[], gdrSuggestions: GdrSuggestion[], osLink: string): string {
  const link = osLink ? `${osLink}${osLink.indexOf("?") >= 0 ? "&" : "?"}panel=loaded&tab=booklets` : "";
  const li = (s: string) => `<li>${s}</li>`;
  return [
    `<p>The ${esc(code)} Venue Activation Booklet was checked against the OS.</p>`,
    created.length ? `<p><strong>${created.length} new ${created.length === 1 ? "activity" : "activities"} added to Submissions</strong> (stage Intake, tagged "From booklet"):</p><ul>${created.map(c => li(`${esc(c.title)} · ${monthLabel(c.month)} · row ${c.rowNumber}${c.gdrNumber ? ` · GDR #${esc(c.gdrNumber)} suggested for it` : ""}`)).join("")}</ul>` : "",
    gdrSuggestions.length ? `<p><strong>Design requests suggested for existing activities</strong> (confirm in Submissions; nothing is linked until you do):</p><ul>${gdrSuggestions.map(g => li(`GDR #${esc(g.gdrNumber)} ${esc(g.gdrTitle)} → A-${esc(g.activityId)} ${esc(g.activityTitle)}`)).join("")}</ul>` : "",
    review.length ? `<p><strong>${review.length} ${review.length === 1 ? "item" : "items"} to review</strong> (nothing in the OS was changed):</p><ul>${review.map(r => li(`${esc(r.kind)}: ${esc(r.title)}${r.field ? " · " + esc(r.field) : ""}${r.month ? " · " + monthLabel(r.month) : ""}`)).join("")}</ul>` : "",
    link ? `<p><a href="${link}">Open Booklet check in the OS</a></p>` : "",
    `<p style="color:#666">The booklet itself is never changed.</p>`
  ].join("");
}
```
