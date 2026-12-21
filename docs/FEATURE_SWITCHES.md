# Feature switches

## Why

From 7 Dec 2026, Kim wants every change to appear for her first and stay hidden from everyone else. She then turns it on for people from a page in the OS.

## How it works

- **The page.** **Feature Switches** sits in the sidebar under Business. Only Kim (the admin role) can see it.
- **What each feature card offers:**
  - **Everyone**
  - **Roles**: management, design, ops, venue, general
  - **People**: anyone on the assignable roster or in `ROLE_MAP`
- **Kim always sees every feature.** Preview mode does too.
- **Where settings are stored.** Each switch is a row in the shared **OS Settings** list:
  - Title: `Feature_<key>`
  - Value: `{"everyone":false,"roles":[],"users":["name@marlingroup.com.au"]}`
  - The Power Automate flows read other keys from this list, so they ignore these rows.
- **When changes take effect.** Each person picks up a change the next time they open or refresh the OS.
- **What a switch is not.** A switch decides what appears on screen. It does not protect data, so anything sensitive must also be protected by SharePoint permissions.

## Adding a feature (developers / Claude)

1. Add the feature to `FEATURES` in `index.html` as `{key, label, description}`.
2. Gate every entry point with `featureOn('<key>')`: the sidebar button, panel rendering and new controls. If you don't, the feature is visible to everyone.
3. Once Kim has turned a feature on for everyone and it has settled, the switch can be removed in a cleanup PR.

## Current switches

| Key | Feature | Default |
|---|---|---|
| `projectWorkspaces` | Project board (tabs per project, Excel-style task grid) | Only Kim |
| `contentStudio` | Content Studio: plan comment-keyword short videos, written with Claude or from a template, tracked from idea to posted (see `docs/CONTENT_STUDIO.md`) | Only Kim |
