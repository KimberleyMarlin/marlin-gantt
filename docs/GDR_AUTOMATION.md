# GDR automation: Jotform email → Design Request → activity → Luca's artwork filed

Updated 30 Nov 2026. This uses **Power Automate with standard connectors only** (Office 365 Outlook, SharePoint, Content Conversion), so there's no premium licence, no admin consent and no Claude usage. You set it up once by clicking through Power Automate. Every formula below is ready to copy and paste, and was tested on a sample Jotform email before being written here.

## What it does

1. **A venue manager submits the GDR Jotform.** Jotform emails you the response from `noreply@formresponse.com`, with a subject starting `GDR -`.
2. **Flow A** reads the email and logs it in a new SharePoint list, **Design Requests**: one row per GDR, keyed on the GDR number (the Jotform submission ID). If that GDR is already logged, it updates the row instead. It never duplicates.
3. **Flow A looks for an activity this GDR probably belongs to.** That's an open activity at the same venue whose title shares a key word with the GDR, or whose dates are within 14 days of a GDR deadline.
   - **If it finds one,** it only **suggests** it: the GDR's status becomes **Suggested**. It does **not** create an activity, and it **never links automatically**. You decide (see "Linking & merging").
   - **If it finds none,** it creates a new activity in **Submissions** and links the GDR to it: the status becomes **Linked**.
4. **You approve the activity in the OS as usual.** Job tickets are created, and the Job Folder flow makes its folder.
5. **Luca replies with the artwork attached.** **Flow B** finds the GDR from the quoted Jotform email in his reply, then saves the files into the linked activity's Job Folder, in a subfolder called **GDR <number>**. It sets the GDR to **Artwork received**, marks the activity **Artwork received**, and posts a note on it.
6. **The Catch-up flow** processes older GDR emails from a date you choose. It's safe to run more than once, because it skips GDRs that are already logged.

## What you need before you start

Tick these off first. Setting up the flows takes about an hour.

- [ ] **Your Marlin Microsoft 365 account.** You'll build the flows at **make.powerautomate.com**. A normal business licence is enough: everything here uses standard connectors.
- [ ] **Edit access to the Marketing SharePoint site.** That's the Activities list, Activity Comments, Documents and the new Design Requests list. You already have this if you can edit activities in the OS.
- [ ] **Create the Design Requests list:** OS → **Admin & Schema** → **Design Requests list (GDRs)** → **Create the Design Requests list**. It should then say "✓ Ready".
- [ ] **Create the OS Settings list:** OS → **Admin & Schema** → **OS Settings list** → **Create the OS Settings list**. This holds the shared matching rules.
- [ ] **Create the Jotform Submission ID column on Activities:** OS → **Admin & Schema** → **Proposed SharePoint columns** → **Add missing**. Check that **Jotform Submission ID** is in the list it shows.
- [ ] **Create a GDR Inbox folder.** In SharePoint, go to **Documents → 00. Marketing OS Files → + New → Folder** and name it `GDR Inbox`. Anything that can't be matched lands here, so nothing is lost.
- [ ] **Luca's exact email address.** Open one of his emails and copy the sender address. The guide shows `LUCA_EMAIL_HERE` wherever you need it.
- [ ] **One GDR email from Jotform in your inbox to check against.**
  - **Check the sender:** it's from `noreply@formresponse.com`, and the subject starts `GDR -`.
  - **Check the edit link:** it has an **Edit this submission** link. If not, add the **Edit Link** in Jotform under **Settings → Emails → Notification → Edit Email**.
  - **Check the code:** in Outlook on the web, select **… → View → View message source** and search for `id="value_5"`. If it's there, the cell numbers below are right.
- [ ] **A second person to co-own the flows,** so they keep running if your account changes.
- [ ] **The meaning of venue codes RC and BV.** They're placeholders until confirmed. GDRs with those codes arrive with a warning until you fill them in.

## What the OS does with it

| Feature | Where |
|---|---|
| **A-1234** reference on every activity, plus **GDR #<number>** where it came from Jotform | Activity header, Submissions and Pipeline cards, Queues. Search finds `A-1234`, `GDR #…` or a bare GDR number. |
| **Design Requests list setup** | **Admin & Schema → Design Requests list (GDRs)**: creates the list, or adds missing columns, in one click |
| **✉ Request artwork**, **Artwork received**, Go Live artwork check | As before: activity Design section and Queues |
| **Design requests in Submissions** | A **Design requests** section at the top of Submissions lists New, Suggested and unlinked GDRs. Each has **Link** (accept the suggestion), **Keep separate** (make a new activity for it) and **Link to another…** (pick an activity, nearby ones at the same venue first). Approvers only. |
| **GDRs on each activity** | The activity page lists its linked GDRs (number, requester, deadlines, status), and its header shows all its GDR numbers |
| **Design deadline** | When you approve, the design job ticket's due date defaults to the **earliest Final Version** date across the activity's GDRs. ✉ Request artwork lists every linked GDR with its dates. |
| **⇢ Merge into…** | On an activity page (approvers): moves its GDRs, notes, job tickets and Job Folder files into another activity, then archives it. See "Linking & merging". |

## Names to use

