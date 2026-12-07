# Marlin Marketing OS

## Design system

This app is group-level Marlin Hospitality tooling. Follow the Marlin Hospitality design system:

- Read `design-system/README.md` (the brand book) before any visual or copy change.
- Use the semantic tokens (`--surface`, `--ink`, `--ink-brand`, `--ink-muted`, `--line`, `--accent`, `--positive`, `--attention`, `--series-*`). Values are in `design-system/tokens.json`; `index.html`'s `:root` block mirrors them.
- No red anywhere: attention/bad states use rust (`--attention`, #a64a24). No shadows, no gradients. Work Sans only.
- Use the logo files in `design-system/assets/logos/` unchanged.
- `docs/DESIGN_SYSTEM.md` records how the OS applies the system, the legacy-token mapping and the migration still to do.

## Feature switches (house rule)

Every new user-facing feature or visible change ships behind a feature switch, so that only Kim sees it until she turns it on for others.
- Register the feature in `FEATURES` in `index.html`.
- Wrap its entry points (nav button, panel, new controls) in `featureOn('<key>')`.
- Kim (admin role) always sees every feature. Everyone else sees it only once she turns it on in **Feature Switches**, for named people, a role, or everyone.
- Settings are stored as `Feature_<key>` rows in the OS Settings list.
- The details are in `docs/FEATURE_SWITCHES.md`.
- Bug fixes to existing behaviour don't need a switch.
- A switch controls what people see. It is never a security boundary: data protection stays with SharePoint permissions.
