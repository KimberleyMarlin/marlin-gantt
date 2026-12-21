# Content Studio

**Status:** Built 21 December 2026, behind the `contentStudio` feature switch (Kim only until she turns it on).

Content Studio plans short vertical videos (Instagram Reels) in the "comment KEYWORD for the link" style. The format comes from reels that went viral in December 2026, where comments outnumbered likes because every comment triggered an automatic DM with a link. Instagram reads that comment volume as engagement and shows the reel to more people.

## The formula

1. **Hook (0–2 s):** a guest's problem or a surprising fact, starting mid-action.
2. **Reveal (2–5 s):** the venue or the thing is the answer.
3. **Proof (5–12 s):** two to four fast cuts of food, drinks, people and staff.
4. **Comment keyword (12–15 s):** "Comment XMAS and we'll DM you the menu."
5. **Auto-DM:** each comment gets the link by DM. This needs ManyChat or a similar tool connected to the venue's Instagram account. The OS doesn't send DMs.

Copy the structure, never another creator's footage, audio or wording.

## Using it

- **＋ New video** opens a brief: venue, format, an optional Activity (which fills in the subject and date), who it's for and their problem, what we send, the keyword, a reference reel (described in words) and notes.
- **Write with Claude** sends the brief to the Azure function (`/api/content-script`). It returns three hooks, a timed shot list with on-screen text, the caption, the auto-DM reply and a sound note. **Draft from template** builds the same plan with no AI.
- **Formats:**
  - *Comment for the link*
  - *Teaser countdown*
  - *Behind the scenes*

  `CS_FORMATS` in `index.html` and `CONTENT_FORMATS` in `azure/photo-tagger/src/content.js` must match. A test checks this.
- **The board** has five stages: Idea, Scripted, Filmed, Ready and Posted. The arrows on a card move it between stages.
- **Send to Social Calendar** creates a draft Reel post with the caption, linked to the plan. Attach the edited video there from Reels.
- **Results:** add views, likes, comments, saves and DMs sent, or leave them blank. For a plan linked to an automatically published Social post, blank boxes use what Instagram reported. **What's working** ranks posted videos by comments per 1,000 views.

## Storage

Plans are rows in the **Content Studio** SharePoint list on the Marketing site, found by name. The columns are:

- `Title`
- `Venue`
- `Stage`
- `PlanJson` (multi-line, holds the full plan)
- `UpdatedAt`

Kim creates the list from the page's own button. Until then, plans are kept in that browser only, and once the list exists, **Move to the shared list** moves them across.

## Switching on Write with Claude

Redeploy the Azure function with the commands in `azure/photo-tagger/README.md`. The OS works out the endpoint from `PHOTO_TAGGING_BACKEND_URL`, so `index.html` needs no change. Until the redeploy, the button reports that the script writer isn't deployed yet, and the template draft still works.