| What | Value |
|---|---|
| SharePoint site | `https://marlingroupaus.sharepoint.com/sites/MarlinHospitalityMarketing` |
| Activities list | `Marketing & Activations 2026` |
| Design Requests list | `Design Requests` |
| OS Settings list (shared matching rules) | `OS Settings`: columns `Title` (the setting's name), `Value`, `Notes` |
| Comments list | `Activity Comments` |
| Job Folders live in | `/Shared Documents/00. Marketing OS Files/00. Marketing Activities/` |
| GDR Inbox | `/Shared Documents/00. Marketing OS Files/GDR Inbox/` |

**Design Requests columns (internal names):**

| Column | Internal name | Type |
|---|---|---|
| Title | `Title` | Text: the GDR's project title |
| GDR Number | `GdrNumber` | Text, **unique**: the Jotform submission ID |
| Venue | `Venue` | Choice: same choices as Activities |
| Venue Code | `VenueCode` | Text: the code the form sent, e.g. WBC |
| Requester Name / Email | `RequesterName`, `RequesterEmail` | Text |
| Details, Content | `Details`, `Content` | Multi-line text |
| First Draft Due, Final Version Due, Expected Delivery | `FirstDraftDue`, `FinalVersionDue`, `ExpectedDelivery` | Date |
| Received Date | `ReceivedDate` | Date and time |
| Activity | `Activity` | Lookup to Activities: the **linked** activity |
| Suggested Activity | `SuggestedActivity` | Lookup to Activities: a **suggested** match, waiting for you |
| Status | `Status` | Choice: New, Suggested, Linked, In design, Artwork received, Closed |

**Activities columns used:** `Title`, `Venue`, `Start`, `End`, `ActivityType`, `WorkflowStage` (`Intake` shows as Submissions), `Status`, `ActivityGroup`, `ActivitySubtype`, `Description`, `JotformSubmissionId`, `JobFolderURL`, `LinkedArtworkFolderURL`, and `BookletKey` (set on activities made or matched by the Venue Activation Booklet check).

**Jotform cells in the email:**

| Field | Cell |
|---|---|
| Venue (code) | `value_5` |
| Project Title | `value_6` |
| Person Requesting | `value_55` |
| Requester email | `value_4` |
| Details | `value_8` |
| Content | `value_9` |
| First Draft (dd-MM-yyyy) | `value_14` |
| Final Version (dd-MM-yyyy) | `value_15` |
| Expected Delivery (dd-MM-yyyy) | `value_48` |

## How to do the things you'll repeat

- **Add a Compose and paste a formula.**
  1. Select **+** under the previous step and choose **Compose** (Data Operation).
  2. **Rename it** to the exact name given, **with underscores**: select its title, or **… → Rename**. The formulas find each other by name, so the name must match exactly.
  3. Select inside **Inputs**, select the **fx** icon (Insert expression), paste the formula, and select **Add**.
- **Paste plain text** (the settings lists): select inside **Inputs** and paste directly, **without** using fx.
- **Filter array** (Data Operation):
  1. Set **From** with **fx** as given.
  2. Select **Edit in advanced mode** (or **Advanced mode**) and paste the condition that starts with `@`.
- **Use an earlier step's value:** the **lightning-bolt** icon (Dynamic content), or **fx** with e.g. `outputs('Venue')`.
- **Copy a block of steps to another flow** (used for the Catch-up flow). On the **Scope** step, select **…**, then:
  - **Classic designer:** **Copy to my clipboard**. In the other flow, select **+ → My clipboard**.
  - **New designer:** **Copy action**. In the other flow, select **+ → Paste an action**.

---

## Flow A: "GDR email → Design Request"

### A1. Start the flow

1. Go to **make.powerautomate.com**, select **+ Create**, then **Automated cloud flow**.
2. Name it `GDR email → Design Request`. Search for the trigger **When a new email arrives (V3)** (Office 365 Outlook), and select **Create**.
3. Open the trigger and select **Show all** (or **Advanced parameters**). Set:
   - **Folder:** `Inbox`
   - **From:** `noreply@formresponse.com`
   - **Subject Filter:** `GDR -`
   - **Include Attachments:** `No`

### A2. Settings

**The matching rules live in the shared OS Settings list,** so the GDR flow and the Venue Activation Booklet check always follow the same rules:
- `Match_StopWords`: words that never count as a key word
- `Match_MinWordLength`: default 3
- `Match_DateWindowDays`: default 14

Create the list in the OS under **Admin & Schema → OS Settings list → Create**. To change a rule, edit its **Value** in that SharePoint list; nothing in either flow needs rebuilding. If a row is missing, the defaults below are used.

4. **Read the shared settings.**
   1. Add **Get items** (SharePoint) and rename it `OS_Settings`. **List Name:** `OS Settings`. **Top Count:** `50`.
   2. Add **Select** (Data Operation) and rename it `Settings_pairs`. **From:** **fx** `body('OS_Settings')?['value']`. Select **Switch Map to text mode** (the small **T** icon) and paste with **fx**:

    ```
    concat('"', item()?['Title'], '":', item()?['Value'])
    ```

    *What it does:* Turns each OS Settings row into a "key":value pair.

   3. Add a **Compose** named `Settings_map`.

    ```
    json(concat('{', join(body('Settings_pairs'), ','), '}'))
    ```

    *What it does:* Joins the pairs into one settings object.

   4. Add a **Compose** named `Settings_StopWords`.

    ```
    coalesce(outputs('Settings_map')?['Match_StopWords'], json('["the", "and", "for", "with", "new", "night", "nights", "special", "specials", "promo", "promotion", "event", "events", "sunday", "sundays", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "week", "weekly", "month", "monthly", "menu", "poster", "posters", "social", "post", "posts", "artwork", "design", "venue", "bar"]'))
    ```

    *What it does:* The stop words from OS Settings, or the built-in list if that row is missing.

5. Add a **Compose** named `Settings_MinWordLength`.

    ```
    coalesce(outputs('Settings_map')?['Match_MinWordLength'], 3)
    ```

    *What it does:* The minimum word length from OS Settings, or 3.

6. Add a **Compose** named `Settings_DateWindowDays`.

    ```
    coalesce(outputs('Settings_map')?['Match_DateWindowDays'], 14)
    ```

    *What it does:* The date window from OS Settings, or 14 days.


**The venue codes stay in this flow** (only GDRs use them). Add each of these as a **Compose** with the exact name, and **paste as plain text**.

7. `VenueMap`: the code the form sends → the exact OS venue. **To add a code,** add one line like `"XYZ": "Exact Venue Name",`, spelt exactly like the SharePoint Venue choice. `""` means "no venue" (the request arrives with a warning).

    ```json
    {
      "TLB": "The Left Bank", "NBC": "", "WBC": "Whitfords Brewing Co", "HD": "Hotel Darwin", "RH": "The Ravenswood", "MUS": "Mustang Bar", "BB": "Beerland Brewing", "HME": "All Venues", "RC": "", "BV": ""
    }
    ```

    - **NBC:** Northbridge Brewing Co is no longer a Marlin venue, so NBC gives no venue and a warning (see VenueNotes).
    - **HME:** Hospitality Management Enterprises is filed under **All Venues**, with a note.
    - **RC and BV:** placeholders until their meanings are confirmed.

8. `VenueNotes`: an extra note for particular codes, shown at the top of the activity's description.

    ```json
    {
      "NBC": "⚠ Venue code 'NBC' (Northbridge Brewing Co) is no longer a Marlin venue, check this request.", "HME": "Requested by HME (Hospitality Management Enterprises), filed under All Venues."
    }
    ```

    Also add a **Compose** named `FolderVenueCodes`, pasted as plain text. These are the venue codes the OS uses in **Job Folder names**, which differ from the form's codes:

    ```json
    {
      "The Left Bank": "LB", "The Ravenswood": "RAV", "Whitfords Brewing Co": "WBC", "Hotel Darwin": "HD", "Mustang Bar": "MB", "Beerland Brewing": "BL", "Loaded Rewards": "Loaded Rewards", "All Venues": "All Venues"
    }
    ```

### A3. The email

9. Add a **Compose** named `Body`. With **fx**, paste:

    ```
    triggerOutputs()?['body/body']
    ```

10. Add a **Compose** named `Received`. With **fx**, paste:

    ```
    triggerOutputs()?['body/receivedDateTime']
    ```

### A4. The core steps (inside one Scope)

Everything from here sits inside a **Scope**, so the Catch-up flow can reuse it by copying.

11. Add **Scope** (Control) and rename it `GDR_core`. **Put all of steps 12–41 inside it.**
12. Add a **Compose** named `Submission_ID`.

    ```
    if(contains(outputs('Body'),'jotform.com%2Fedit%2F'), first(split(last(split(outputs('Body'),'jotform.com%2Fedit%2F')),'%3F')), if(contains(outputs('Body'),'jotform.com/edit/'), first(split(first(split(last(split(outputs('Body'),'jotform.com/edit/')),'?')),'"')), ''))
    ```

    *What it does:* Finds the number in the "Edit this submission" link (works whether Outlook has wrapped the link in SafeLinks or not).

13. Add a **Condition**: **fx** `empty(outputs('Submission_ID'))` **is equal to** **fx** `false`. Put **steps 14–41 in "True"**. "False" stays empty: an email without an edit link is ignored.
14. Add a **Compose** named `Venue_code`.

    ```
    if(contains(outputs('Body'),'id="value_5"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_5"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Venue cell (value_5): the short code the form sends, e.g. WBC. Blank if the field is missing.

15. Add a **Compose** named `Project_Title`.

    ```
    if(contains(outputs('Body'),'id="value_6"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_6"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Project Title cell (value_6).

16. Add a **Compose** named `Requester`.

    ```
    if(contains(outputs('Body'),'id="value_55"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_55"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Person Requesting cell (value_55).

17. Add a **Compose** named `Requester_Email`.

    ```
    if(contains(outputs('Body'),'id="value_4"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_4"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Email cell (value_4).

18. Add a **Compose** named `Details_HTML`.

    ```
    if(contains(outputs('Body'),'id="value_8"'), substring(first(split(last(split(outputs('Body'),'id="value_8"')),'</td>')), add(indexOf(first(split(last(split(outputs('Body'),'id="value_8"')),'</td>')),'>'),1)), '')
    ```

    *What it does:* The whole Details cell (value_8), still with its line breaks, ready for the Html to text step.

19. Add **Html to text** (Content Conversion) and rename it `Details_as_text`. **Content:** **fx** `concat(' ', outputs('Details_HTML'))`
20. Add a **Compose** named `Content_HTML`.

    ```
    if(contains(outputs('Body'),'id="value_9"'), substring(first(split(last(split(outputs('Body'),'id="value_9"')),'</td>')), add(indexOf(first(split(last(split(outputs('Body'),'id="value_9"')),'</td>')),'>'),1)), '')
    ```

    *What it does:* The whole Content cell (value_9), ready for the Html to text step.

21. Add **Html to text** and rename it `Content_as_text`. **Content:** **fx** `concat(' ', outputs('Content_HTML'))`
22. Add a **Compose** named `First_Draft_raw`.

    ```
    if(contains(outputs('Body'),'id="value_14"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_14"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The First Draft date (value_14), as written, e.g. 01-12-2026.

23. Add a **Compose** named `Final_Version_raw`.

    ```
    if(contains(outputs('Body'),'id="value_15"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_15"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Final Version date (value_15).

24. Add a **Compose** named `Expected_Delivery_raw`.

    ```
    if(contains(outputs('Body'),'id="value_48"'), trim(replace(replace(replace(replace(last(split(first(split(last(split(outputs('Body'),'id="value_48"')),'</')),'>')),'&amp;','&'),'&nbsp;',' '),'&#039;',''''),'&#39;','''')), '')
    ```

    *What it does:* The Expected Delivery date (value_48).

25. Add a **Compose** named `First_Draft_date`.

    ```
    if(equals(length(split(first(split(trim(outputs('First_Draft_raw')),' ')),'-')),3), concat(split(first(split(trim(outputs('First_Draft_raw')),' ')),'-')[2],'-',split(first(split(trim(outputs('First_Draft_raw')),' ')),'-')[1],'-',split(first(split(trim(outputs('First_Draft_raw')),' ')),'-')[0]), null)
    ```

    *What it does:* Turns 01-12-2026 into 2026-12-01 for SharePoint. Blank stays blank.

26. Add a **Compose** named `Final_Version_date`.

    ```
    if(equals(length(split(first(split(trim(outputs('Final_Version_raw')),' ')),'-')),3), concat(split(first(split(trim(outputs('Final_Version_raw')),' ')),'-')[2],'-',split(first(split(trim(outputs('Final_Version_raw')),' ')),'-')[1],'-',split(first(split(trim(outputs('Final_Version_raw')),' ')),'-')[0]), null)
    ```

    *What it does:* Same for Final Version.

27. Add a **Compose** named `Expected_Delivery_date`.

    ```
    if(equals(length(split(first(split(trim(outputs('Expected_Delivery_raw')),' ')),'-')),3), concat(split(first(split(trim(outputs('Expected_Delivery_raw')),' ')),'-')[2],'-',split(first(split(trim(outputs('Expected_Delivery_raw')),' ')),'-')[1],'-',split(first(split(trim(outputs('Expected_Delivery_raw')),' ')),'-')[0]), null)
    ```

    *What it does:* Same for Expected Delivery.

28. Add a **Compose** named `Start_date`.

    ```
    if(empty(outputs('Expected_Delivery_date')), formatDateTime(addDays(utcNow(),14),'yyyy-MM-dd'), outputs('Expected_Delivery_date'))
    ```

    *What it does:* The activity's Start date (the OS needs one). Uses Expected Delivery, or two weeks from today if the form left it blank. Kim corrects it in triage.

29. Add a **Compose** named `Venue`.

    ```
    coalesce(outputs('VenueMap')?[toUpper(trim(outputs('Venue_code')))], '')
    ```

    *What it does:* Looks the code up in VenueMap and gives the exact SharePoint Venue choice, or blank if the code isn't in the list.

30. Add a **Compose** named `Venue_flag`.

    ```
    coalesce(outputs('VenueNotes')?[toUpper(trim(outputs('Venue_code')))], if(empty(outputs('Venue')), concat('⚠ Venue code ''', trim(outputs('Venue_code')), ''' not recognised, set the venue.'), ''))
    ```

    *What it does:* A note for the top of the description: the special note for that code if there is one (e.g. NBC, HME), a warning if the code wasn't recognised, otherwise nothing.

31. Add a **Compose** named `Description`.

    ```
    concat(if(empty(outputs('Venue_flag')), '', concat(outputs('Venue_flag'), decodeUriComponent('%0A%0A'))), body('Details_as_text'), decodeUriComponent('%0A%0A'), body('Content_as_text'), decodeUriComponent('%0A%0A'), 'Venue code on form: ', outputs('Venue_code'), decodeUriComponent('%0A'), 'First draft: ', outputs('First_Draft_raw'), ' · Final version: ', outputs('Final_Version_raw'), ' · Expected delivery: ', outputs('Expected_Delivery_raw'), decodeUriComponent('%0A'), 'GDR #', outputs('Submission_ID'), decodeUriComponent('%0A%0A'), 'Submitted by: ', outputs('Requester'), decodeUriComponent('%20%28'), outputs('Requester_Email'), decodeUriComponent('%29'))
    ```

    *What it does:* The activity description: any venue note, the details and content, the original dates, the GDR number, and a last "Submitted by:" line so the OS shows the requester.


**Is this GDR already logged?**

32. Add **Get items** (SharePoint) and rename it `Existing_GDR`.
    - **Site Address:** as above
    - **List Name:** `Design Requests`
    - **Filter Query:** type `GdrNumber eq '`, then **fx** `outputs('Submission_ID')`, then type `'`
    - **Top Count:** `1`
33. Add a **Condition**: **fx** `length(body('Existing_GDR')?['value'])` **is greater than** `0`.
    - **In "True" (already logged), just update it.** Add **Update item**:
      - **List:** `Design Requests`
      - **Id:** **fx** `first(body('Existing_GDR')?['value'])?['ID']`
      - **Title:** **fx** `outputs('Project_Title')`
      - **Details:** **fx** `body('Details_as_text')`
      - **Content:** **fx** `body('Content_as_text')`
      - **FirstDraftDue / FinalVersionDue / ExpectedDelivery:** **fx** `outputs('First_Draft_date')` / `outputs('Final_Version_date')` / `outputs('Expected_Delivery_date')`
      - Leave **Activity**, **Suggested Activity** and **Status** blank, so they stay as they are.
    - **In "False" (new GDR), continue with steps 34–41.**

**Log it and look for a match** (all in the "False" branch of step 33):

34. Add **Create item**, rename it `New_GDR`, with **List** `Design Requests`.
    - **Title:** **fx** `outputs('Project_Title')`
    - **GdrNumber:** **fx** `outputs('Submission_ID')`
    - **Venue Value:** **fx** `outputs('Venue')`. Choose **Enter custom value** first if it's a dropdown.
    - **VenueCode:** **fx** `outputs('Venue_code')`
    - **RequesterName:** **fx** `outputs('Requester')`
    - **RequesterEmail:** **fx** `outputs('Requester_Email')`
    - **Details:** **fx** `body('Details_as_text')`
    - **Content:** **fx** `body('Content_as_text')`
    - **FirstDraftDue / FinalVersionDue / ExpectedDelivery:** as in step 33
    - **ReceivedDate:** **fx** `outputs('Received')`
    - **Status Value:** `New`
35. Add **Get items**, rename it `Open_activities`, with **List** `Marketing & Activations 2026`.
    - **Filter Query:** type `Venue eq '`, then **fx** `outputs('Venue')`, then type `' and WorkflowStage ne 'Done'`
    - **Top Count:** `500`

    This finds activities at the same venue that aren't finished. When the venue is blank, nothing matches, so a new activity is made.
36. Add a **Compose** named `Title_clean`.

    ```
    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(toLower(outputs('Project_Title')),',',' '),'.',' '),'&',' '),'-',' '),'–',' '),'!',' '),'?',' '),':',' '),'/',' '),decodeUriComponent('%28'),' '),decodeUriComponent('%29'),' ')
    ```

    *What it does:* The GDR title in lower case with punctuation turned into spaces, ready to split into words.

37. Add **Filter array** and rename it `Keywords`. It picks the meaningful words out of the GDR title.

    - **From:** **fx** `split(outputs('Title_clean'),' ')`
    - **Edit in advanced mode**, then paste:

    ```
    @and(greaterOrEquals(length(item()), int(outputs('Settings_MinWordLength'))), not(contains(outputs('Settings_StopWords'), item())))
    ```

    *What it does:* Keeps only the meaningful words of the title: at least Settings_MinWordLength letters long and not in Settings_StopWords.

38. Add **Filter array** and rename it `Matches`. This is the matching rule.

    - **From:** **fx** `body('Open_activities')?['value']`
    - **Edit in advanced mode**, then paste:

    ```
    @and(not(contains(createArray('Archive','Archived','Cancelled'), coalesce(item()?['Status']?['Value'], ''))), or(greater(length(intersection(body('Keywords'), split(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(toLower(coalesce(item()?['Title'],'')),',',' '),'.',' '),'&',' '),'-',' '),'–',' '),'!',' '),'?',' '),':',' '),'/',' '),decodeUriComponent('%28'),' '),decodeUriComponent('%29'),' '),' '))), 0), if(empty(outputs('First_Draft_date')), false, and(greaterOrEquals(ticks(outputs('First_Draft_date')), ticks(addDays(if(empty(item()?['BookletKey']), item()?['Start'], startOfMonth(item()?['Start'])), mul(-1, int(outputs('Settings_DateWindowDays')))))), lessOrEquals(ticks(outputs('First_Draft_date')), ticks(addDays(if(empty(item()?['BookletKey']), coalesce(item()?['End'], item()?['Start']), addDays(startOfMonth(addToTime(coalesce(item()?['End'], item()?['Start']), 1, 'Month')), -1)), int(outputs('Settings_DateWindowDays'))))))), if(empty(outputs('Final_Version_date')), false, and(greaterOrEquals(ticks(outputs('Final_Version_date')), ticks(addDays(if(empty(item()?['BookletKey']), item()?['Start'], startOfMonth(item()?['Start'])), mul(-1, int(outputs('Settings_DateWindowDays')))))), lessOrEquals(ticks(outputs('Final_Version_date')), ticks(addDays(if(empty(item()?['BookletKey']), coalesce(item()?['End'], item()?['Start']), addDays(startOfMonth(addToTime(coalesce(item()?['End'], item()?['Start']), 1, 'Month')), -1)), int(outputs('Settings_DateWindowDays'))))))), if(empty(outputs('Expected_Delivery_date')), false, and(greaterOrEquals(ticks(outputs('Expected_Delivery_date')), ticks(addDays(if(empty(item()?['BookletKey']), item()?['Start'], startOfMonth(item()?['Start'])), mul(-1, int(outputs('Settings_DateWindowDays')))))), lessOrEquals(ticks(outputs('Expected_Delivery_date')), ticks(addDays(if(empty(item()?['BookletKey']), coalesce(item()?['End'], item()?['Start']), addDays(startOfMonth(addToTime(coalesce(item()?['End'], item()?['Start']), 1, 'Month')), -1)), int(outputs('Settings_DateWindowDays')))))))))
    ```

    *What it does:* From the open activities at this venue (including ones made from a venue booklet), keeps those that aren't archived or cancelled AND either share a key word with the GDR title OR have a GDR deadline within Settings_DateWindowDays of the activity's dates (for booklet activities, of the activity's whole month).


    Then add another **Filter array** and rename it `Booklet_matches`. It prefers activities that came from a venue booklet.

    - **From:** **fx** `body('Matches')`
    - **Edit in advanced mode**, then paste:

    ```
    @not(empty(item()?['BookletKey']))
    ```

    *What it does:* Of those, the ones that came from a venue booklet. They're preferred, so a GDR that arrives after the booklet suggests the booklet's activity.

39. Add a **Compose** named `Match_ID`.

    ```
    if(empty(body('Booklet_matches')), if(empty(body('Matches')), '', string(first(body('Matches'))?['ID'])), string(first(body('Booklet_matches'))?['ID']))
    ```

    *What it does:* The activity to suggest: a booklet match if there is one, otherwise the first match, otherwise blank.

40. Add a **Condition**: **fx** `empty(outputs('Match_ID'))` **is equal to** **fx** `false`.
    - **In "True" (a likely match), suggest it only.** Add **Update item** on `Design Requests`:
      - **Id:** **fx** `body('New_GDR')?['ID']`
      - **Title:** **fx** `outputs('Project_Title')`
      - **SuggestedActivity Id:** **fx** `outputs('Match_ID')`
      - **Status Value:** `Suggested`
    - **In "False" (no match), carry on to step 41.**
41. **No match, so create the activity and link it** (all in the "False" branch of step 40).
    1. Add **Create item**, rename it `New_activity`, with **List** `Marketing & Activations 2026`:
       - **Title:** **fx** `outputs('Project_Title')`
       - **Venue Value:** **fx** `outputs('Venue')`
       - **Start / End:** **fx** `outputs('Start_date')`
       - **ActivityType Value:** `Campaign`
       - **WorkflowStage Value:** `Intake`
       - **Status Value:** `Active`
       - **ActivityGroup Value:** `Venue, Brand & Collateral`
       - **ActivitySubtype:** `Brand Assets`
       - **Description:** **fx** `outputs('Description')`
       - **JotformSubmissionId:** **fx** `outputs('Submission_ID')`
    2. Add **Update item** on `Design Requests`:
       - **Id:** **fx** `body('New_GDR')?['ID']`
       - **Title:** **fx** `outputs('Project_Title')`
       - **Activity Id:** **fx** `body('New_activity')?['ID']`
       - **Status Value:** `Linked`
    3. **Give the new activity its Job Folder now,** so Luca's artwork always has a folder to go to. GDR Inbox is then only for genuine mismatches. The name follows the OS pattern exactly: `<VENUECODE>_<MONYY>_<TITLE>`, e.g. `WBC_DEC26_OYSTER_SUNDAYS_&_BUBBLES`.
       - Add a **Compose** named `Folder_title`.

    ```
    trim(if(endsWith(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')),'...'), substring(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')), 0, sub(length(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' '))), 3)), if(endsWith(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')),'..'), substring(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')), 0, sub(length(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' '))), 2)), if(endsWith(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')),'.'), substring(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' ')), 0, sub(length(trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' '))), 1)), trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(outputs('Project_Title'),'"',''),'*',''),':',''),'<',''),'>',''),'?',''),'/',''),'\\',''),'|',''),'   ',' '),'  ',' '),'  ',' '))))))
    ```

    *What it does:* The title with the characters SharePoint forbids in folder names removed (" * : < > ? / \ |), double spaces closed up and any trailing full stops dropped.

       - Add a **Compose** named `Folder_name`.

    ```
    concat(coalesce(outputs('FolderVenueCodes')?[outputs('Venue')], 'MISC'), '_', toUpper(formatDateTime(outputs('Start_date'),'MMM')), formatDateTime(outputs('Start_date'),'yy'), '_', toUpper(replace(outputs('Folder_title'),' ','_')))
    ```

    *What it does:* The Job Folder name, exactly as the OS names it: venue code, month and year, then the title in capitals with underscores, e.g. WBC_DEC26_OYSTER_SUNDAYS_&_BUBBLES.

       - Add a **Compose** named `Job_folder_link`.

    ```
    concat('https://marlingroupaus.sharepoint.com/sites/MarlinHospitalityMarketing/Shared%20Documents/00.%20Marketing%20OS%20Files/00.%20Marketing%20Activities/', uriComponent(outputs('Folder_name')))
    ```

    *What it does:* The link to that folder, saved as the activity's Job Folder.

       - Add **Create new folder** (SharePoint): **Site Address** as above, **List or Library** `Documents`, **Folder Path** **fx** `concat('00. Marketing OS Files/00. Marketing Activities/', outputs('Folder_name'))`.
       - Add **Update item** on Activities: **Id** **fx** `body('New_activity')?['ID']`, **Title** **fx** `outputs('Project_Title')`, **JobFolderURL** **fx** `outputs('Job_folder_link')`. If JobFolderURL isn't offered (Hyperlink column), use **Send an HTTP request to SharePoint** with `ValidateUpdateListItem`, `"FieldName":"JobFolderURL"` and `"FieldValue":"` + **fx** `outputs('Job_folder_link')` + `, Job Folder"`.
       - **If the folder can't be made, carry on.** Add **Create item** on `Activity Comments` with **Title** **fx** `outputs('Project_Title')`, **Comment** `Job Folder could not be created automatically. The approval flow will create it.`, and **CampaignId** **fx** `body('New_activity')?['ID']`. On this step, select **… → Configure run after**, tick **has failed** (untick **is successful**) for **Create new folder**, and select **Done**.

    **Your existing approval flow** (the one that makes Job Folders on approval) must now **skip activities that already have a folder**, so there are never two. Open it in Power Automate and, right after its trigger, add a **Condition**: **fx** `empty(triggerOutputs()?['body/JobFolderURL'])` **is equal to** **fx** `true`. Move its folder steps into **"True"**, and leave **"False"** empty. If its trigger doesn't include the item's fields, add **Get item** first and use `body('Get_item')?['JobFolderURL']` instead.

### A5. Tidy up (outside the Scope)

42. **After** the `GDR_core` Scope, add **Mark as read or unread (V3)**. Set **Message Id** to dynamic content **Message Id**, and **Mark as** to `Read`.
43. Select **Save**.

---

## Flow B: "Luca's artwork → Job Folder"

### B1. Start the flow

1. **+ Create → Automated cloud flow.** Name it `Luca's artwork → Job Folder`, with the trigger **When a new email arrives (V3)**.
2. Trigger settings:
   - **Folder:** `Inbox`
   - **From:** `LUCA_EMAIL_HERE`
   - **Include Attachments:** `Yes`
   - **Only with Attachments:** `Yes`

### B2. Work out the GDR

**Put steps 3–24 inside one Scope**, so Flow B2 (below) can reuse them by copying. Add **Scope** (Control) right after the trigger, rename it `Artwork_core`, and add steps 3–24 inside it.

3. Add a **Compose** named `Reply_body`. With **fx**, paste `triggerOutputs()?['body/body']`.
4. Add a **Compose** named `Reply_text`. With **fx**, paste `concat(triggerOutputs()?['body/subject'], ' ', triggerOutputs()?['body/body'])`.
5. Add a **Compose** named `Reply_ID_from_link`. It finds the GDR number in the **quoted Jotform email** inside his reply.

    ```
    if(contains(outputs('Reply_body'),'jotform.com%2Fedit%2F'), first(split(last(split(outputs('Reply_body'),'jotform.com%2Fedit%2F')),'%3F')), if(contains(outputs('Reply_body'),'jotform.com/edit/'), first(split(first(split(last(split(outputs('Reply_body'),'jotform.com/edit/')),'?')),'"')), ''))
    ```

    *What it does:* Looks for the Jotform "Edit this submission" link in the quoted original email inside Luca's reply.

6. Add a **Compose** named `Reply_ID_from_text`.

    ```
    if(contains(outputs('Reply_text'),'GDR #'), trim(first(split(first(split(last(split(outputs('Reply_text'),'GDR #')),' ')),'–'))), '')
    ```

    *What it does:* Looks for "GDR #<number>" in the subject or body (the OS Request artwork email uses it).

7. Add a **Compose** named `GDR_number`.

    ```
    if(empty(outputs('Reply_ID_from_link')), outputs('Reply_ID_from_text'), outputs('Reply_ID_from_link'))
    ```

    *What it does:* The GDR number from the quoted Jotform link, or from "GDR #…" text if there was no link.

8. Add a **Compose** named `A_number`.

    ```
    if(contains(outputs('Reply_text'),'[A-'), first(split(last(split(outputs('Reply_text'),'[A-')),']')), '')
    ```

    *What it does:* Looks for the OS activity reference [A-1234].

9. Add a **Compose** named `Subject_title`.

    ```
    if(contains(triggerOutputs()?['body/subject'],'GDR -'), trim(substring(trim(last(split(triggerOutputs()?['body/subject'],'GDR -'))), add(indexOf(trim(last(split(triggerOutputs()?['body/subject'],'GDR -'))),' - '),3))), '')
    ```

    *What it does:* Takes the title part (everything after the venue).

10. Add **Get items**, rename it `Find_GDR`, with **List** `Design Requests`.
    - **Filter Query:** type `GdrNumber eq '`, then **fx** `outputs('GDR_number')`, then type `'`
    - **Top Count:** `1`
11. **Fallback by subject.** Add **Get items**, rename it `Find_GDR_by_title`, with **List** `Design Requests`.
    - **Filter Query:** type `Title eq '`, then **fx** `replace(outputs('Subject_title'),'''','''''')`, then type `'`
    - **Order By:** `ID desc`
    - **Top Count:** `1`

    The `replace` keeps titles with apostrophes working.
12. Add a **Compose** named `GDR_row`.

    ```
    coalesce(first(body('Find_GDR')?['value']), first(body('Find_GDR_by_title')?['value']), json('{}'))
    ```

    *What it does:* The GDR's row in Design Requests: found by number if possible, otherwise by the subject's title, otherwise an empty placeholder.

13. Add a **Compose** named `ActivityID`.

    ```
    if(empty(outputs('GDR_row')?['Activity']?['Id']), outputs('A_number'), string(outputs('GDR_row')?['Activity']?['Id']))
    ```

    *What it does:* The linked activity: the GDR's Activity column, or [A-1234] from the subject if Luca used the Request artwork email. Blank if neither.

14. Add a **Compose** named `GDR_label`. With **fx**, paste:

    ```
    coalesce(outputs('GDR_row')?['GdrNumber'], if(empty(outputs('GDR_number')), 'Unmatched', outputs('GDR_number')))
    ```

15. Add **Filter array**, rename it `Real_attachments`, with **From** **fx** `triggerOutputs()?['body/attachments']`. In advanced mode, paste:

    ```
    @and(equals(item()?['isInline'], false), greater(item()?['size'], 20000))
    ```

    This skips Luca's signature logo (an inline image) and anything under about 20KB.

### B3. Not linked yet: hold it in GDR Inbox

16. Add a **Condition**: **fx** `empty(outputs('ActivityID'))` **is equal to** **fx** `true`. In **"True"**:
    1. Add **Apply to each** over **fx** `body('Real_attachments')`, renamed `Save_held`. Inside it, add **Create file**:
       - **Folder Path:** **fx** `concat('/Shared Documents/00. Marketing OS Files/GDR Inbox/', outputs('GDR_label'))`
       - **File Name:** **fx** `concat(formatDateTime(convertTimeZone(triggerOutputs()?['body/receivedDateTime'],'UTC','W. Australia Standard Time'),'yyyy-MM-dd HHmm'), ' – ', items('Save_held')?['name'])`
       - **File Content:** **fx** `base64ToBinary(items('Save_held')?['contentBytes'])`
    2. Add **Send an email (V2)** to yourself.
       - **Subject:** `GDR artwork waiting: not linked to an activity`
       - **Body:** "Saved to GDR Inbox/" + **fx** `outputs('GDR_label')`. "Link the GDR to an activity, then move the files across."
    3. Add **Terminate**, **Succeeded**.

### B4. Linked: save into the activity's Job Folder

17. **After that Condition,** add **Get item** on `Marketing & Activations 2026` with **Id** **fx** `outputs('ActivityID')`.
18. Add a **Compose** named `Folder_URL`. With **fx**, paste:

    ```
    if(empty(body('Get_item')?['JobFolderURL']), '', if(contains(string(body('Get_item')?['JobFolderURL']),'"Url"'), body('Get_item')?['JobFolderURL']?['Url'], body('Get_item')?['JobFolderURL']))
    ```

19. Add a **Compose** named `Folder_path`.

    ```
    decodeUriComponent(last(split(first(split(outputs('Folder_URL'),'?')),'/sites/MarlinHospitalityMarketing')))
    ```

    *What it does:* Turns the Job Folder link into the path SharePoint's "Create file" needs.

20. Add a **Compose** named `Save_to`.

    ```
    if(startsWith(outputs('Folder_path'),'/Shared Documents'), concat(outputs('Folder_path'), '/GDR ', outputs('GDR_label')), concat('/Shared Documents/00. Marketing OS Files/GDR Inbox/', outputs('GDR_label')))
    ```

    *What it does:* The "GDR <number>" subfolder inside the activity's Job Folder, or GDR Inbox/<number> if the activity has no Job Folder yet.

21. Add **Apply to each** over **fx** `body('Real_attachments')`, renamed `Save_attachments`. Inside it, add **Create file**:
    - **Folder Path:** **fx** `outputs('Save_to')`
    - **File Name:** see the formula below
    - **File Content:** **fx** `base64ToBinary(items('Save_attachments')?['contentBytes'])`

    ```
    concat(formatDateTime(convertTimeZone(triggerOutputs()?['body/receivedDateTime'],'UTC','W. Australia Standard Time'),'yyyy-MM-dd HHmm'), ' – ', items('Save_attachments')?['name'])
    ```

    *What it does:* Puts the email's received date and time (Perth time) in front of the file name, e.g. "2026-11-27 1432 – Oyster_A4.pdf", so every draft is kept and nothing is overwritten.


    Every version is kept, so drafts never overwrite each other. SharePoint's **Create file** fails if a file with the same name already exists, so the date-and-time prefix also stops the flow erroring.
22. **Mark the GDR.** Add a **Condition**: **fx** `empty(outputs('GDR_row'))` **is equal to** **fx** `false`. In "True", add **Update item** on `Design Requests`:
    - **Id:** **fx** `outputs('GDR_row')?['ID']`
    - **Title:** **fx** `outputs('GDR_row')?['Title']`
    - **Status Value:** `Artwork received`
23. **Mark the activity.** Add a **Condition**: **fx** `and(not(empty(outputs('Folder_URL'))), empty(body('Get_item')?['LinkedArtworkFolderURL']))` **is equal to** **fx** `true`. In "True", add **Update item** on Activities:
    - **Id:** **fx** `outputs('ActivityID')`
    - **Title:** **fx** `body('Get_item')?['Title']`
    - **LinkedArtworkFolderURL:** **fx** `outputs('Folder_URL')`

    If that field isn't offered (it's a Hyperlink column), use **Send an HTTP request to SharePoint** instead:
    - **Method:** `POST`
    - **Uri:** `_api/web/lists/getbytitle('Marketing & Activations 2026')/items(` + **fx** `outputs('ActivityID')` + `)/ValidateUpdateListItem`
    - **Body:** `{"formValues":[{"FieldName":"LinkedArtworkFolderURL","FieldValue":"` + **fx** `outputs('Folder_URL')` + `, Artwork"}]}`
    **Then set the card picture,** only if the activity has none. Pictures on calendar cards come from the activity's featured image or its **Artwork File**.
    1. Add **Filter array**, rename it `Image_attachments`.

    - **From:** **fx** `body('Real_attachments')`
    - **Edit in advanced mode**, then paste:

    ```
    @or(endsWith(toLower(item()?['name']),'.jpg'), endsWith(toLower(item()?['name']),'.jpeg'), endsWith(toLower(item()?['name']),'.png'))
    ```

    *What it does:* The saved attachments that are pictures (JPG or PNG). A PDF-only reply has none, and the OS then uses the PDF's thumbnail instead.

    2. Add a **Condition**: **fx** `and(not(empty(body('Image_attachments'))), empty(body('Get_item')?['EventImageRef']), empty(body('Get_item')?['Artwork_x0020_File']))` **is equal to** **fx** `true`. In "True":
       - Add a **Compose** named `Artwork_link`.

    ```
    concat('https://marlingroupaus.sharepoint.com/sites/MarlinHospitalityMarketing', replace(outputs('Save_to'),' ','%20'), '/', uriComponent(concat(formatDateTime(convertTimeZone(triggerOutputs()?['body/receivedDateTime'],'UTC','W. Australia Standard Time'),'yyyy-MM-dd HHmm'), ' – ', last(body('Image_attachments'))?['name'])))
    ```

    *What it does:* The SharePoint link to the newest picture just saved (same date-and-time name as in step 21).

       - Add **Update item** on Activities: **Id** **fx** `outputs('ActivityID')`, **Title** **fx** `body('Get_item')?['Title']`, **Artwork File** **fx** `outputs('Artwork_link')`. If **Artwork File** isn't offered (it's a Hyperlink column), use **Send an HTTP request to SharePoint** with the same `ValidateUpdateListItem` body as above, but `"FieldName":"Artwork_x0020_File"` and `"FieldValue":"` + **fx** `outputs('Artwork_link')` + `, Artwork"`.

    It never replaces a featured image or Artwork File that's already set. Even without this step, the OS shows the newest picture (or PDF) it finds in the activity's **GDR …** subfolders or Linked Artwork Folder as the card picture. This step just makes that picture permanent.
24. **Post a note.** Add **Create item** on `Activity Comments`:
    - **Title:** **fx** `substring(concat(body('Get_item')?['Title'], '                                                  '), 0, 50)`
    - **Comment:** **fx** `concat('Artwork from Luca for GDR ', outputs('GDR_label'), ', saved to ', outputs('Save_to'))`
    - **CampaignId:** **fx** `outputs('ActivityID')`
    - **Recipient:** `Kim`
25. Select **Save**.

---

## Flow B2: "Flag to file" (file any email by flagging it)

Use this to file artwork that needs checking first, an email that went to GDR Inbox/Unmatched, or one from someone other than Luca. **You flag the email in Outlook, and the flow files it**, using exactly the same matching and saving steps as Flow B.

### Choose your mode

- **Fully automatic:** keep **Flow B** on, so Luca's artwork files itself, and use **B2** for the odd email Flow B couldn't match, or one from someone else.
- **Check first:** turn **Flow B off** (on its page, select **Turn off**) and use **B2 only**. Nothing is filed until you've looked at the email and flagged it.

### Build it

1. **+ Create → Automated cloud flow.** Name it `Flag to file → Job Folder`, with the trigger **When an email is flagged (V4)** (Office 365 Outlook). Select **Create**.
2. Trigger settings (**Show all**):
   - **Folder:** `Inbox`. To catch flags anywhere, add one copy of this flow per folder you use, or move the email to Inbox before flagging.
   - **Include Attachments:** `Yes`
   - **Only with Attachments:** `Yes`
3. **Copy the `Artwork_core` Scope from Flow B and paste it here**, under the trigger (see "How to do the things you'll repeat").
   - It works for any sender, because it doesn't check who sent the email.
   - If it can't match the email to a linked GDR or activity, it saves the files to GDR Inbox, emails you the reason, and stops. **The flag stays on**, so you can see it still needs doing.
4. **After the Scope**, add **Flag email (V2)** (Office 365 Outlook):
   - **Message Id:** the trigger's **Message Id**
   - **Flag Status:** `complete`

   The flag turns into a tick, so you can see it's been filed.
5. Add **Mark as read or unread (V3)**: **Message Id** from the trigger, **Mark as** `Read`.
6. **Optional:** add **Move email (V2)** to an Outlook folder named `GDR – Filed`, which you create first. If your Outlook actions include **Assign a category**, you can add a category such as `Filed to OS` instead.
7. Select **Save**.

**Forwarding instead of flagging** works, but it's less reliable:
- **The sender becomes you,** which doesn't matter here, because the core steps ignore the sender.
- **Forwarding can mangle the quoted email,** so the Jotform link may not survive.

The matching still copes. It ignores `FW:` / `RE:` (it reads only what comes after `GDR -` in the subject) and also looks for `GDR #…` and `[A-…]`. If you do forward, keep the original subject.

### Alternative: drag into a folder

If you'd rather drag than flag:
1. In Outlook, create a folder named `GDR – File artwork`.
2. Make a copy of Flow B2 (on its page, **… → Save as**). Replace its trigger with **When a new email arrives (V3)** with **Folder** `GDR – File artwork`, **Include Attachments** `Yes` and **Only with Attachments** `Yes`.
3. Replace step 4 (Flag email) with **Move email (V2)** to `GDR – Filed`.

Any email you drag into **GDR – File artwork** is then filed and moved to **GDR – Filed**. If it can't be matched, it stays in **GDR – File artwork**, and you get an email saying why.

---

## Backfill missing artwork

If calendar cards show plain tinted placeholders even though Luca's artwork is in your email, file the old emails in one go:

1. **Log the old GDRs.** Run the **Catch-up flow** with a Since date like **1 Oct**. Every GDR email since then becomes a Design Request.
2. **Link them.** In the OS, open **Submissions → Design requests** and **Link** each suggested GDR, or use **Keep separate** / **Link to another…**. Artwork can only be filed into a **linked** activity.
3. **Flag Luca's emails.**
   1. In Outlook, search `from:LUCA_EMAIL_HERE` and narrow it to emails with attachments since that date.
   2. Select **about 20 at a time** and select **Flag**. **Flow B2** files each one.
   3. **Wait a few minutes between batches.** Power Automate limits how many emails a connection can handle per minute, and big bursts are delayed or retried.
4. **Check what's left.**
   - **Flags still on:** these emails couldn't be matched. You'll have an email for each, with the reason.
   - **GDR Inbox:** look in **GDR Inbox/Unmatched** and **GDR Inbox/<number>**.
   - **Fixing leftovers:** link the GDR (or the activity), then flag again. For a one-off, open the activity and use **Featured image** to pick the picture directly.
5. **Reload the Hub.** Card pictures fill in a few seconds after the calendar appears.

---

## Catch-up flow: process older GDR emails

Run this whenever you want to pull in GDR emails that arrived before Flow A existed, or while it was off. It's safe to re-run: GDRs already logged are only updated, never duplicated.

**Why copy rather than share?** The simplest way to share Flow A's steps with a standard licence is to **copy the `GDR_core` Scope** into this flow. Power Automate's "child flows" can share steps too, but they only work inside a *solution* and need more setup. If you later change Flow A's core steps, copy the Scope again.

1. **+ Create → Instant cloud flow.** Name it `GDR catch-up`, choose **Manually trigger a flow**, and select **Create**.
2. On the trigger, select **+ Add an input → Date**, and name it `Since date`.
3. **Copy Flow A's settings steps** into this flow, at the top: `OS_Settings`, `Settings_pairs`, `Settings_map`, `Settings_StopWords`, `Settings_MinWordLength`, `Settings_DateWindowDays`, `VenueMap` and `VenueNotes`.
4. Add **Initialize variable**: **Name** `Window_start`, **Type** `String`, **Value** **fx** `triggerBody()?['date']`. If your input is named differently, pick **Since date** from Dynamic content instead.
5. Add **Do until** (Control).
   - **Condition:** **fx** `greaterOrEquals(variables('Window_start'), formatDateTime(utcNow(),'yyyy-MM-dd'))` **is equal to** **fx** `true`
   - Open **Change limits** and set **Count** `120` (about two years of weeks).
6. **Inside Do until,** work one week at a time. Outlook returns at most 25 emails per request, so weekly windows keep each request small.
   1. Add **Get emails (V3)** (Office 365 Outlook) and rename it `Emails_week`:
      - **Folder:** `Inbox`
      - **Include Attachments:** `No`
      - **Top:** `25`
      - **Search Query:** see the formula below
      - Leave **From** and **Subject Filter** empty. Outlook can't combine them with a search, so the search query does that filtering.

    ```
    concat('from:noreply@formresponse.com AND subject:"GDR -" AND received>=', variables('Window_start'), ' AND received<', formatDateTime(addDays(variables('Window_start'),7),'yyyy-MM-dd'))
    ```

    *What it does:* Searches one week of your inbox for Jotform GDR emails, starting at Window_start.

   2. Add **Apply to each** over **fx** `body('Emails_week')?['value']`, renamed `Each_email`. Leave **Concurrency** off, so the emails go one at a time. Inside it:
      1. Add a **Compose** named `Body`: **fx** `items('Each_email')?['body']`
      2. Add a **Compose** named `Received`: **fx** `items('Each_email')?['receivedDateTime']`
      3. **Paste the copied `GDR_core` Scope** here, under `Received`.
   3. **After Apply to each** (still inside Do until), add a **Condition**: **fx** `length(body('Emails_week')?['value'])` **is equal to** `25`.
      - In "True", **Send an email (V2)** to yourself: "That week had 25 or more GDR emails, so some may have been missed. Re-run from " + **fx** `variables('Window_start')` + " with a shorter window."
   4. Add **Set variable** `Window_start` = **fx** `formatDateTime(addDays(variables('Window_start'),7),'yyyy-MM-dd')`.
7. Select **Save**, then **Run**, and pick the **Since date**.

**If Power Automate renames a pasted step** (e.g. `Body_2`) because the name is already used, rename it back. The formulas expect the exact names.

---

## Linking & merging, in plain words

- **New:** a GDR has been logged, and nothing has been decided yet.
- **Suggested:** the flow found an open activity that is **probably** the same job: same venue, plus a shared key word in the title or close dates. It has **not** linked them. A suggestion is a hint only.
- **Linked:** the GDR belongs to an activity. Luca's artwork for it goes into that activity's Job Folder, under **GDR <number>**.

**GDR ↔ Booklet:** a promotion can arrive both as a Jotform GDR and as a row in a venue's **Venue Activation Booklet**. The booklet check is a separate flow that creates activities marked "From booklet". Either way, it should end up as **one** activity: **whichever arrives first creates the activity, and the other attaches to it.**
- **GDR first:** the GDR creates the activity. When the booklet check later finds the same promotion, it attaches its booklet row to that activity instead of making another.
- **Booklet first:** the booklet's activity already exists. When the GDR arrives, Flow A **suggests** that activity; booklet activities are preferred, and checked against their whole month. You select **Link** in Submissions.
- **Neither side links on its own.** When the match is unclear, you get a suggestion or a "Possible match" check to decide.
- **The same rules on both sides:** both use the OS Settings list (stop words, minimum word length, date window).

**When to Link and when to keep separate:**
- **Link** (accept the suggestion) when the GDR is extra artwork for something already planned. For example, a poster request for an event already in the calendar.
- **Keep separate** when it's genuinely a different piece of work that happens to look similar. This creates a new activity for it.
- **Link to another…** when the suggestion is wrong, but a different activity is right.
- **One activity can have many GDRs**, e.g. a poster request and a social tiles request for the same event.

**Where to do it:** in the OS, go to **Submissions → Design requests**. Each GDR waiting for a decision has the three buttons. Linking never changes the GDR's status to "In design": you set that yourself in the Design Requests list when work starts. Once a GDR is linked it leaves that section. To move it to a different activity later, change its **Activity** in the Design Requests list.

**Merge:** use it when two activities turn out to be the same thing, e.g. a GDR made a new activity before the right one existed.
1. **Pick the target.** Open the activity you **don't** want to keep, select **⇢ Merge into…**, and pick the activity to keep. Nearby ones at the same venue are listed first, and there's a filter box.
2. **Review the summary.** Select **Review merge…**. Nothing moves until you confirm the summary, e.g. "2 GDRs, 1 note, 3 job tickets, 14 files".
3. **What moves:**
   - **GDRs:** their Activity (and any suggestion) now points to the kept activity.
   - **Notes:** the activity's discussion notes move across.
   - **Job tickets:** they're re-linked to the kept activity.
   - **Job Folder files:** they go into a **Merged from A-…** subfolder of the kept activity's Job Folder. A clash is renamed, never overwritten. If the kept activity has no Job Folder yet, the files stay where they are (link one first, then merge).
4. **Nothing is ever deleted.** The other activity is **archived**. Both get a note, "Merged into A-#### by <you> on <date>", in their description history and their discussion.
5. **If something can't move,** the other activity is **not** archived, and you're told exactly what didn't move. Fix it and select Merge again: it only moves what's left.

---

## Test it

1. **New GDR, no matching activity:** submit a test GDR with venue **WBC** and a made-up title.
   - **Design Requests:** a row appears with Status **Linked**.
   - **The OS:** a new activity appears in **Submissions**, with **A-…** and **GDR #…** showing.
2. **Same GDR again:** edit it in Jotform, or resubmit the run (**My flows → the flow → the run → Resubmit**). The same Design Requests row is updated, and no second row or activity appears.
3. **A likely match:** create an activity "Oyster Sundays" at Whitfords for next month, then submit a GDR "Oyster Sundays & Bubbles" for WBC. The GDR's Status is **Suggested**, with **Suggested Activity** = Oyster Sundays. **No new activity** is created.
4. **Venue codes:**
   - **HME:** arrives as **All Venues**, with "Requested by HME…".
   - **NBC:** arrives with no venue and the "no longer a Marlin venue" note.
   - **RC:** arrives with no venue and "⚠ Venue code 'RC' not recognised".
5. **Luca's artwork, linked:** link a GDR to an activity that has a Job Folder. Have Luca reply to the Jotform email with a draft PDF, then the final PDF with the same file name.
   - **The files:** both are in **Job Folder → GDR <number>**, with different times, and his signature logo isn't there.
   - **The GDR:** shows **Artwork received**.
   - **The activity:** shows **Artwork received**, with a note.
6. **Luca's artwork, not linked yet:** a reply for a **Suggested** GDR goes to **GDR Inbox/<number>**, and you get the "waiting" email.
7. **Flag to file:** take an email in **GDR Inbox/Unmatched**, or forward Luca's artwork to yourself keeping the subject, and **flag** it in Outlook.
   - **Matched:** within a minute or two the files appear in the activity's **Job Folder → GDR <number>**, the flag turns to complete, and the email is marked read.
   - **Not matched:** flag an email with an unrelated subject and attachment. The flag stays, and you get an email saying why.
8. **Card picture:** after test 5 (Luca's artwork, linked), the activity's card on the Calendar shows his newest picture within a few seconds of reloading. If the activity had no picture before, its **Artwork File** is now set. A PDF-only reply shows the PDF's first page instead.
9. **Drag to file** (if you built it): drag Luca's artwork email into **GDR – File artwork**. It's filed and moved to **GDR – Filed**.
10. **Catch-up:** run it with a Since date two weeks ago. Older GDR emails become Design Requests, and the GDRs from tests 1–3 are only updated.

**To see what a step produced,** open the flow's run and select the step. Its **Outputs** show what the formula found.

### The sample these formulas were tested on

```html
<tr id="row_5" class="questionRow"><td class="questionColumn"><label>Venue</label></td><td class="valueColumn" id="value_5"><div style="color:#333">WBC</div></td></tr>
<tr id="row_6" class="questionRow"><td class="questionColumn"><label>Project Title</label></td><td id="value_6" class="valueColumn">Oyster Sundays &amp; Bubbles</td></tr>
<tr id="row_55" class="questionRow"><td class="questionColumn"><label>Person Requesting</label></td><td id="value_55" class="valueColumn"><span>Sam&nbsp;Taylor</span></td></tr>
<tr id="row_8" class="questionRow"><td class="questionColumn"><label>Details</label></td><td id="value_8" class="valueColumn"><div>$2 oysters every Sunday in December.<br>Need A4 poster, 3 TV screens &amp; Instagram tiles.</div></td></tr>
<tr id="row_14" class="questionRow"><td class="questionColumn"><label>First Draft</label></td><td id="value_14" class="valueColumn">01-12-2026</td></tr>
<a href="https://aus01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.jotform.com%2Fedit%2F6012345678901234567%3FsubmissionId%3D6012345678901234567&amp;data=...">Edit this submission</a>
```

Results on that sample. The test used four open activities at Whitfords:
- **"Oyster Sundays"**, in January: matches on the key word "oyster".
- **"Christmas Menu Launch"**, on 5 Dec: within 14 days of the GDR's 1, 4 and 7 Dec deadlines.
- **"Summer Sundays Special"**: "sundays" is a stop word, so it doesn't match.
- **"Oyster Night"**: archived, so it's ignored.

| Step | Result |
|---|---|
| `Submission_ID` | `6012345678901234567` |
| `Venue_code` | `WBC` |
| `Project_Title` | `Oyster Sundays & Bubbles` |
| `Requester` | `Sam Taylor` |
| `Requester_Email` | `sam.taylor@marlingroup.com.au` |
| `First_Draft_raw` | `01-12-2026` |
| `Final_Version_raw` | `04-12-2026` |
| `Expected_Delivery_raw` | `07-12-2026` |
| `First_Draft_date` | `2026-12-01` |
| `Final_Version_date` | `2026-12-04` |
| `Expected_Delivery_date` | `2026-12-07` |
| `Start_date` | `2026-12-07` |
| `Venue` | `Whitfords Brewing Co` |
| `Venue_flag` | *(empty)* |
| `Description` | `$2 oysters every Sunday in December.⏎Need A4 poster, 3 TV screens & Instagram tiles.⏎Use the new WBC logo.⏎⏎Headline: Shuck Yeah Sundays⏎Book at wbc.com.au⏎⏎Venue code on form: WBC⏎First draft: 01-12-2026 · Final version: 04-12-2026 · Expected delivery: 07-12-2026⏎GDR #6012345678901234567⏎⏎Submitted by: Sam Taylor (sam.taylor@marlingroup.com.au)` |
| `Title_clean` | `oyster sundays   bubbles` |
| `Keywords` | `["oyster","bubbles"]` |
| `Matches` | `["11 Oyster Sundays","12 Christmas Menu Launch"]` |
| `Booklet_matches` | `[]` |
| `Match_ID` | `11` |

Other cases tested:
- **Venue codes:** HME → `All Venues` with the HME note. NBC → no venue, with the "no longer a Marlin venue" note. RC or an unknown code → no venue, with "⚠ Venue code … not recognised". Codes work in any case or spacing.
- **Dates:** a missing or empty date → *(blank)*, so SharePoint leaves it empty.
- **Date window:** `Settings_DateWindowDays` = 0 turns date matching off.
- **Flow B:** Luca's reply quoting the Jotform email → `GDR_number` 6012345678901234567, `ActivityID` from the GDR's Activity column, `Save_to` …/WBC_DEC26_OYSTER/GDR 6012345678901234567, `File_name` `2026-11-27 1432 – Oyster_A4.pdf` (received 2:32pm Perth). A reply with only `[A-1240]` → `ActivityID` 1240.
- **Catch-up:** `Catchup_search` for 1 Nov → `from:noreply@formresponse.com AND subject:"GDR -" AND received>=2026-11-01 AND received<2026-11-08`.

## If something goes wrong

| What you see | Likely cause | What to do |
|---|---|---|
| Flow A never runs | The sender or subject filter doesn't match | Check the sender is exactly `noreply@formresponse.com` and the subject starts `GDR -` |
| Nothing happens for an email (the run shows step 13 "False") | No "Edit this submission" link was found | Add the **Edit Link** to Jotform's notification email (see "What you need before you start") |
| "Get items" or "Create item" on Design Requests fails | The list or a column is missing | **Admin & Schema → Design Requests list (GDRs)**: create the list or add the missing columns |
| A Compose is blank | That field was empty, or its cell number differs | Check **View message source** for `id="value_…"`, and change the number in that formula |
| No venue, and the description starts "⚠ Venue code '…' not recognised" | The code isn't in `VenueMap`, or it's a placeholder (RC, BV) | Add or fill in one line in `VenueMap` (step 7), and set the venue by hand this time |
| Create item fails on Venue being required | The Venue column is set as required in SharePoint | In `VenueMap`, use `"All Venues"` instead of `""` for that code |
| Too many suggestions | Common words are counting as key words | Add them to **Match_StopWords** in the **OS Settings** list, or lower **Match_DateWindowDays** |
| Too few suggestions | The window or word rules are too strict | Raise **Match_DateWindowDays** in OS Settings, or lower **Match_MinWordLength** |
| Power Automate won't save a formula: "The input parameter(s) of operation '…' contains invalid expression(s)" | Some Power Automate versions reject a bracket typed inside quotes, e.g. `'('` | This guide writes brackets as `decodeUriComponent('%28')` for "(" and `decodeUriComponent('%29')` for ")", which give the same character. Copy the formula again from this guide. If you typed a bracket in quotes yourself, swap it the same way. |
| Flow A fails at `Settings_map` | A Value in OS Settings isn't valid: a word list needs `["…","…"]` and numbers need no quotes | Fix the Value in the OS Settings list. Admin & Schema shows the current values. |
| "Get items" on OS Settings fails | The list doesn't exist yet | **Admin & Schema → OS Settings list → Create** |
| A GDR made a new activity although the booklet already had one | The booklet activity's title and month didn't match closely enough | Use **Merge into…** on the extra activity, or add the GDR to the booklet's activity with **Link to another…** |
| A GDR was linked to the wrong activity | The wrong activity was picked | Change its **Activity** in the Design Requests list |
| Luca's files are in GDR Inbox/<number> | The GDR isn't linked yet (still New or Suggested) | Link it, then move the files into the activity's **Job Folder → GDR <number>** |
| Luca's files are in GDR Inbox/Unmatched | His email had no quoted Jotform email, no `[A-…]` and no matching subject | Ask him to reply to the GDR email, and move the files by hand this time |
| Flagging an email does nothing | Flow B2 is off, the email is in a folder other than the trigger's, or the email has no attachments | Turn B2 on, move the email to Inbox and flag it again. Only emails with attachments are filed. |
| The flag stayed on after flagging | It couldn't be matched (you'll have an email saying why) | Link the GDR in Submissions, or add `[A-1234]` to the subject, then unflag and flag again |
| A forwarded email didn't match | Forwarding mangled the quoted Jotform email | Keep the original `GDR - venue - title` subject, or add `[A-1234]`, then flag it again |
| A calendar card still shows a tinted placeholder | The activity has no featured image, no Artwork File, and no picture in its Linked Artwork Folder or **GDR …** subfolders | Use the activity's **Featured image** picker, or follow "Backfill missing artwork" |
| A card shows the requester's reference picture, not Luca's artwork | That picture was set as the featured image or Artwork File earlier | Pick the right one with **Featured image**. The flow never replaces an existing picture. |
| Flagging 50+ emails at once is slow or some fail | Power Automate rate limits | Flag about 20 at a time, a few minutes apart, and re-flag any that stay flagged |
| A new GDR activity has no Job Folder | **Create new folder** failed: there's a note on the activity | Approve it (the approval flow makes the folder), or use **Create folder** on the activity page |
| Two folders for one activity | The approval flow doesn't yet skip activities that already have a folder | Add the one Condition described after Flow A step 41, then delete the empty duplicate |
| His signature logo got saved | It came as a normal attachment over 20KB | Raise `20000` in step 15 (e.g. `60000`) |
| Create file fails with "already exists" | Two emails with the same file name arrived in the same minute | Rare. Resubmit that run a minute later. |
| Catch-up emails you that a week had 25 emails | Outlook returns at most 25 per request | Re-run from that week's date, and in step 6.4 change `7` to `3` days |

## Permissions and licences

- **Standard connectors only:** Office 365 Outlook, SharePoint, Content Conversion, Variables and Control. A normal Microsoft 365 business licence is enough, with no premium and no admin consent.
- **Your account** needs Edit on the Marketing site, and the flows read **your** inbox.
- **Add a co-owner** to each flow: on the flow's page, select **Edit** next to **Owners**.
- **Jotform:** nothing to change, apart from keeping the **Edit Link** in the notification email.
