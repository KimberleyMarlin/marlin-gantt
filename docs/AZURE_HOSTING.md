# Moving the OS to Azure Static Web Apps (Marlin sign-in only)

**Why:** GitHub Pages serves the OS to anyone on the internet, including its code. On Azure Static Web
Apps (Standard plan), every page, Frank included, needs a Marlin Microsoft 365 sign-in before it
loads. People outside Marlin's tenant can't load the page at all.

**What's already in the repo:**
- `staticwebapp.config.json` has three jobs:
  - It makes every page require sign-in.
  - It accepts only Marlin's tenant (`cafae2a4-…`).
  - It blocks GitHub and X (Twitter) sign-in, hides `docs/`, `azure/` and `scripts/`, and adds
    security headers.
- GitHub Pages ignores this file, so the current site keeps working until you switch over.
- Frank works out its own address, so its emails to accounts link to whichever host it runs on.

**Cost:** the Standard plan (custom sign-in needs it) is about US$9 a month per app. Check the AUD
price on the Azure pricing page.

---

## Step 1: Create the Static Web App (about 10 minutes)

1. Go to portal.azure.com → **Create a resource** → **Static Web App** → **Create**.
2. Fill in:
   - **Resource group:** `marlin-os`. This is the same group as the photo tagger.
   - **Name:** `marlin-os`
   - **Plan type:** **Standard**
   - **Region:** East Asia, or the closest Asia-Pacific option offered.
   - **Source:** GitHub. Sign in, then choose the `KimberleyMarlin` organisation, the
     `marlin-gantt` repository and the `main` branch.
   - **Build presets:** Custom
   - **App location:** `/`
   - **Api location:** leave blank
   - **Output location:** leave blank
3. **Review + create** → **Create**. Azure adds a deploy workflow file to the repository, and the
   first deployment runs on its own.
4. Open the new Static Web App. On **Overview**, copy the **URL** (`https://….azurestaticapps.net`).
   The site will show a sign-in error until Step 2 is done. That's expected.

## Step 2: Sign-in registration for the site (about 10 minutes)

This is a separate app registration from the OS's own one. It only controls who can load the site.

1. Go to portal.azure.com → **Microsoft Entra ID** → **App registrations** → **New registration**.
   - **Name:** `Marlin OS site sign-in`
   - **Supported account types:** *Accounts in this organizational directory only*
   - **Redirect URI:** choose **Web**, then enter `<site URL>/.auth/login/aad/callback`
   - Click **Register**.
2. On **Overview**, copy the **Application (client) ID**.
3. Go to **Certificates & secrets** → **New client secret** → set it to expire in 24 months →
   **Add**. Copy the **Value** now, because it's only shown once. Paste it only into Azure in
   step 5, never into chat or email.
4. Go to **Authentication** → under *Implicit grant and hybrid flows*, tick **ID tokens** → **Save**.
5. Go back to the Static Web App → **Settings** → **Environment variables** (or **Configuration**)
   → add these two, then **Apply**:
   - `AZURE_CLIENT_ID` = the client ID from item 2
   - `AZURE_CLIENT_SECRET` = the secret from item 3

## Step 3: Let the OS's own sign-in work on the new address (about 2 minutes)

1. Go to **Microsoft Entra ID** → **App registrations** → open the OS app
   (`b7e650cb-f871-4884-b5ba-3f55c1d8d20b`) → **Authentication**.
2. Under **Single-page application**, add both of these redirect URIs, then **Save**:
   - `<site URL>/`
   - `<site URL>/frank.html`
3. Keep the existing github.io entries until Step 6.

## Step 4: Photo Tagging

Go to the Function App `marlin-os-photos` → **API** → **CORS** → add `<site URL>` → **Save**.

## Step 5: Test before switching off GitHub Pages

1. Open `<site URL>` in a private window. It should go straight to the Microsoft sign-in page.
2. Sign in with your Marlin account. The OS should load, and its own sign-in should complete without
   a second password in most cases.
3. Check these pages: My Work, Calendar, Activities, Photo Tagging (browse a folder) and
   `<site URL>/frank.html`.
4. Check that `<site URL>/docs/DECISIONS.md` shows "not found".
5. Optional: try a personal Microsoft account. It should be refused.

## Step 6: Switch off the public copy

Only do this once Step 5 has passed.

1. GitHub → the repository → **Settings** → **Pages** → **Unpublish site**. Then set Source to
   *None*, if offered.
2. GitHub → **Settings** → **General** → **Danger Zone** → **Change visibility** → **Private**.
   This is free on GitHub's free plan. The Meta sync and social publish jobs keep running, using
   private-repo Actions minutes (2,000 a month free). Check usage after the first month.
3. Entra → OS app → **Authentication**: remove the github.io redirect URIs.
4. Function App CORS: remove `https://kimberleymarlin.github.io`.
5. Tell staff the new address and ask them to update their bookmarks.

## Notes

- **Custom domain:** a custom domain such as `os.marlingroup.com.au` can be added later, under
  Static Web App → **Custom domains**. Add its redirect URIs in Steps 2 and 3 too.
- **Client secret expiry:** the site's client secret expires after 24 months. Diarise renewing it
  (Step 2, item 3, then update `AZURE_CLIENT_SECRET`).
- **What the site sign-in does not control:** it decides who can load the site. What people can read
  is still decided by SharePoint permissions.
