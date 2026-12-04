# Marlin Hub field mapping audit

Updated: 2026-08-12, v17 working copy.

This audit covers the Activity submission form in `index.html`, the `Marketing & Activations 2026` list payload, and the fields read back into the Hub. SharePoint internal names remain authoritative.

## Core activity mapping

| Form value | SharePoint internal field | Loaded back into Hub | Conditional rule |
|---|---|---|---|
| Title | `Title` | `title` | Always required |
| Venue | `Venue` | `venue` | Always required |
| Start Date | `Start` | `start` | Always required |
| End Date | `End` | `end` | Optional, must not precede Start |
| Activity Type | `ActivityType` | `activityType` | Always required |
| Event Format | `EventFormat` | `eventFormat` | Event only |
| Marketing Funnel | `BusinessStream` | `businessStream` | Optional |
| Details | `Description` | `description` | Optional, submitter appended |
| Submitted By | `Assignee` | `owner` | Signed-in user |
| Initial workflow | `WorkflowStage` | `stage` | Always `Intake` on create |
| Initial status | `Status` | `status` | Always `Active` on create |
| Jotform submission ID | `JotformSubmissionId` (text) | `jotformId` | Written by the Jotform → SharePoint integration for Graphic Design Requests; shown as "GDR #…" (docs/GDR_AUTOMATION.md) |
| Source email (flagged) | `SourceEmailId` (text) | `sourceEmailId` | Written by the Flag to file flow (Flow B2) when it creates an activity from a flagged email: the email's internetMessageId. Re-flagging the same email finds this activity instead of creating another. Shows a "From flagged email" tag (docs/GDR_AUTOMATION.md) |

## Conditional mapping

| Trigger | Fields written | Loaded back into Hub | v14 result |
|---|---|---|---|
| Ticketed Event | `TicketedEvent`, `TicketPlatform`, `TicketPrice`, `Capacity`, `TicketURL` | `ticketed`, `ticketPlatform`, `ticketPrice`, `capacity`, `ticketUrl` | Added missing submission inputs and mapping |
| Loaded Rewards | `Brand`, `BusinessStream`, optional `LoadedRewards` / `IsLoaded` flag, `AppRequired`, `NewsletterRequired`, `AppHeading`, `AppShortDescription`, `AppDescription`, `BookingURL`, `LoadedBasePrice` | `loadedRewards` plus corresponding Loaded fields | Membership is recognised from the dedicated flag, Primary Brand, Marketing Funnel or Loaded department, so a supplier brand does not exclude a real Loaded activity |
| POS required | `POSUpdateRequired`, `PosStatus`; update notes are stored in a tagged section of `Description` until a confirmed `POSNotes` column exists | `posRequired`, `posStatus`, `posNotes` | Checkbox reveals Updates Required only when selected; activity-detail saves are scoped to the visible record |
| Marketing support | `Channels`, `GoogleAdsEligible` | `channels`, `googleAdsEligible` | Section hidden until selected, read mapping added |
| Artwork/design required | `AssetsNeeded`, `AssetTVsDetail`, `AssetNewsletterDetail`, `DesignStatus` | `assetsNeeded`, asset details, `designStatus` | Section hidden until selected, missing detail inputs and read mapping added |
| Supplier or product involved | Schema-discovered `<Supplier internal name>LookupId`, `<Product internal name>LookupId`, plus `SupplierInvolved` when available | Lookup ID and display value for `supplierLookup` / `product` | Options are loaded from the lists targeted by the actual SharePoint Lookup column definitions. The Hub disables the selector and names the missing setup when a column is not a lookup. |

## Confirmed defects found in the audit

