# Marlin OS photo tagger and Frank receipt reader (Azure Function)

One Function App with two endpoints, sharing the Anthropic key and the Marlin sign-in check:

- `POST /api/tag-photo`: Photo Tagging in the OS (below).
- `POST /api/read-receipt`: auto-reads receipts in Frank Finance (`frank.html`), see "Receipt reader" at the end.
- `POST /api/content-script`: writes a short video plan (three hooks, shot list, caption, auto-DM reply) for the OS's Content Studio (`src/content.js`, medium effort). Optional `CONTENT_ALLOWED_USERS` allow-list, like the others. The OS finds it from `PHOTO_TAGGING_BACKEND_URL`, so it switches on with the next deploy.
- `POST /api/read-statement`: reads a card statement PDF into its date, card digits, total and charge lines, for Frank's statement check (`src/statement.js`, medium effort). Same sign-in check and `RECEIPT_ALLOWED_USERS` list; Frank finds it from `RECEIPT_READER_URL`.

Tags photos in the SharePoint **Digital Media** library with Claude, for the OS's Photo Tagging page.
It keeps the Anthropic API key out of the public `index.html`.

## How it works

1. The OS sends `POST /api/tag-photo` with `{driveId, itemId, name, folderPath}` and the signed-in
   user's Microsoft Graph token (`Authorization: Bearer …`).
2. The function rejects tokens from any tenant other than `ALLOWED_TENANT_ID` and any library other
   than Digital Media.
3. It fetches an ~800px thumbnail **with the user's own token**. Microsoft checks that token at this
   step, so a forged token fails, and a user can only tag photos they can already open.
4. It asks Claude (`claude-opus-5-5`, low effort, structured JSON output) for venue, scene,
   subjects, setting, people, mood, a caption and a suggested file name.
5. It returns the tags. The OS writes them to the `AITags` column, and renames the file if that
   box is ticked.

The tag word list is in `src/vocabulary.js`. Edit it and redeploy to change tags.

## Settings (Function App → Settings → Environment variables)

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Key from console.anthropic.com → API Keys. Never commit it. |
| `ALLOWED_TENANT_ID` | `cafae2a4-6902-432a-9d2f-914bf980f181` (Marlin's Microsoft tenant) |
| `ALLOWED_DRIVE_ID` | Optional. Defaults to the Digital Media library. |
| `RECEIPT_ALLOWED_USERS` | Optional. Comma-separated sign-in emails allowed to use receipt reading. Blank = anyone in the tenant. |
| `CONTENT_ALLOWED_USERS` | Optional. Comma-separated sign-in emails allowed to use Write with Claude in Content Studio. Blank = anyone in the tenant. |
| `ALLOWED_USERS` | Optional. Comma-separated Marlin sign-in emails allowed to AI-tag (e.g. just Kim's for the demo). Blank = anyone in the tenant. |

CORS (Function App → API → CORS): add only the OS's own origin, e.g. `https://<name>.github.io`.

## Deploy or update (Azure Cloud Shell, no local tools needed)

In portal.azure.com, open **Cloud Shell** (the `>_` icon in the top bar), choose **Bash**, then run
this, replacing the two names with yours:

```bash
APP=marlin-os-photos
RG=marlin-os
rm -rf marlin-gantt && git clone --depth 1 https://github.com/KimberleyMarlin/marlin-gantt.git
cd marlin-gantt/azure/photo-tagger && npm ci --omit=dev
zip -qr ../photo-tagger.zip . -x '.gitignore' 'test/*' 'README.md'
az functionapp deployment source config-zip -g "$RG" -n "$APP" --src ../photo-tagger.zip
```

Run the same commands again to deploy any later change.

## Turn it on in the OS

Set `PHOTO_TAGGING_BACKEND_URL` in `index.html` to
`https://<Function App default domain>/api/tag-photo`. The address isn't secret; the key is.

## Tests

```bash
npm install && npm test
```

## Receipt reader (Frank Finance)

1. Frank sends `POST /api/read-receipt` with `{mediaType, data, fileName}` (the photo, resized on the
   phone to 2400px, or the PDF, as base64; 15 MB at most) and the signed-in user's Microsoft token.
2. The function rejects other tenants, then checks the token with Microsoft Graph (`/me`).
3. It asks Claude (`claude-opus-5-5`, low effort, structured JSON output) for the date, supplier,
   total, GST, invoice number, a short description and a suggested category (`src/receipt.js`).
   Values that don't look right are dropped, so the person types them instead.
4. It returns the details. Frank fills in only the empty fields and shades them green for checking.
   Nothing is stored by the function.

To switch it on: deploy as above, then set `RECEIPT_READER_URL` in `frank.html` to
`https://<Function App default domain>/api/read-receipt`, and add Frank's origin
(`https://kimberleymarlin.github.io`) under Function App → API → CORS if it isn't there yet.
The categories in `src/receipt.js` must match `CATEGORIES` in `frank.html` (a test checks this).
