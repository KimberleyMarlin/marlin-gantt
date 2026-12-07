# Marlin Knowledge: proposed project

Status: **proposal only, nothing built.** Image Tagging comes first. Marlin Knowledge must not
delay it, and phase K2 depends on it.

## 1. What it is

Marlin Knowledge is a private "internal Google" inside the Marlin OS, for Kim only at first.

- **Search:** one search box that takes keywords ("WBC logo") or a plain question ("what green do we
  use for Hotel Darwin?").
- **Answers:** answers with their sources, using only Marlin's own records and documents.
- **When nothing is found:** if no record or document answers the question, it says so. It never
  invents an answer.

## 2. Principles (non-negotiable)

1. **No invented answers.** Every answer cites a structured record or a document the user can open.
   With no source, it says "Not found".
2. **Brand facts only come from approved brand records.** Colours, fonts and logos are never taken
   from dashboard tokens, chart palettes or a guess.
   - The OS's `--series-*` and status colours are UI colours, not brand colours, and must never
     appear as a venue's brand palette.
3. **Every record has a status:**
   - **Approved**: verified by a named person, with a date.
   - **Draft**: being prepared, not to be used yet.
   - **Historical**: superseded, kept for reference.
   - **Unverified**: found but not checked.

   Results show the status badge. Unverified and historical items never appear as the answer.
4. **Permissions are enforced at the data level.**
   - Documents are searched with the signed-in user's own Microsoft token, so SharePoint permissions
     decide what each person sees.
   - Structured records live in a SharePoint list whose permissions are set on the list or item
     itself, not hidden in the interface.
5. **Credentials are never indexed.**
   - Excluded: the Keys/Passwords library, files and columns named like secrets, and anything
     matching key patterns (`sk-`, `AIza`, `-----BEGIN`, connection strings).
   - The indexer refuses these, and a test proves it.
6. **One record, many categories.** A record can sit in several collections ("Hotel Darwin",
   "Logos", "Christmas 2026") without being copied.

## 3. Architecture

```
            ┌──────────── Marlin OS: "Knowledge" panel (Kim-only flag) ─────────────┐
 query ───► │ 1. Exact-fact lookup: Knowledge Records list (structured)            │
            │ 2. Document search: Microsoft Search / Graph /search/query           │
            │    (driveItem, listItem, site), run with the user's own token        │
            │ 3. Image search: Digital Media AITags (from Photo Tagging)           │
            │ 4. Optional answer step: protected Azure Function (same pattern as   │
            │    photo tagger) writes a short answer ONLY from 1–3, with citations │
            └───────────────────────────────────────────────────────────────────────┘
```

- **Exact facts:** brand colours, logo files, fonts, tone of voice, venue facts (address, trading
  hours, licence numbers that aren't secret) and key contacts.
  - These go in a new SharePoint list, **Knowledge Records**, typed and with a status.
  - Search reads them first, because an exact fact should come from a record, not from text
    pulled out of a PDF.
- **Documents:** Microsoft Search (`POST /search/query`) over SharePoint and OneDrive.
  - No separate index or copy of the files.
  - Microsoft's index already applies each user's permissions.
- **Images:** reuse Photo Tagging.
  - Search the AITags column, show Graph thumbnails, open the original in SharePoint.
  - Images are never copied or moved.
- **Natural-language answers (phase K3):** an Azure Function holds the Anthropic key server-side,
  exactly like the photo tagger.
  - It receives the question plus the records and document snippets the OS already fetched with
    the user's token, so it never sees anything the user can't.
  - It must cite each sentence, or reply "not found in Marlin sources".
  - It doesn't search by itself and has no access of its own.

### 3.1 Knowledge Records list (proposed columns)

| Column | Type | Notes |
|---|---|---|
| Title | text | e.g. "Hotel Darwin primary green" |
| RecordType | choice | Colour, Logo, Typeface, ToneOfVoice, VenueFact, Contact, Policy, Link |
| Venue | choice | LB, RAV, WBC, HD, MB, BL, Group |
| Collections | multi-choice / JSON | e.g. ["Hotel Darwin","Brand","Christmas 2026"] |
| Status | choice | Approved, Draft, Historical, Unverified |
| VerifiedBy / VerifiedDate | person / date | required when Status = Approved |
| SourceRef | text | Graph ref `D:<driveId>/<itemId>` or URL of the brand book page it came from |
| Hex, RGB, CMYK, Pantone | text | colours only. Pantone only if the brand book states it. Blank otherwise, never estimated |
| AssetRef | text | logo or typeface file as a Graph ref |
| Body | multi-line | tone of voice, fact text |
| Supersedes | lookup | for historical versions |
| ItemKey | text | `KR:<id>` so tasks and projects can link to it (see §6) |

### 3.2 Brand result card

Brand queries return a swatch card. Each swatch shows:

- the colour, with HEX / RGB / CMYK, and Pantone only where approved;
- the logo files (thumbnails and downloads from SharePoint);
- the typography;
- the tone-of-voice notes;
- the source document and its verified date.

If a value hasn't been recorded, the card shows "not recorded" rather than a computed conversion.

## 4. Data sources (in order)

1. **Marlin Hospitality brand book.** `design-system/README.md` and `tokens.json`, but brand
   values only, not the OS UI tokens. Each venue's brand guidelines in SharePoint.
2. **Logo folders** (`design-system/assets/logos/` and SharePoint brand folders).
3. **Digital Media library**, through Photo Tagging's AITags.
4. **SharePoint document libraries** Kim chooses: marketing plans, reports, venue docs. Microsoft
   Search covers them without extra setup.
5. **OS records already in SharePoint lists:** events, projects, tasks and Design Requests (GDR/WDR).
   These are searched as structured results that link back into the OS.

Excluded: the Keys/Passwords library, HR and payroll, and anything Kim marks as excluded.

## 5. Dependencies

| Dependency | Needed for | Status |
|---|---|---|
| Photo Tagging live (Azure function, AITags) | image results | in progress (Priority 1) |
| Graph scope `Sites.Read.All` / `Files.Read.All` (delegated) | document search | the OS already uses SharePoint scopes. Check whether Microsoft Search needs extra consent |
| Knowledge Records list created | exact facts | not started |
| Approved brand values entered by Kim or brand owner | brand cards | not started. Can't be generated |
| Business approval for sending snippets to Anthropic | K3 answers only | same approval as Image Tagging |
| Projects/Tasks `ItemKey` scheme (PROJECTS_AND_TASKS_ARCHITECTURE.md) | linking | proposed, awaiting decisions D1–D7 |

## 6. Integration with projects, tasks and dependencies

- Knowledge Records use the same item-reference scheme proposed for tasks and projects (`T:`, `P:`,
  `PT:`), adding `KR:` for records and `D:<driveId>/<itemId>` for files and images.
- A task's `ItemRef` or `DependsOn` can point at a record ("use approved HD logo `KR:12`"). The task
  then shows the record's status, and warns if it becomes historical.
- Comments use the same `ItemKey` / `EntryType` model, so a record can be discussed and its
  verification history kept.
- Marketing Activities already store a picked photo as a Graph reference (`EventImageRef`). Knowledge
  image results use the same picker.

## 7. Phases

| Phase | Scope | Exit check |
|---|---|---|
| **K0** | This document. Kim confirms sources, exclusions, the first venues, and who can approve records | Decisions below answered |
| **K1: Kim-only structured search** | Knowledge Records list; "Knowledge" panel behind a Kim-only flag; keyword search over records and OS lists; brand swatch cards; status badges; collections | 10 test questions answered correctly with sources; unverified items never shown as the answer |
| **K2: documents and images** | Microsoft Search over chosen libraries with the user's token; image results from Photo Tagging; saved searches and bookmarks (Hub User Prefs) | Permission test: a file Kim can't open never appears; credentials-exclusion test passes |
| **K3: natural-language answers** | Azure answer function (server-side key, citations required, "not found" path) | 20-question evaluation: no uncited claim; cost per question measured |
| **K4: wider rollout** | Other staff, per-collection permissions, verification workflow | Kim signs off |

## 8. Decisions needed from Kim (later, after Image Tagging works)

- **KD1:** which SharePoint libraries are in scope, and which are excluded.
- **KD2:** who can mark a record **Approved**: Kim only, or a brand owner per venue?
- **KD3:** first venues for brand records. We suggest HD and WBC.
- **KD4:** whether K3 (AI answers) is wanted at all, or K1–K2 keyword search with sources is enough.
