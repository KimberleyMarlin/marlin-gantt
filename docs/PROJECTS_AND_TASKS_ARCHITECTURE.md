# Projects, tasks, priorities and dependencies: audit and architecture

**Owner:** Kim · **Written:** 7 Dec 2026 · **Status:** Proposed. Waiting on Kim's answers to the decisions in §13. Nothing in this document is built yet.
**Brief:** "Marlin OS: Unified Project Workspaces and Task Management" (Kim, 7 Dec 2026).
**Checked against:** `main` @ `b921fda` (#198). Line numbers refer to `index.html` at that commit.

This is an evolution of what exists. There's no new task list, no second app and no parallel navigation. The aim is one coherent system:

- Projects organise the work.
- Priorities set importance.
- Dependencies set readiness.
- Assignments set responsibility.
- My Work brings those together.

---

## 1. What we already have

### 1.1 SharePoint lists involved

| List | `LIST_IDS` key | What it holds today | Who reads it |
|---|---|---|---|
| Tasks & Job Tickets | `myTasks` (`8dd02125…`) | Shared team tasks and job tickets | Everyone signed in (all rows are fetched) |
| My Tasks (Personal) | `personalTasks` (`d44e7911…`) | Kim's private tasks | Kim only: fetch gated by `canAccessPanel('personaltasks')` |
| Projects | `projects` (`fade78c7…`) | Projects | Roles that can open Projects (fetch-gated) |
| Marketing & Activations 2026 | `campaigns` | Activities | Everyone; filtered by venue in the browser |
| Design Requests | found by name | GDRs and WDRs from Jotform (written by Power Automate) | Everyone |
| Comments | `comments` | Comments on activities only (`CampaignId`) | Everyone; private comments filtered in the UI |
| Hub User Prefs | `hubUserPrefs` (**null**) | Designed in My Work Plan 1.5, code built in #129. **The list was never created**, so preferences live only in each browser | n/a |

### 1.2 Task data today

**Personal Tasks.** Load at `loadPersonalTasks` L16206, save at `savePersonalTask` L16386.

| Area | Fields |
|---|---|
| Core | `Title`, `Status` (Not Started / In Progress / Blocked / Done / Converted), `Priority` (Critical / High / Medium / Low / blank), `DueDate`, `Notes` |
| Blocked | `BlockedReason` |
| Hierarchy and links | `ParentTaskId` (one level of subtasks), `ProjectId` (number), `LinkedActivityId` |
| Priority and order | `SortOrder` (drag order), `Sequence` (Choice: Now / Next / Later / Parked, the #198 horizon) |
| Email source | `Source`, `EmailSender`, `EmailLink`, `EmailMessageId` |

- **Drag reorder** works within siblings only (`ptDrop` L16631). It renumbers that sibling group in steps of 10.
- **Bulk actions:** set parent, priority, done, delete.
- **Converting to a shared task:** `convertPersonalTaskToShared` L16470 is idempotent, keyed on `ConvertedFromPersonalTaskId`.

**Shared tasks (Tasks & Job Tickets).** Load at `loadTasks` L15747, save at `saveTask` L15865 through `postSharedTask` L15725.

| Area | Fields |
|---|---|
| Core | `Title`, `Status`, `Priority`, `TaskType` (General, Design Asset, Web Update, Social Post, EDM / Newsletter, Paid Ad, POS Update, Print / Signage, Admin), `DueDate`, `Notes` |
| Assignment | `AssignedTo` (an email as text) |
| Links | `Campaign` lookup (`CampaignLookupId`), `Venue` (text, with a fallback to Notes) |
| Read but never set in the shared UI | `BlockedReason` |
| Other | `Platform`, `AssetSpec`, `ConvertedFromPersonalTaskId` |

- **Missing entirely:** ProjectId, subtasks, ordering, drag, bulk actions, dependencies, comments, history.
- **No Status selector on the form.** Tasks only toggle Done ↔ Not Started, or Blocked through the My Work row menu.

**Projects.** Load at `loadProjects` L17801, save at `saveProject` L17958.
- **Fields:** `Title`, `Status` (Not Started / In Progress / On Hold / Done), `Priority`, `Owner` (display name as text), `DueDate`, `Progress`, `Phase`, `Notes`.
- **Missing:** members, venue, department, workstream or folder, start date.
- **UI:** a card grid (`renderProjects` L18036) with a modal editor (`openEditProject` L17853, no tabs). The modal links and unlinks activities through `Campaigns.ProjectId`, and links Kim's personal tasks.
- **Shared tasks reach a project only indirectly,** through their linked activity.

**Activities and Design Requests** stay their own canonical records:
- Activities have `ProjectId`, owner, designer, stage, venue and department (SharePoint column `Departement`, typo intended).
- Design Requests link to an activity (`ActivityLookupId`).
- Neither is copied into a task list.

### 1.3 Views that show tasks

| View | Code | Data |
|---|---|---|
| My Work (the home page) | `renderMyWork`, `myWorkItems` L15205 | Personal tasks (Kim), shared tasks assigned to me, unassigned shared tasks (admin/management), activities needing me. Buckets, Today's 3, custom buckets, per-row menu (Plan 2.5) |
| Personal Tasks | `personaltasks` panel | Manage, bulk-edit and subtask page (reached from My Work) |
| Team Work Register | `mytasks` panel, queue chips L15583 | Shared tasks |
| Team Queues | `renderDesign` L13701 | Shared tasks grouped by TaskType |
| Workload | `renderWorkload` L9746 | Activities in progress plus open shared tasks, grouped by person |
| Dashboard widgets | L8396+ | `myWorkItems()`, `MY_TASKS`, `PROJECTS` |
| Projects | `renderProjects` | Projects plus linked activities and personal tasks |
| Gantt / Calendar | Schedule sub-views | Activities only |

### 1.4 Preferences today

All of these are stored per browser in `localStorage`. They are lost on another device, or when the cache is cleared.

| Preference | Storage key |
|---|---|
| My Work layout (buckets, placement, order, Today's 3, collapsed) | `marlin_mywork_<email>` (`myWorkPrefsKey` L14987) |
| Dashboard widget layout | `marlin_dash_layout_<email>` |
| Inbox and notification read state | `marlin_inbox_read_<email>`, `marlin_read_notifs_<email>` |

The sync to Hub User Prefs is written (`syncHubUserPrefsNow` L15005, `loadHubUserPrefs` L15032). It is switched off because the list doesn't exist.

### 1.5 Permissions today

- **Roles:** `resolveRole` L3324, `ROLE_CONFIG` L3214, `rolePermissions` L6947, `canAccessPanel` L6958.
- **Gated at fetch:** Personal Tasks and Projects are only loaded for roles allowed to see them.
- **Fully loaded for everyone:** Activities, shared tasks and comments. Venue filtering, budget zeroing and private comments are applied in the browser (TECH_DEBT: "Financial data is not yet separated at the SharePoint layer", SAFE-04).
- **The real data boundary is SharePoint list permissions.** The OS is a browser app using each person's own Microsoft sign-in, so it can never show more than SharePoint lets that person read, and it can't hide rows that SharePoint returns.

---

## 2. Reuse, extend, missing

**Reuse as is**
- Tasks & Job Tickets as the canonical shared task record. Its job-ticket flows, Team Queues, approval tickets, assignment emails and the activity link all keep working.
- The Projects list, and `ProjectId` on Activities and Personal Tasks.
- The #198 horizon (`Sequence`), `SortOrder` drag order and `BlockedReason`.
- My Work as the personal dashboard (decided 17 Nov: My Work is home), including its buckets, Today's 3 and row menu.
- `mwPatchTaskField` L15502: optimistic single-field writes to either list.
- `patchImportOptionalFields` L19755: field-by-field fallback, so a missing column never loses a save.
- Personal → shared conversion (idempotent, keeps a link back).
- Admin & Schema column creation (`SCHEMA_KNOWN_GAPS`, `SCHEMA_CHOICE_ENSURE`, `createSchemaColumn`).
- The people picker (`M365_USERS`, `populateAssignDropdowns`).
- The Hub User Prefs code (#129).

**Extend**
- **Tasks & Job Tickets:** add ProjectId, Item, Action, ordering, horizon, subtasks, checklist, waiting-on, dependencies, task owner, approver, contributors, start date, and the extra status choices.
- **Projects:** add workstream (folder), venue, department, members, project rank, kind (project or ongoing workstream), start date and completion criteria.
- **Comments:** key comments by any item (task, personal task, project), not just activities. This also becomes the activity history and action log.
- **Projects panel:** becomes the project library, navigator, tabs and workspace.
- **My Work:** gains readiness-aware sections and explained recommendations.
- **Workload:** gains readiness and bottlenecks.

**Missing (new code, no new task data store)**
- A spreadsheet-style editable grid.
- Expandable rows with checklists.
- Dependency graph, readiness calculation and cycle check.
- Project tabs and navigator.
- Per-user column layouts.
- A project-level Gantt for tasks.
- Explained recommendations.

---

## 3. Conflicts and technical debt to deal with on the way

| # | Issue | Where | Least disruptive fix |
|---|---|---|---|
| C1 | **Bug:** two elements share the id `ptStatus`. Photo Tagging writes status text into the Personal Task Status dropdown and wipes its options, so the next personal task save reads an empty status | L1929 and L2125; used at L7118/7270/7276/7354 | Rename the Photo Tagging one to `photoTagStatus` (PR 1) |
| C2 | Two task lists with different shapes (category, project link, assignee, activity link) | §1.2 | Keep both. Add the same new columns to both with the **same names**, and read them through one shared mapping helper |
| C3 | Naming inversion: Choice `Sequence` holds the horizon, while `SortOrder` holds the order but maps to `.sequence` in memory | Personal Tasks (#198) | Don't rename the SharePoint columns. Use the same column names on the shared list. In code, introduce `horizon` and `order` names in the shared helper |
| C4 | Status vocabulary drifts: Done vs Complete vs Completed, an unused 'Normal' priority, "Unblock" resetting to Not Started and losing In Progress | L15053, L15268, L9764, L15523, L15617 | One `TASK_STATUS` module with a normaliser. Keep the stored values (`Done` stays `Done`, displayed as "Complete"). Add In Review, On Hold and Cancelled as new choices. "Unblock" returns to the status before Blocked |
| C5 | The brief wants a numeric Priority, but `Priority` is already the Critical/High/Medium/Low label | Both task lists, Projects | Numeric priority is the order (`SortOrder`), shown as "Priority 1, 2, 3…". The existing label stays, renamed in the UI to **Urgency** as an optional column. Nothing is overwritten (decision D2) |
| C6 | Shared tasks have no project link | — | Add `ProjectId` (number, same as Activities and Personal). Tasks linked through an activity also show in the project, marked "via activity" |
| C7 | `isAssignedToMe` treats unowned activities as everyone's, so they flood every My Work | L18259 | Show unowned activities only in the "Unassigned" bucket, for admin/management (decision D6) |
| C8 | Workload keys people by name for activities and by email for tasks, so one person appears twice | L9752–9766 | Resolve both through `M365_DIRECTORY` to an email key (PR 7) |
| C9 | Bulk personal actions swallow failures | L16624/16691/16702/16712 | Count failures and report them, the same way the new grid's save indicators work |
| C10 | Hub User Prefs list never created | `LIST_IDS.hubUserPrefs:null` | Create it in PR 1 (needs Kim's OK, decision D4). Every preference in this design lives there |
| C11 | Comments are keyed by activity only, and read state is per browser | L4647 | Add an `ItemKey` column. Existing comments keep `CampaignId` and still load |
| C12 | `landingPanel` and `ROLE_CONFIG.defaultPanel` are never written or read | L5274, L3214 | Wire `landingPanel` through Hub User Prefs in PR 2 |
| C13 | Gantt and Calendar show activities only | Schedule | Leave them as they are. Project task Gantt is a project view (PR 8); activities linked to a project show there too |

---

## 4. Architecture

### 4.1 One canonical record per thing

| Thing | Canonical record | Shown in |
|---|---|---|
| A piece of shared work | **Tasks & Job Tickets** item | My Work, project workspace, Team Queues, Team Work Register, Workload, venue/department filters, Gantt (project view), dependency views |
| A private task (Kim) | **Personal** item | My Work, Personal Tasks, Kim's view of a project |
| A project or workstream | **Projects** item | Library, navigator, tabs, workspace, My Work "My projects", dashboard widgets |
| An activity | **Campaigns** item | Calendar, Gantt, Activities, and the project workspace (linked) |
| A design or web request | **Design Requests** item | Team Queues, the activity, and the project (through its activity) |
| A comment, note or action-log entry | **Comments** item, keyed by `ItemKey` | Expanded row, project Activity tab, Inbox |
| Anyone's layout, favourites, recents, open tabs, personal order | **Hub User Prefs** row (one per person) | That person only |

Rules:
- **No dashboard stores tasks.** Every view reads the same in-memory `MY_TASKS`, `PERSONAL_TASKS`, `PROJECTS` and `EVENTS`, and writes back to the one item.
- **Work that spans projects** has a `ProjectId` for its home project, and dependency links to work in other projects. It's never copied.
- **A standalone task** is a task with no `ProjectId`. Moving it into a project is a one-field change, so its ID, history and links stay intact. For a *personal* task moving into a *shared* project, the existing conversion is used: the new shared item records `ConvertedFromPersonalTaskId`, and the personal item is marked Converted, so nothing is lost (decision D1).
- **Shared work never depends on a private personal task.** The dependency picker doesn't offer private items on shared tasks, so private titles can't leak through relationships.

### 4.2 Hierarchy

Department → Workstream → Project → Milestone → Task → Subtask → Checklist item. Every level is optional.

| Level | Stored as |
|---|---|
| Department | The existing department values (`Departement` on Activities, `BUSINESS_STREAM_OPTIONS`) copied as text onto the project. No new classification |
| Workstream (folder) | `Workstream` text on the project. The navigator groups by it |
| Project, or ongoing workstream | A Projects item. `ProjectKind` = Project (has completion criteria) or Ongoing |
| Venue | The existing venue names (`BRAND_OPTIONS` / `VENUES_DATA`) as text. A project can name one venue, several (comma-separated), "All Venues", or none (group-wide) |
| Milestone | A task with `IsMilestone = Yes`. It's complete when its own status is Complete. Other tasks can depend on it |
| Task | A shared (or personal) task item with `ProjectId` |
| Subtask | A full task item with `ParentTaskId`. It has its own assignee, due date, priority and dependencies. One level deep, matching Personal Tasks today |
| Checklist item | An entry in the task's `Checklist` JSON column. Lightweight: text, done, done date, done by, and an optional "current action" flag. Not a task record |

### 4.3 What, Item, Action

| Column | Meaning | Stored in |
|---|---|---|
| What | The requirement or outcome | `Title` (existing) |
| Item | The venue, asset, campaign or component | `ItemRef` (new text). Suggested from Venue or the linked activity, never forced |
| Action | The immediate next step | `NextAction` (new text), optionally pointing at a checklist item |

**Completing an action is not completing the task** (brief §9).
- The row has two different controls: **✓ action** and **Complete**.
- **✓ action** writes an action-log comment ("Action done: Email Ben requesting requirements", with date and person) and clears `NextAction`. It then asks one question: what now?
  - pick the next checklist item or subtask, with the first open one suggested
  - type a new action
  - **Waiting on…**, which sets `WaitingOnType`, `WaitingOn` and `FollowUpDate`
- **The task's Status is unchanged.** Only **Complete** completes the requirement.
- **When the wait is resolved** ("Response received"), the waiting fields clear, a log entry is written, and the next action is suggested.

### 4.4 Priority, horizon, status and readiness

| Concept | Meaning | Stored | Who changes it |
|---|---|---|---|
| Project priority | Importance across projects | `ProjectRank` (number) on Projects | Project owner or admin |
| Task priority | Order within a project, shown as 1, 2, 3… | `SortOrder` on the task (existing on Personal; new on Shared) | Anyone who can edit the project |
| Personal order | My order across all my work | My Work's existing `order` preference in Hub User Prefs | Me only. It never changes the shared order |
| Horizon | Now / Next / Later / Parked | `Sequence` (existing on Personal; same name on Shared) | Task editors |
| Urgency | The old Critical / High / Medium / Low | `Priority` (unchanged) | Optional column |
| Status | Workflow state | `Status` (stored values kept; new choices added) | Task editors |
| Readiness | Can it be worked on now? | **Calculated, never stored** | Nobody: it follows the data |

**Numeric priority rules:**
- The displayed number is the task's position in the project's `SortOrder` (dense: 1, 2, 3).
- Typing `2` into a row moves it to position 2 and shifts the others down. Only the rows that move are re-saved, using gaps of 10 the way `ptDrop` does today.
- Duplicates can't exist, because the number is a position.
- Two tasks saved at the same moment with the same `SortOrder` are ordered by created date, and the next reorder tidies them up.

**Status** (display → stored):
- Not started → `Not Started`
- In progress → `In Progress`
- In review → `In Review` (new)
- Blocked → `Blocked`
- On hold → `On Hold` (new)
- Complete → `Done`
- Cancelled → `Cancelled` (new)
- Personal `Converted` is shown as "Moved to shared".

**Readiness** is worked out each time it's needed by `computeReadiness(task)`, in this order:
1. Status is Complete, Cancelled or On Hold → not actionable (shown as that status).
2. Status is Blocked → **Blocked by an issue** (shows `BlockedReason`).
3. Any **required** prerequisite isn't complete:
   - a task → **Waiting on another task**
   - a project or milestone → **Waiting on another project**
4. `WaitingOnType` is set → **Waiting on a person**, **approval**, **information or resources**, **access** or **a technical integration**, with `WaitingOn` and the follow-up date.
5. Otherwise → **Ready**.

Because readiness is calculated, completing a prerequisite makes its dependants Ready on the next render, and re-opening it puts them back to Waiting. There's nothing to keep in sync, and **dependants are never marked complete automatically**.

### 4.5 Dependencies

- **Stored on the dependent task** in `DependsOn` (multi-line plain text, JSON), for example: `[{"ref":"T:123","required":true},{"ref":"P:7","required":true,"note":"Needs the SharePoint folder"}]`.
- **Ref types:**
  - `T:<id>`: a shared task, subtask or milestone, in any project
  - `P:<id>`: completion of a project
  - `PT:<id>`: a personal task. Only allowed on personal tasks
- **People, approvals, information, resources, access and integrations** are recorded with `WaitingOnType` and `WaitingOn`, not as refs. `WaitingOn` takes an email for staff or a plain name for **external contacts** (e.g. "Ben (landlord)"), so no OS account is needed.
- **Reverse links are calculated.** "Unlocks", "holding up these projects" and "what becomes ready" come from a reverse index built on load. Nothing is stored twice.
- **Cycle prevention:** before saving a new link, the OS does a depth-first search over all loaded tasks and projects. Cross-project links count, and so does the implicit "a project depends on all its tasks" rule. The OS refuses the save and names the loop, e.g. "This would make A wait on B, which already waits on A through *Weekly Venue Reporting*".
- **Permissions:**
  - A prerequisite the viewer can't read shows as "Restricted item (owner: name)", with no title or details.
  - Private personal refs are never resolvable by anyone else (see §4.1).
  - Budget fields are never copied into tasks or comments.

### 4.6 People and accountability

| Role | Field |
|---|---|
| Project owner | `Owner` on Projects (existing, display name; we'll also store `OwnerEmail`) |
| Project members | `Members` (emails, `;`-separated) on Projects |
| Task owner | `TaskOwner` (email, new). Defaults to the creator. This is who owns the requirement |
| Assignee (does the current action) | `AssignedTo` (existing). Keeps its meaning in queues, My Work and assignment emails |
| Contributors | `Contributors` (emails) |
| Approver | `Approver` (email). Items In Review with me as approver appear under "Awaiting my approval" |
| Who resolves a wait | `WaitingOn` (email or external name) |

Ravenswood example:
- Kim is `TaskOwner` and `AssignedTo`.
- While she waits on Ben, `WaitingOn` is "Ben", and Kim stays the owner and assignee.
- Her My Work shows the task under "Waiting on others" with the follow-up date. If Ben is staff, it also shows in Ben's My Work under "Others are waiting on me".

### 4.7 Preferences (Hub User Prefs, one row per person)

The same `PrefsJson` the My Work layout already uses gains these keys:

| Key | Holds |
|---|---|
| `favProjects` | Favourite projects |
| `recentProjects` | The last 10 opened |
| `openTabs` | Open project tabs and the active one |
| `navCollapsed` | Navigator collapsed or open |
| `gridLayouts[projectId or "default"]` | Columns, widths, order, sort, group-by, collapsed groups |
| `landingPanel` | The page you land on |

My Work `order` stays the personal priority. It is shared-safe because it's per user. This is the only place personal state lives. Shared data never goes in it.

### 4.8 Columns to add (all optional; created from Admin & Schema)

Text and number types are used wherever a Choice would make saves fail when a new value turns up (the same reasoning as `Venue` in TECH_DEBT). Every write goes through `patchImportOptionalFields`, so a missing column skips that field and says so instead of failing.

**Tasks & Job Tickets**

| Column | Type | Notes |
|---|---|---|
| `ProjectId` | Number | Same as Activities and Personal |
| `ItemRef` | Single line | "Item" |
| `NextAction` | Single line | "Action" |
| `SortOrder` | Number | Task priority |
| `Sequence` | Choice (Now, Next, Later, Parked) | Same name and values as Personal (#198) |
| `ParentTaskId` | Number | Subtasks |
| `IsMilestone` | Yes/No | |
| `Checklist` | Multiple lines, plain | JSON |
| `DependsOn` | Multiple lines, plain | JSON |
| `WaitingOnType` | Single line | Person / Approval / Information / Resources / Access / Integration |
| `WaitingOn` | Single line | Email or external name |
| `FollowUpDate` | Date | |
| `TaskOwner` | Single line | Email |
| `Approver` | Single line | Email |
| `Contributors` | Multiple lines, plain | Emails |
| `StartDate` | Date | Gantt |
| `Status` choices | Add In Review, On Hold, Cancelled | Through `SCHEMA_CHOICE_ENSURE` |

**Personal (My Tasks):** `ItemRef`, `NextAction`, `Checklist`, `DependsOn`, `WaitingOnType`, `WaitingOn`, `FollowUpDate`, `StartDate`, `IsMilestone`, and the same three Status choices. It already has `SortOrder`, `Sequence`, `ParentTaskId`, `ProjectId` and `BlockedReason`.

**Projects:** `Workstream`, `ProjectKind`, `Venue`, `Department`, `Members`, `OwnerEmail`, `ProjectRank` (number), `StartDate`, `CompletionCriteria` (multi-line), and the Status choice `Cancelled`.

**Comments:**
- `ItemKey` (single line): `task:<id>`, `ptask:<id>` or `project:<id>`. Activity comments keep `CampaignId`.
- `EntryType` (single line): Comment, Action, System. Action-log and system entries ("Status → Complete", "Prerequisite completed") are written as `System`, without @mentions or emails. Comments on personal tasks are always written `Private=Yes`.

**New list: Hub User Prefs.** Columns: `Title` (lower-case email), `PrefsJson`, `UpdatedAt`. This is already designed and coded; it only needs creating.

**No other new lists.** In particular there's no separate dependencies list and no checklist list.

---

## 5. Interface proposal

**Navigation (Projects panel)**
- A collapsible **navigator** on the left with a search box and these groups:
  - ★ Favourites
  - Recent
  - My projects (owner or member)
  - Workstreams (folders), with venue and department filters
  - All projects
  It folds to an icon rail. Its state is remembered per person.
- **Open-project tabs** sit in a slim strip under the top bar. The strip appears only when at least one project is open.
  - The first two tabs are fixed: **My Work** and **All work** (every task I'm allowed to see, filterable).
  - Opening a project adds a tab. × closes the tab without touching the project.
  - Tabs, the active tab and the last view of each project are remembered across reloads and devices.
- **Deep links** follow the existing query style, e.g. `?panel=projects&project=42&task=315`. Links from My Work, dependencies and Inbox use them.
- **Project library:** the "All projects" view is a compact searchable table (not cards): name, workstream, owner, project priority, status, progress, next due, blocked count, and ★.

**Project workspace**
- **Opens straight onto the task list.**
- **Secondary view chips:** Overview · Board · Gantt · Calendar · People · Files · Activity.
  - **Files** reuses the activity Job Folder links and SharePoint links stored on the project.
  - **Board** groups by Status.
  - **Gantt** uses `StartDate` and `DueDate` plus linked activities, with dependency lines in a later pass.
- **The header is one line:** project name, owner, project priority, progress (e.g. "12/20 · 3 blocked · 2 waiting"), ★, and an overflow menu (edit, members, archive).

**Grid (the default view)**
- **Default columns (match Kim's Excel workbook, received 7 Dec 2026):** Item · Dependant on · Action · Assignee · Priority · Due Date, then Status.
  - **Item** is the row's main text (stored in `Title`). The separate "What"/`ItemRef` split becomes optional: off by default, and available from the column chooser.
  - **Dependant on** shows the `DependsOn` links as chips. It can be filled from the start (typed text is kept as a note until it's linked to a real task), so it ships in PR 3 as display and text. The cross-project picker and readiness still come in PR 6.
- **Flipping through projects like workbook sheets:** a tab strip of open projects, in the order Kim sets, with ‹ › arrows and a "…" overflow menu, and **+** to add a project.
  - Seed tabs from Kim's sheets: Google reviews Platform, Image Tagging, Facebook, Hotel Darwin Website, TikTok, WBC, Market City Tavern, Ravenswood (and the rest of the workbook).
  - **TEMPLATE** becomes "New project from template": it copies a template's starter rows and columns into the new project.
- **Optional columns:** Due, Start, Now/Next/Later, Task owner, Contributors, Approver, Venue, Department, Waiting on, Dependencies, Unlocks, Blocker reason, Checklist (2/6), Urgency, Notes, Resources, Last updated, Readiness.
- **Column chooser:** show, hide, drag to reorder, drag edges to resize. Saved per person per project, with a personal default.
- **Editing:**
  - Click or Enter to edit a cell. Enter saves and moves down; Tab saves and moves right; Esc cancels. Arrow keys move.
  - Assignee and Status open small pickers.
  - Typing in the empty bottom row creates a task.
- **Paste from Excel:** tab-separated rows are pasted into the grid. Columns are matched to the visible column order, shown in a confirmation preview with a row count, then created in one go.
- **Rows:**
  - Drag the handle to reorder, which renumbers Priority.
  - Shift or Ctrl-click to select several rows; the bulk bar edits Status, Assignee, Horizon, Due, Urgency or project.
  - Sort and filter on any column.
  - Group by Status, Assignee, Venue, Priority band, Horizon or Readiness, with collapsible groups.
- **Save state per cell:**
  - a faint dot while saving
  - nothing once saved
  - a rust "Not saved · Retry" chip if the save failed
  The UI always goes back to the server value on failure, never a fake success (the PR-1 rule from OS_RESET_MASTER).
- **Look:** compact 28px rows, Work Sans, the existing table tokens, rust for blocked or failed, no shadows (the design system).

**Expanded row** (chevron, or Space on a selected row) opens inline under the row:
- Checklist, with "make this the current action"
- Subtasks (mini grid)
- Notes
- Waiting on and follow-up
- Dependencies: Waits on / Unlocks, as links
- Blocker reason
- Comments
- Files and links
- Activity history (the action log plus system entries)

The parent row shows checklist progress (2/6) and a subtask count.

**My Work (the personal dashboard).** The existing page gains sections above the current buckets, all built from the same records:
- **Do next:** my top Ready items. Ranked by my personal order if I've set one; otherwise by project priority, then task priority, then due date. Each item carries a one-line reason, e.g. "Unlocks 3 tasks in 2 projects · due Fri · Priority 1 in Weekly Venue Reporting".
- In progress
- Awaiting my approval: tasks where I'm the approver and the status is In Review, plus the existing Submissions approvals
- Waiting on others (with follow-up dates; overdue follow-ups are flagged)
- Waiting on other work
- Blocked, needs intervention
- Due soon
- My projects, Favourites, Recent

Rules:
- **The ranking never rewrites anything.** It suggests, and explains why.
- **If my top-priority task isn't Ready,** Do next shows the next Ready one and says "Priority 1 *X* is waiting on *Y*".
- **Managers** get a **Team** tab: open work per person by readiness, overdue items, and bottlenecks (tasks with the most dependants not complete). It's limited to the roles already allowed Workload.

---

## 6. Permissions and security

- **No new access is introduced.** Who can open Projects, Personal Tasks and Workload stays as `canAccessPanel` decides today, and fetch-level gating is kept.
- **The data boundary is SharePoint.**
  - Tasks & Job Tickets is readable by Hub users, so **don't put confidential management content in shared tasks**.
  - Truly confidential projects stay in Kim's personal list, or wait for a restricted-list design (decision D3).
  - This is the same position as the existing SAFE-04 work. The OS doesn't pretend otherwise.
- **Nothing sensitive in descriptions:** budgets are never copied into tasks, comments or logs, and the dependency and "Unlocks" views show only the title, status and owner of the linked item.
- **No credentials in task text.** The Hotel Darwin DM bot test case records *that* a Page token is needed and who provides it, never the value. Keys go into the environment's secrets (existing rule).
- **Personal tasks:**
  - never appear in anyone else's views
  - can't be referenced from shared tasks
  - their comments are always private

---

## 7. Migration and rollback

**Additive only:**
- New optional columns and three new Status choices.
- One new settings list (Hub User Prefs).
- No column renames, no value rewrites, no deletes.

**No bulk data migration:**
- Shared tasks get a `SortOrder` the first time someone reorders a project; until then they're ordered by created date.
- Existing projects get workstreams when someone files them.
- Shared tasks currently linked to a project only through an activity show in that project as "via activity". Pressing "Add to project" writes `ProjectId`.

**Feature flag:** `PROJECT_WORKSPACES` (`'off' | 'kim' | 'admins' | 'all'`), so the new Projects workspace can be turned on for Kim first. My Work changes sit behind the same flag.

**Rollback:**
- Revert the PR, or set the flag to `'off'`. Existing screens are untouched by phases 2–6.
- New columns can stay, because nothing old reads them.
- If a choice addition misbehaves, the old values are still valid.
- Hub User Prefs falls back to `localStorage` when unreachable (existing behaviour).

**Checks before and after each schema PR:** Admin & Schema shows each column as present or missing. A reload test confirms existing tasks, links and order still load the same.

---

## 8. Phased pull requests

The order follows the brief, adjusted for prerequisites. Priorities move earlier because the grid's Priority column needs `SortOrder`. Dependencies come before the dashboard because the dashboard depends on readiness.

| PR | Scope | Depends on | Independently testable by |
|---|---|---|---|
| **0** | This document | — | Review |
| **1. Foundations** *(built on branch, 7 Dec 2026: Hub User Prefs card + lookup by name, §4.8 columns in Admin & Schema plus `IsTemplate` on Projects, status choices, `TASK_STATUS`/`normaliseTaskStatus`, `taskModel()`, `PROJECT_WORKSPACES` flag with a Kim-only preview; C1 fixed by renaming the Photo Tagging div to `ptTagStatus`)* | Fix C1 (`ptStatus` id clash). Create Hub User Prefs from Admin & Schema (after Kim's OK). Add every column in §4.8 to `SCHEMA_KNOWN_GAPS` and every new choice to `SCHEMA_CHOICE_ENSURE`. Add the shared `TASK_STATUS` normaliser and a `taskModel()` mapping helper for both lists, with no visible change. Add the `PROJECT_WORKSPACES` flag | — | Personal Task status survives a Photo Tagging visit. Layout syncs across two browsers. Admin & Schema lists the new columns. All existing screens are unchanged |
| **2. Navigator and tabs** | Project library table, navigator, favourites, recent, open tabs, deep links, `landingPanel`. Projects gain workstream, kind, venue, department, members, rank and start date in the editor | 1 | Open, close and reopen tabs across a reload and on a second device. Search. Favourites |
| **3. Project task list** | Grid with the default columns, add row, inline edit, Assignee and Status pickers, column chooser and layouts, save-state chips. Shared tasks with `ProjectId`, plus Kim's personal project tasks (lock icon). "Via activity" rows. Numeric priority (drag and type) | 2 | Create, edit and reorder tasks, then reload. The same task shows in My Work and Team Queues with the edit applied. A forced failure shows "Not saved · Retry" |
| **4. Grid power** | Keyboard navigation, paste from Excel, multi-select and bulk edit, sort, filter, group and collapse | 3 | Paste 5 rows from Excel. Bulk-assign 3 rows. Group by assignee, then collapse a group |
| **5. Expandable tasks** | Expanded row, checklist JSON, subtasks on shared tasks, Comments `ItemKey`/`EntryType`, action log, the **✓ action** / Waiting on / Complete flow | 3 | Ravenswood scenario end to end (§10.2) |
| **6. Dependencies and readiness** | `DependsOn` picker across projects, required/informational, waiting-on fields, `computeReadiness`, reverse "Unlocks" index, cycle check, restricted-item handling | 5 | The cross-project chain in §10.3, multiple prerequisites, cycle refusal, reopening a prerequisite |
| **7. My Work and team** | Do next with reasons, the readiness sections, approvals, waiting on others, my projects. Team tab with bottlenecks. Fix C7 and C8 | 6 | Kim's My Work with no project tabs open. A Priority 1 task that's waiting is skipped with its reason shown. Manager sees the Team tab; staff don't |
| **8. Project views** | Overview (progress, milestones, approvals, cross-project links, next recommended action), Board, Gantt (tasks plus linked activities), Calendar, People, Files, Activity | 6 | Each view reflects the same edits as the grid |
| **9. Validation and real projects** | Permission checks signed in as venue, staff and design roles. Persistence and reload tests. Rollback drill. Then enter the real projects (§10.1) and the roadmap project (§10.4) | 1–8 | The §11 checklist passes. Results are recorded in this document |

PRs 4 and 5 can run in parallel after 3. PR 8 can run in parallel with 7.

---

## 9. Code anchors for the work

| Purpose | Where it lives | Change |
|---|---|---|
| List IDs | `LIST_IDS` L2848 | Set `hubUserPrefs` |
| Shared task load/save | `loadTasks` L15747, `saveTask` L15865, `postSharedTask` L15725 | Read and write the new fields through `taskModel()` |
| Personal task load/save | `loadPersonalTasks` L16206, `savePersonalTask` L16386 | Same |
| Generic field write | `mwPatchTaskField` L15502, `patchImportOptionalFields` L19755 | The grid writes cells through these |
| Projects | `loadProjects` L17801, `saveProject` L17958, `renderProjects` L18036, `openEditProject` L17853 | Library, navigator and workspace; the modal becomes the "edit project" form |
| My Work | `myWorkItems` L15205, `renderMyWork`, prefs L14987/L15005/L15032 | New sections; prefs keys in §4.7 |
| Workload | `renderWorkload` L9746 | Readiness and the C8 fix |
| Comments | `loadAllComments` L4647, `postItemComment` ~L4556 | `ItemKey`, `EntryType` |
| Schema tools | `SCHEMA_KNOWN_GAPS` L16737, `SCHEMA_CHOICE_ENSURE` L16830, `createSchemaList` L17663 | Columns and Hub User Prefs |
| Navigation | `showPanel` L6980, `openDeepLinkedActivity` L5550, landing L5274 | Tabs strip, `?project=` links, landing panel |
| Permissions | `canAccessPanel` L6958, `rolePermissions` L6947 | Flag checks only; no change to who sees what |

---

## 10. Real projects for validation

### 10.1 Existing records come first

This session can't read SharePoint list items, so it can't check which of Kim's example projects already exist in the Projects list. PR 9 starts by listing the existing Projects, personal tasks and shared tasks in the OS, and matching each test project to an existing record before creating anything. Nothing is created automatically.

The status labels in the tables below follow the brief's own wording:
- **Proposed**: written up, not built
- **Implemented**: code merged
- **Deployed**: live in the OS
- **Tested**: checked with real data
- **Operational**: working day to day

Facts as of 7 Dec 2026 come from this session's checks.

**GDR / WDR Automation**

| Task | State today | Depends on |
|---|---|---|
| Verify existing setup | Done 7 Dec. Flow A is on; runs on 3 and 4 Dec succeeded | — |
| Confirm Flow A writes Design Requests | Open: check the 3 Dec–4 Dec requests in the OS | Verify setup |
| Resubmit the 6 failed 1 Dec runs | Open | Confirm Flow A |
| Build WDR flow | Proposed (guide written) | Confirm Flow A |
| Build catch-up flow; process historical requests | Proposed. GDR emails are spread across several Outlook folders, so copy them to one folder first | Confirm Flow A |
| Build Flag to file; process historical artwork | Proposed | Catch-up |

**Weekly Venue Reporting**

| Task | State today | Depends on |
|---|---|---|
| Verify Outlook filing rule | Open. The REPORTS folder exists and holds the week 22 emails; the rule itself can't be seen from here | — |
| Confirm sender address | Done: the confirmed sender address is recorded in SharePoint, not here | — |
| Create the SharePoint reporting folder | Open: `WORKING_Marketing Dashboard/Weekly Venue Reports` doesn't exist | — |
| Build attachment-saving flow | Proposed (`docs/REVIEWS_AND_REPORTS_AUTOMATION.md` Flow 2). Its trigger must watch REPORTS, not Inbox | Filing rule, folder |
| Save WBC Week 22 PDF | Open | Flow |
| Verify dashboard listing | Implemented (#152), never tested with a real file | Save PDF |
| PDF extraction (task lives in **Marlin OS Development**) | Missing | Save PDF |
| Import logging (OS Development) | Missing | Extraction |
| Validate extracted figures | Open | Extraction, logging |
| Failed and duplicate import tests | Open | Logging |
| Import historical reports (task lives in **Marketing Reporting**, if that project exists) | Open | Validation |

**Marlin OS Development:** Verify #198 (Kim's three checks) → Audit (this document) → PR 1 → … → PR 9. These are the roadmap rows (§10.4). The PDF extraction task lives here once, and is linked from Weekly Venue Reporting by a dependency, not copied.

**Hotel Darwin DM Bot**

| Task | State today | Depends on |
|---|---|---|
| Identify outstanding configuration | Known: Page access token and Page/IG IDs | — |
| Record external dependency | WaitingOn: whoever holds the Hotel Darwin Meta Business access | — |
| Configure credentials securely | Open: in environment secrets, never in the task | Access |
| Test the integration | Open | Credentials |

### 10.2 Ravenswood notice of damage letter (the §9 scenario)

**Starting point.** What: "Notice of damage letter required" · Item: Ravenswood · Action: "Email Ben requesting requirements" · Kim · Ready.

The checklist has six items: confirm what's needed, email Ben, receive Ben's response, prepare the letter, obtain approval, issue the letter.

1. **Kim sends the email and presses ✓ action → Waiting on Ben,** with a follow-up date of Fri.
   - Readiness becomes "Waiting on a person (Ben)".
   - Status stays In progress, and the What doesn't change.
   - The checklist shows 2/6.
2. **Ben replies and Kim presses Response received.**
   - The suggested action is "Prepare the letter", and Readiness becomes Ready.
3. **Only Complete** closes the requirement. The full action history stays in the Activity log.

### 10.3 Cross-project chain (the §12 scenario)

1. Weekly Venue Reporting: *Save WBC Week 22 PDF* unlocks →
2. Marlin OS Development: *Develop PDF extraction*, which unlocks →
3. Weekly Venue Reporting: *Validate extracted figures*, which unlocks →
4. Marketing Reporting: *Import historical venue performance data*.

Expected results:
- Kim's Do next lists task 1 with "Unlocks 3 tasks across 3 projects".
- Completing task 1 makes task 2 Ready. Task 4 stays Waiting until task 3 is complete.
- Reopening task 1 puts task 2 back to Waiting.
- Adding "task 1 depends on task 4" is refused as a loop.

### 10.4 The roadmap as a project

Once PR 3 is live, PRs 1–9 become tasks in **Marlin OS Development**:
- **What:** the PR scope.
- **Item:** the area (Projects, My Work…).
- **Action:** the next step.
- **Dependencies:** as in §8.
- **Completion is recorded honestly:** "Merged" is a checklist item, then "Deployed", "Tested" and "Operational". The task is only marked Complete once Operational is ticked.

---

## 11. Acceptance tests

**Experience (brief §21)**
1. With no project tabs open, My Work shows Do next, In progress, Awaiting approval, Waiting on others, Waiting on work, Blocked, Due soon, My projects, Favourites and Recent.
2. Find a project by searching the library, open it as a tab, open a second one, close the first, and reload. The second is still open and active.
3. The workspace opens on the task list. Edit What, Item and Action inline, then reload. The values persist.
4. Assign a task and a subtask to different people. Each appears in that person's My Work.
5. Expand and collapse a row. Tick checklist items and the parent shows the new count.
6. Set Priority 3 → 1. The other rows renumber, and the order persists after a reload and on a second device.
7. Now/Next/Later chips from #198 still show and save, on both personal and shared tasks.
8. Block a task with a reason. The reason shows in the row, in My Work and in the dependency views.
9. Link tasks across two projects. Each project shows the link, and "Unlocks" lists the downstream work.
10. Complete a task in the project grid. My Work, Team Queues and the Team Work Register show it complete, because it's one record.
11. Edits, order, assignments, column layouts, favourites and tabs survive a reload.

**Correctness**
12. A task with two required prerequisites stays Waiting until both are complete. An informational prerequisite never blocks it.
13. Circular links are refused, including a loop through three projects, and the message names the loop.
14. Reopening a prerequisite returns its dependants to Waiting. No dependant is ever auto-completed.
15. Existing records are intact: task count, IDs, links to activities, `BlockedReason`, `Sequence` and `SortOrder` values are the same before and after each schema PR (run a spot-check export).
16. A forced save failure (column removed, or offline) shows "Not saved · Retry", and the cell returns to the stored value.
17. Confidential information stays restricted:
    - signed in as a venue role, Personal Tasks and budget fields never appear
    - shared tasks can't reference personal tasks
    - restricted prerequisites show as "Restricted item"
18. Regression: job tickets from approvals, Team Queues, assignment emails, the Submit form, Calendar, Gantt and Design Requests linking all behave as before.

---

## 12. Not in scope

- Replacing Activities, Design Requests or job tickets with generic tasks.
- A second app, or separate per-dashboard task copies.
- Automatic priority or assignment changes from recommendations.
- Microsoft Planner or ClickUp integration.

---

## 13. Decisions for Kim

**Kim accepted D1–D6 as recommended on 7 Dec 2026.** D7 (Excel layout) received the same day.

| # | Decision | Recommendation |
|---|---|---|
| D1 | **Where project tasks live.** Shared Tasks & Job Tickets for anything more than one person sees, while Personal stays private. Moving a personal task into a shared project converts it (keeps a link back, marks the original "Moved to shared") | **Yes**: one shared record, privacy kept |
| D2 | **Numeric priority = order; the old Critical/High/Medium/Low becomes an optional "Urgency" column.** Nothing existing is overwritten | **Yes** |
| D3 | **Confidential projects.** SharePoint can't hide individual rows of Tasks & Job Tickets from other Hub users without item-level permissions. Options: (a) keep confidential work in Personal; (b) later, a restricted "Management Tasks" list with the same columns | **(a) now**, (b) only if a real need comes up |
| D4 | **Create Hub User Prefs** (one settings list, already designed and coded) **and add the columns in §4.8** from Admin & Schema | **Yes**: needed for tabs, favourites and layouts to follow you across devices |
| D5 | **Who sees the project library.** Today, roles allowed Projects (head office). Venue staff would see their assigned tasks in My Work, but not the library | **Keep as is** for the first release |
| D6 | **Unowned activities** currently show in everyone's My Work (C7). Move them to an Unassigned bucket for admin/management only | **Yes**, in PR 7 |
| D7 | **Reference screenshots.** Excel received 7 Dec 2026: one sheet per project, columns Item · Dependant on · Action · Assignee · Priority · Due Date, plus a TEMPLATE sheet. The grid and tabs above follow it. ClickUp screenshot not received (optional) | **Done** (Excel) |
