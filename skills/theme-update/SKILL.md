---
name: theme-update
description: "Safely update a Weaverse Pilot theme to the latest version — detects current version, fetches release diffs, plans changes category-by-category, preserves customizations, verifies build."
---

# Theme Update — Weaverse Pilot

Safely upgrade a Weaverse Pilot theme from its current version to a newer release. This skill walks through detection, planning, execution, and verification — never overwriting user customizations without explicit approval.

## Source

- Theme repo: https://github.com/Weaverse/pilot
- Releases: https://github.com/Weaverse/pilot/releases
- Package name: `@weaverse/pilot`
- Versioning: `YYYY.M.D` (e.g., `2026.12.29`). Older: semver (`v8.1.0`)
- Platform boundary: `v2026.11.7` is the first Pilot release on Hydrogen 2026.10 and `@weaverse/hydrogen` 6. `v2026.10.4` is the last release on classic Hydrogen (2026.4) and `@weaverse/hydrogen` 5. See [Crossing the Hydrogen 2026.10 boundary](#crossing-the-hydrogen-202610-boundary).

## Quick Check

```bash
node skills/theme-update/scripts/check_pilot_updates.mjs
node skills/theme-update/scripts/check_pilot_updates.mjs --target v2026.12.29
```

---

## Procedure

Follow these phases in order. Do NOT skip steps.

### Phase 1 — Detection

1. Read `package.json` → get `version` field
2. If `name` is not `@weaverse/pilot`, ask the user to confirm this is a Pilot-based project
3. Fetch releases:

```bash
curl -s "https://api.github.com/repos/Weaverse/pilot/releases?per_page=50"
```

4. Identify all releases between current version and latest (or user-specified target)
5. Present to user:
   - Current version
   - Target version (latest unless specified)
   - Number of intermediate releases
   - Summary of key changes (features, fixes, breaking changes)

**If already on latest → stop here and tell the user.**

**If the target is `v2026.12.23` or later → also read [Steps for 2026.12.23 and 2026.12.29](#steps-for-20261223-and-20261229).** One of them has to happen before the deploy.

**If the range crosses `v2026.11.7` (current ≤ `v2026.10.4`) → read [Crossing the Hydrogen 2026.10 boundary](#crossing-the-hydrogen-202610-boundary) before planning.** A file-by-file merge across that release is not practical.

### Phase 2 — Branch

```bash
git checkout -b update/v{CURRENT}-to-v{TARGET}
git push -u origin update/v{CURRENT}-to-v{TARGET}
```

Always work on a branch. Never update on main directly.

### Phase 3 — Plan

For each release in the update range (oldest to newest):

1. **Fetch the diff** between consecutive versions:

```bash
# Full comparison URL
https://api.github.com/repos/Weaverse/pilot/compare/v{OLD}...v{NEW}

# Raw diff
https://github.com/Weaverse/pilot/compare/v{OLD}...v{NEW}.diff
```

2. **Download the target version's source** (for reference files):

```bash
curl -sL "https://api.github.com/repos/Weaverse/pilot/tarball/v{TARGET}" | tar xz
```

3. **Categorize every changed file** into three buckets:

#### Auto-merge (safe to apply without asking)
- `package.json` version bump, dependencies
- Lock files (`package-lock.json`, `bun.lockb`, `pnpm-lock.yaml`)
- `tsconfig.json`, `vite.config.ts`, `tailwind.config.ts` — ONLY if user hasn't customized them
- New files that don't exist in user's project (additive only)
- `.github/`, `CHANGELOG.md`, `LICENSE`
- `.agents/skills/`, `.claude/skills/` — Hydrogen's packaged skills; regenerate them with `npx @shopify/hydrogen skills sync` after the dependency update instead of merging them by hand

#### Needs review (show diff, get approval)
- `app/components/` — UI components user may have customized
- `app/routes/` — route files user may have modified
- `app/utils/`, `app/lib/` — utility modules
- `server.ts`, `app/.server/` — request lifecycle and request context (`createAppContext()`, cart, customer account, storefront client)
- `app/weaverse/` — component registry, theme schema, CSP
- `app/root.tsx`, `app/entry.client.tsx`, `app/entry.server.tsx`
- `app/styles/` — CSS/Tailwind changes
- Any file where the user has local changes (`git diff` shows modifications from Pilot base)

#### Skip (mention but don't touch)
- Files the user deleted (they removed the feature intentionally)
- Files in directories the user reorganized
- `.env`, `.env.example` — never overwrite environment files

4. **Present the plan** in a clear table:

```
## Update Plan: v2026.3.23 → v2026.4.7

### Auto-merge (3 files)
✅ package.json — version + dependency bumps
✅ bun.lockb — lock file update
✅ app/lib/utils.ts — new helper function added

### Needs Review (5 files)
⚠️  app/components/Header.tsx — Pilot added shopify-account web component
    Your version: custom mega menu logic
    Pilot change: replaced AccountButton with <shopify-account>
    → Recommend: keep your mega menu, add shopify-account separately

⚠️  app/routes/_index.tsx — performance improvements
    Your version: added custom hero section
    Pilot change: caching + skeleton loading
    → Recommend: apply caching, keep your hero

### New Files (2 files)
➕ app/components/ScrollReveal.tsx — new scroll animation component
➕ app/lib/reviews.ts — extracted reviews API

### Skipped (1 file)
⏭️  app/components/CombinedListings.tsx — you deleted this file
```

**Wait for user confirmation before proceeding.** Ask:
> "Review the plan above. Approve to continue, or tell me which files to handle differently."

### Phase 4 — Execute

Apply changes in order, one release at a time if multi-version jump:

#### 4a. Auto-merge files

```bash
# Copy new file from Pilot source
cp /tmp/pilot-reference/{FILE_PATH} {FILE_PATH}

# Or apply targeted patch
git apply --3way <patch-file>
```

After each auto-merge, verify with `git diff --stat`.

#### 4b. Needs-review files

For each file:

1. Show a **three-way comparison**:
   - Pilot at user's version (baseline)
   - Pilot at target version (their changes)
   - User's current file (local modifications)

2. Identify what the user changed vs what Pilot changed:
   - User-only changes → preserve
   - Pilot-only changes → apply
   - Overlapping changes → flag conflict

3. For conflicts, present options:
   - Accept Pilot's version (lose user customization)
   - Keep user's version (skip Pilot improvement)
   - Manual merge (show both, let user edit)
   - Smart merge (try to combine both — only if non-overlapping regions)

4. Wait for user decision on each conflict before proceeding.

#### 4c. Commit per release

```bash
git add -A
git commit -m "chore: update Pilot v{OLD} → v{NEW}

- [list key changes applied]
- [list files with manual merge decisions]
"
```

If doing multi-version jump, repeat for each intermediate release.

### Phase 5 — Verify

After all changes applied:

```bash
# 1. Install dependencies
bun install  # or npm install / pnpm install based on lockfile

# 2. TypeScript check
bun run typecheck

# 3. Build check
bun run build

# 4. Hydrogen 2026.10 themes: refresh Hydrogen's packaged skills for the new version
npx @shopify/hydrogen skills sync
```

**If build fails:**
1. List the errors
2. Analyze root cause (dependency mismatch? breaking change missed?)
3. Propose fixes
4. Apply fixes with user approval
5. Re-run build

**If build succeeds:**
1. Run `bun run dev` briefly to check no runtime errors
2. Summarize all changes made
3. List any **manual follow-up steps**:
   - New features that need configuration
   - Breaking changes requiring code updates in customized files
   - Deprecated patterns to migrate later

### Phase 6 — Finalize

1. Present final summary:

```
## Update Complete: v2026.3.23 → v2026.4.7

✅ 12 files auto-merged
✅ 5 files reviewed and merged
✅ 2 new files added
✅ Build passes
✅ TypeCheck passes

### New features available
- Shopify Account Web Component (<shopify-account>)
- Vite chunk splitting for better caching
- ScrollReveal component for animations

### Manual follow-up (optional)
- Configure shopify-account in your Header if you want native sign-in
- Review ScrollReveal component for use in custom sections

### Rollback
git checkout main
git branch -D update/v2026.3.23-to-v2026.4.7
```

2. Ask user: "Ready to merge into main?"

```bash
# If approved
git checkout main
git merge update/v{CURRENT}-to-v{TARGET}
git push origin main
```

---

## Safety Rules

1. **Always branch first** — never update on main directly
2. **Never overwrite without asking** — every file that could have user changes needs review
3. **Commit per release** — easy to bisect if something breaks
4. **Build must pass** — don't declare success until `typecheck` + `build` both pass
5. **Offer rollback** — always tell user how to undo the whole update
6. **Respect user deletions** — if they removed a file, don't re-add it without asking

## Common Pitfalls

- **Version format**: package.json has no `v` prefix (`2026.4.7`), GitHub tags have `v` prefix (`v2026.4.7`). Always normalize.
- **Lock files**: After updating `package.json`, MUST run the correct package manager (check which lockfile exists)
- **Custom components**: User components not in original Pilot are always preserved — never delete or move them
- **Route structure**: If user reorganized routes, don't force Pilot's structure — apply route logic changes to user's structure instead
- **CSS conflicts**: Pilot may change Tailwind classes or base styles — these need careful merge to avoid breaking user styling

## Crossing the Hydrogen 2026.10 boundary

Pilot `v2026.11.7` ([Weaverse/pilot#209](https://github.com/Weaverse/pilot/pull/209)) moved from classic Hydrogen 2026.4 + `@weaverse/hydrogen` 5 to Hydrogen 2026.10 + `@weaverse/hydrogen` 6. It rewrote the request wiring (`server.ts`, `app/.server/context.ts`), the data layer (`storefront.graphql(gql(...))` with explicit caches, no codegen), the cart, the product form, customer accounts and analytics. A `v2026.10.4` → `v2026.11.7` diff touches almost every file, so the per-file buckets above stop being useful.

For a fork on `v2026.10.4` or older:

1. Update to `v2026.10.4` first with the normal procedure, so only the platform jump remains.
2. Pick a path with the user:
   - **Recommended:** take Pilot `v2026.11.7` (or later) as the new base and re-apply the customizations on top. List them with `git diff v{CURRENT}` against the Pilot tag the fork started from.
   - **In place:** follow [`upgrade-2026.4.7-to-2026.10.2.md`](../hydrogen-upgrades/references/upgrade-2026.4.7-to-2026.10.2.md) step by step.
3. Either way, run the Weaverse codemod on the custom sections and components. It moves imports to `@weaverse/hydrogen/react-router` and renames the `Hydrogen*` types to `Weaverse*`:

   ```bash
   npx @weaverse/cli@latest migrate v6 --dry-run   # list the files it would change
   npx @weaverse/cli@latest migrate v6
   ```

   It does not port queries: custom section loaders and routes still need `storefront.graphql(gql(...), { variables, cache })` by hand.
4. Verify with the target's own scripts: `npm run typecheck` (also runs `hydrogen gql check --fail-on-warn`) and `npm run build`. Test Customer Account login with `npm run dev:https`.

Weaverse content (pages, theme settings, translations) is not affected by the upgrade.

Pilot `v2026.11.13` ([Weaverse/pilot#228](https://github.com/Weaverse/pilot/pull/228)) then moved to `@shopify/hydrogen` 2026.10.3: `app/utils/csp.ts` and `useNonce` are gone (the CSP comes from Hydrogen's `createContentSecurityPolicy` plus `getWeaverseStudioCspDirectives`), and markets use `defineShopifyI18n` with `storefront.locale`. A fork with custom CSP sources or `storefront.i18n` reads needs those moved by hand; [`upgrade-2026.10.2-to-2026.10.3.md`](../hydrogen-upgrades/references/upgrade-2026.10.2-to-2026.10.3.md) lists the steps. Stores also register `<origin>/account/signed-out` as a Customer Account logout URI.

Pilot [`v2026.12.8`](https://github.com/Weaverse/pilot/releases/tag/v2026.12.8) moved to React Router 8 and builds the Oxygen Worker with the Vite Environment API. A fork has to move by hand whatever reads `data` in a route's `meta` (now `loaderData`) and every customized option in `vite.config.ts`, and Node.js 22 needs 22.22 or later; [`upgrade-2026.10.3-to-2026.10.5.md`](../hydrogen-upgrades/references/upgrade-2026.10.3-to-2026.10.5.md) lists the steps.

## Steps for 2026.12.23 and 2026.12.29

What a fork has to do by hand. Do 2026.12.23 first when the update crosses both.

### [`v2026.12.23`](https://github.com/Weaverse/pilot/releases/tag/v2026.12.23)

1. **Publish the store's text before you deploy.** Badge, quick shop, footer and announcement bar text is read only from translations. Text that exists only in the old theme settings disappears and Pilot's default shows instead, including a demo email, address and copyright in the footer. This concerns forks that used Pilot before `v2026.9.7`, and any fork that changed "Quick shop button text". Ask the user to enter and publish the text in Studio's Translation Manager; Pilot's [guide](https://github.com/Weaverse/pilot/blob/main/.guides/theme-upgrades/move-theme-text-to-translation-manager.md) maps every old setting to its translation key.
2. In customized components, replace `useLegacyThemeText()` with `useTranslation()` from `@weaverse/hydrogen/react-router`: `themeText("footer.storeEmail")` becomes `t("footer.storeEmail")`. The hook and `app/utils/legacy-theme-text.ts` are gone.
3. Move option names the fork added to the `OPTIONS_AS_*` lists from `app/components/product/product-option-values.tsx` to `app/utils/product.ts`.
4. Remove the Hotspots `description` and Blogs `layout` props where the fork's code reads them.
5. Check the collection page on a phone: the filter drawer now follows the page's filter settings instead of the defaults. In "Display as button for", write whole filter names (`Size` no longer matches `Shoe Size`).

### [`v2026.12.29`](https://github.com/Weaverse/pilot/releases/tag/v2026.12.29)

1. Add `"**/.server/**/*"` to `include` in `tsconfig.json`. Without it, `npm run build` with Vite+ 1.11.1 can't resolve `~/` imports in `app/.server/`.
2. Pass `id` and `productsCount` to `CollectionBrowseProvider`, and drop `productsCount` from `CollectionView`. Remove Hydrogen's own `CollectionView` from a page that has the provider, or the view event is sent twice.
3. Delete `app/routes/others/discount-code.tsx`. Hydrogen answers `/discount/{code}` before React Router, so a customized copy no longer runs. A link now adds its code to those in the cart instead of replacing them.
4. **From `v2026.12.8` or `v2026.12.23`:** take the change in `app/components/product-grid/collection-browse.tsx`, also when the fork customized that file. Without it, collection pages and `/products` ignore the first sort or filter parameter in the URL.
5. Run one `vp dev` per project: stop `npm run dev` before `npm run dev:https`.
6. Tell the user that page view counts can drop: `shopify:page:view` no longer fires when only the variant, filter, sort or page changes.
7. Optional: list the app proxy prefixes the store's apps use (`/apps/*`, `/a/*`, `/community/*`, `/tools/*`) in `app/utils/app-proxy-config.ts`. They are off by default.

## SDK-Only Bumps (`@weaverse/hydrogen`)

Sometimes the ask is only "update the Weaverse SDK", not a full theme update.

- **Within a major** (5.x → 5.y, or 6.x → 6.y) it is a dependency bump.
- **5.x → 6.x is not SDK-only.** `@weaverse/hydrogen` 6 has a peer dependency on `@shopify/hydrogen` 2026.10 (`>=2026.10.3` from 6.3), so it requires the Hydrogen 2026.10 upgrade above. Themes that stay on Hydrogen 2026.4 or earlier stay on `@weaverse/hydrogen` 5.x.

Procedure:

1. **Baseline before bumping.** Run `npm run typecheck` on the CURRENT version and record every error (client forks usually have pre-existing failures). After the bump, diff against this baseline — you only own the delta. Without the baseline you'll chase errors that were always there.
2. **Peer check first**: `npm view @weaverse/hydrogen@<target> peerDependencies`. `react-error-boundary` and `@weaverse/schema` arrive transitively — their absence in the theme's package.json is fine.
3. **Keep the version group aligned.** `@weaverse/hydrogen` 6 pins an exact `@weaverse/react` version. If the theme's `package.json` also lists it, align it; two copies of `@weaverse/react` have separate React contexts and components stop finding their data. `@weaverse/next` is deprecated in favour of `@weaverse/hydrogen/next` (6.2.0+): remove it from `package.json` and run `npx @weaverse/cli@latest migrate v6` to rewrite its imports.
4. **Known 6.x additions**: 6.1.0 adds the `WeaverseClient` `locale` option, for markets whose Shopify language differs from the locale Weaverse keys translations by (Pilot passes `resolveRequestLocale(request)` in `app/.server/context.ts`).
5. **Known break at 5.15** (5.x themes): `errorComponent` is typed `FC<{ error: unknown }>` (was an Error-like object). Port upstream Pilot's `GenericError`, which narrows at runtime (`error && typeof error === "object" && "message" in error`).
6. Finish with a full `npm run build` — typecheck alone misses bundler-level issues.

## Weaverse-Internal: Pilot Lock & Demo Deploy

- Pilot lives inside the Weaverse pnpm monorepo but ships an **npm** lockfile. Refresh it with `npm i --package-lock-only --workspaces=false`; plain `npm i` fails on the monorepo's `catalog:` protocol.
- Deploying `pilot.weaverse.dev`: merge to `Weaverse/pilot` `main`, then `gh repo sync Weaverse/pilot-demo --source Weaverse/pilot` — the fork carries the Oxygen deploy action and ships on sync (~1 min).