1. `Channels` and `AssetsNeeded` were submitted but never read back, so they could not drive later workflow. v14 reads them.
2. `TicketPlatform`, `TicketPrice`, `Capacity`, and `TicketURL` were read but could not be entered in Activity submission. v14 adds a ticketed-only section.
3. JavaScript referenced `fAssetTVsDetail` and `fAssetNewsletterDetail`, but those inputs did not exist. v14 adds them and reveals them only for the matching selected asset.
4. The form did not reject an End Date before Start Date. v14 validates both Activity and Key Date ranges.
5. Key Dates silently ignored a selected End Date if the Calendar Reference list did not contain a matching End Date column. v14 stops with a specific schema error instead of converting a multi-day date into a one-day date.
6. Loaded-only filtering incorrectly depended only on Primary Brand = Loaded Rewards. v16 also recognises the Loaded flag, Marketing Funnel and department, preserving supplier brands such as Brown Forman.
7. Activity-detail saves gathered fields from hidden and visible activity views together, and `POSNotes` could be silently skipped because the SharePoint column is unconfirmed. v16 scopes saves to the visible activity and stores POS notes reliably in a tagged Description section.
8. Activity-detail saves still resent every displayed value, including unchanged blank values such as `Assignee`, which could make SharePoint return a generic HTTP 500. v17 records each field's original value, sends only changes, and retries a generic multi-field failure one field at a time to identify the real culprit.
9. Hyperlink or image column objects could become a literal `[object Object]` URL and generate a 404. v17 normalises SharePoint URL, hyperlink and image values before rendering.

## Bulk import mapping

The admin-only HTML importer accepts reviewed CSV rows and creates the required core fields first: `Title`, `Venue`, `ActivityType`, `Start`, `End`, `WorkflowStage = Intake`, `Status = Active`, and `Description`. It then patches only optional columns that exist in the live schema. A failed optional field is reported against the created item without losing the core Intake record. Duplicate checks use the persistent `ImportRef` in Description first, then the same normalised title, venue and overlapping dates.

## Still requiring a live SharePoint schema check

The Hub retries activity creation after removing optional fields that SharePoint rejects. That prevents a whole submission failing, but it does not prove every optional column exists. The next authenticated test should submit one controlled record containing every conditional section, note any fields the success message says were skipped, and compare those names with the list column output.

## Design Requests list (GDRs and WDRs)

Created from **Admin & Schema → Design Requests list (GDRs and WDRs)**. The OS finds it by name (`LIST_IDS.designRequests`, resolved at sign-in). It's written by the Power Automate flows in `docs/GDR_AUTOMATION.md`. One activity can have many design requests.

| Column | Internal name | Type | Notes |
|---|---|---|---|
| Title | `Title` | Text | The GDR's project title |
| GDR Number | `GdrNumber` | Text, indexed, unique | The Jotform submission ID. Used to update instead of duplicate. |
| Venue | `Venue` | Choice | Same choices as Activities. Mapped from the form's venue code. |
| Venue Code | `VenueCode` | Text | The code the form sent, e.g. WBC |
| Requester Name / Email | `RequesterName`, `RequesterEmail` | Text | |
| Details / Content | `Details`, `Content` | Multi-line text | |
| First Draft Due / Final Version Due / Expected Delivery | `FirstDraftDue`, `FinalVersionDue`, `ExpectedDelivery` | Date | |
| Received Date | `ReceivedDate` | Date and time | When the Jotform email arrived |
| Activity | `Activity` | Lookup → Activities | The linked activity |
| Suggested Activity | `SuggestedActivity` | Lookup → Activities | A suggested match, never linked automatically |
| Request Type | `RequestType` | Choice (GDR, WDR), default GDR | GDR = Graphic Design Request, WDR = Web Design Request. Shown as "GDR #…" / "WDR #…". A WDR's activity is a Website Update (web queue), and Request artwork goes to the web owner |
| Required Output | `RequiredOutput` | Multi-line text | WDR only: the form's Required Output (value_64), e.g. "Website Updates, Web Design" |
| Loaded Rewards | `LoadedRewards` | Yes/No | WDR only: "Do you need this for Loaded Rewards?" (value_45). Yes marks the new activity Loaded Rewards |
| Status | `Status` | Choice | New, Suggested, Linked, In design, Artwork received, Closed |

## OS Settings list (shared matching rules)

Created from **Admin & Schema → OS Settings list**, which adds any missing rows with default values and never overwrites a value already set. The OS owns the list. The Power Automate flows read it by name: GDR Flow A, and the Venue Activation Booklet check.

| Title (key) | Value | Default |
|---|---|---|
| `Match_StopWords` | JSON array of words that never count as a matching key word | the built-in list in `docs/GDR_AUTOMATION.md` |
| `Match_MinWordLength` | Number. Shorter title words are ignored. | `3` |
| `Match_DateWindowDays` | Number. Days either side of an activity's dates (its whole month, for booklet activities) within which a deadline suggests a match. | `14` |

Columns: `Title` (key), `Value` (multi-line text holding JSON), `Notes` (plain-English help).
