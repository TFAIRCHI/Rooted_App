# ADMIN-UX settings navigation handoff

Contract: G02 legacy settings navigation compatibility repair v1. Returned to ORCH / QA. Application base commit: `7bb89b88bb4544c58c206fddab9b7350e683d304`; this repair is an uncommitted working-tree change, not a deployed candidate.

## Why this small repair is required

The inherited workspace sidebar exposes Church Settings, while the four existing settings routes render their child directly. Reading and integrations therefore lack a discoverable settings navigation flow. The baseline settings browser case cannot preserve its navigation requirement by substituting direct URL visits. This repair restores that functional flow using one compact chooser above the existing page; it does not introduce a V2 settings design or activate the disabled G02 foundation candidate.

Production file changed: `frontend/components/settings-view.tsx` only. No CSS, child page, workspace navigation, API, role, grant, authentication, model, resource, game/gallery source or test specification changed. The selected child, its heading, actions and existing authorization behavior remain as before; only one child renders per route.

## Exact navigation contract

- Native select accessible name and visible label: **Settings section**.
- Explicit submit button accessible name: **Open section**. Selecting an option alone does not navigate.
- Option order and route mapping: **Church** → `/settings/church`; **People** → `/settings/members`; **Reading** → `/settings/reading`; **Connected tools** → `/settings/integrations`.
- Submit uses App Router `useRouter` from `next/navigation` and `router.push`, as documented in installed `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`.
- Every destination has `?church=` with the URL-encoded active `data.church.id`. A submitted destination must match an offered option. No arbitrary URL is accepted.
- The select initially shows the current permitted section, and resets when the church or section changes. For a direct route not present in the offered options, a disabled empty **Choose a section** prompt preserves honest selection state. If no options are available the chooser is absent. Existing child handling of direct routes is unchanged.
- Native select, wrapping label and submit button provide keyboard operation and existing global focus/touch styling. Existing `actions` styling keeps the control compact; no new navigation list is added.

## Navigation permission matrix

Capabilities come only from the signed-in session membership matching the active church ID; grants from other churches are never combined.

| Option | Offered when active church capabilities include |
| --- | --- |
| Church | `settings:manage` OR `theme:manage` |
| People | `memberships:manage` |
| Reading | `settings:manage` |
| Connected tools | `settings:manage` |

These filters mirror the existing workspace settings navigation policy. They govern discoverability, not backend authorization. `settings-church.tsx` allows identity changes only with `settings:manage` and theme navigation with `theme:manage` or `settings:manage`; `settings-members.tsx` requires `memberships:manage`; `settings-reading.tsx` gates changes and public access controls with `settings:manage`; `settings-integrations.tsx` requires `settings:manage` to load/manage integrations. Existing child gates remain intact.

Backend evidence: `backend/src/api/core-routes.ts` `/settings` GET accepts `settings:manage` or `theme:manage`; mutations of name, timezone, reading/discussion policy require `settings:manage`. This means a theme-only member can read the shared settings API, but the legacy navigation policy still offers only Church. `backend/src/api/theme-routes.ts` accepts either theme/settings authority; `email-invitation-routes.ts` requires `memberships:manage` and retains additional sensitive-grant constraints; `provider-routes.ts` settings and integration commands require `settings:manage`. No server checks were changed. This repair adds no data request or sensitive client payload.

## Validation and QA return contract

`npx eslint components/settings-view.tsx` from `frontend` completed once with exit code 0. The subsequent change only substituted the owner-approved plain-language option labels (People / Connected tools). `git diff --check -- frontend/components/settings-view.tsx` passed. Browser tests were not run by ADMIN-UX: ORCH owns the authorized single batch covering the seven baseline failures; QA owns test edits. No visual/browser pass is claimed here.

QA can enter **Church Settings** from the existing workspace navigation, then use `getByRole('combobox', { name: 'Settings section' }).selectOption('reading' | 'integrations' | 'members' | 'church')` and `getByRole('button', { name: 'Open section', exact: true }).click()`. Preserve existing four-page desktop/mobile, tenant scope, invitation, storage and accessibility assertions against unchanged child headings/actions. Assert the current option after each navigation, exact church-scoped destination, and that select changes alone do not navigate. Capability filtering may be checked without changing fixtures/grants or backend policy. A memberships-only user still enters invitation management through the existing People & Groups flow; no new workspace entry is added by this limited repair.

Remaining work: ORCH/QA integrate and execute the authorized focused browser batch, review mobile rendering and record real results. No deployment or feature activation performed by this task.
