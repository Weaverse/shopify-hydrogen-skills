---
name: hydrogen-upgrades
description: "Step-by-step guides for upgrading Shopify Hydrogen between versions — breaking changes, code diffs, and migration steps for each release."
---

# Hydrogen Upgrades

Version-by-version migration guides for upgrading Shopify Hydrogen. Each guide covers breaking changes, required code updates, and step-by-step diffs.

## Live Documentation

Run these from this skill's own folder. The helpers ship inside the sibling
`shopify-hydrogen` skill, so `../shopify-hydrogen/scripts/` exists whenever the
whole pack is installed.

If you installed this skill on its own, that folder is absent and the commands
below fail with `MODULE_NOT_FOUND`. Add the helpers once:

```bash
npx skills add Weaverse/shopify-hydrogen-skills --skill shopify-hydrogen
```

The `references/` files in this skill remain a usable offline fallback if you
would rather not install it.

For the latest upgrade information from Shopify:

```bash
node ../shopify-hydrogen/scripts/search_shopify_docs.mjs "hydrogen upgrade <version>"
node ../shopify-hydrogen/scripts/search_shopify_docs.mjs "hydrogen breaking changes"
node ../shopify-hydrogen/scripts/search_shopify_docs.mjs "hydrogen migration"
```

The curated guides below cover specific version jumps with detailed diffs and Weaverse-specific considerations.

## Available Upgrade Guides

| Guide | Key Changes |
|-------|-------------|
| [2024.4.7 → 2024.7.1](./references/upgrade-2024.4.7-to-2024.7.1.md) | Optimistic variants, new session commit pattern, Layout component refactor, VariantSelector improvements |
| [2024.10.1 → 2025.1.0](./references/upgrade-2024.10.1-to-2025.1.0.md) | `v3_lazyRouteDiscovery` flag, stylesheet link tag fixes |
| [2025.1.0 → 2025.1.1](./references/upgrade-2025.1.0-to-2025.1.1.md) | `v3_singleFetch` flag, nonce support, `json`/`defer` deprecation, B2B stabilization |
| [2025.1.2 → 2025.1.3](./references/upgrade-2025.1.2-to-2025.1.3.md) | `v3_routeConfig` flag, Layout export moved to separate file, `routes.ts` config |
| [2025.1.3 → 2025.1.4](./references/upgrade-2025.1.3-to-2025.1.4.md) | Session logout fix, `VariantSelector` deprecation, product query updates, `ProductForm` refactor |
| [2025.5.0 → 2025.7.0](./references/upgrade-2025.5.0-to-2025.7.0.md) | **Major** — React Router 7.9.x migration, context creation, entry point updates |
| [2025.7.0 → 2026.1.0](./references/upgrade-2025.7.0-to-2026.1.0.md) | **Major** — `@react-router` 7.12, `@shopify/hydrogen` 2026.1.0, Storefront API 2026-01, new cart mutations |
| [2026.1.0 → 2026.4.7](./references/upgrade-2026.1.0-to-2026.4.7.md) | **Major** — Storefront API 2026-04, mandatory same-origin Storefront API proxy, Customer Privacy API consent migration, React Router ~7.16 |
| [2026.4.7 → 2026.4.9](./references/upgrade-2026.1.0-to-2026.4.7.md#after-202647-202648-and-202649) | Last classic releases: React Router ~7.18.5, stricter `return_to`/`redirect` values, dev tools only on the own machine. For projects that stay on classic Hydrogen |
| [2026.4.7 → 2026.10.2](./references/upgrade-2026.4.7-to-2026.10.2.md) | **Rewrite** — Hydrogen becomes a request-handler library (`server.ts` composes the lifecycle, no `createHydrogenContext`), `storefront.graphql(gql())` with explicit cache, cart store at `/api/cart`, product form store, Customer Account handlers, `ShopifyScripts` analytics, `@weaverse/hydrogen` 6 (`@weaverse/hydrogen/react-router`) |
| [2026.10.2 → 2026.10.3](./references/upgrade-2026.10.2-to-2026.10.3.md) | `createContentSecurityPolicy` is back (delete the local `app/utils/csp.ts` port), `defineShopifyI18n` + `storefront.locale`, `defineShopifyRouteTemplates`, prefix-stripped handler matching, `@weaverse/hydrogen` 6.3 Studio CSP directives |
| [2026.10.3 → 2026.10.5, and React Router 8](./references/upgrade-2026.10.3-to-2026.10.5.md) | Hydrogen answers `/discount/{code}`, customer cart sync, Oxygen compatibility date; then React Router 8: page URLs without `.data`, Vite Environment API, `loaderData`, no `v8_*` flags, Node.js 22.22 |

## Upgrade Process

### 1. Use the official upgrade tool first (classic releases)

```bash
npx shopify hydrogen upgrade
```

Its release list ends at 2026.4.3 (checked on 1 January 2027); set 2026.4.4 to 2026.4.9 in `package.json` by hand, with the guides above. Up to there, this CLI bumps and installs the required dependencies, then generates a Markdown file listing the required source changes — apply those manually (or feed the file to your agent), then verify. It does not edit your source files itself.

The move to **2026.10** is not a version bump: Hydrogen becomes a library and the app owns its request lifecycle. Follow the [2026.4.7 → 2026.10.2](./references/upgrade-2026.4.7-to-2026.10.2.md) guide and Shopify's packaged migration skill at `node_modules/@shopify/hydrogen/skills/migrate-to-hydrogen-2026-10/SKILL.md` (install `@shopify/hydrogen@2026.10` first). Then apply [2026.10.2 → 2026.10.3](./references/upgrade-2026.10.2-to-2026.10.3.md) and [2026.10.3 → 2026.10.5](./references/upgrade-2026.10.3-to-2026.10.5.md); React Router 8 is a separate step in the last one. After every `@shopify/hydrogen` bump, refresh the project's copy of Hydrogen's packaged skills with `npx @shopify/hydrogen skills sync`. Weaverse themes also run the `@weaverse/hydrogen` 6 codemod:

```bash
npx @weaverse/cli@latest migrate v6 --dry-run   # list the files it would change
npx @weaverse/cli@latest migrate v6
```

> Classic projects that are not migrating yet should pin `@shopify/hydrogen` to `~2026.4.9` and stay on `@weaverse/hydrogen` 5.x: a `^2026.4.0` range resolves to 2026.10.

### 2. Find the right guide above

Match your current version to the appropriate guide. For multi-version jumps, apply each guide in order.

### 3. Regenerate or check types after upgrading

- **Classic (2026.4 and earlier):** regenerate the GraphQL types with `npm run codegen`. Never edit the generated `.d.ts` files directly.
- **2026.10:** there is no codegen. Result types come from `gql()` documents through `@shopify/hydrogen/ts-plugin`, and `npm run typecheck` runs `react-router typegen && tsc --noEmit && hydrogen gql check --fail-on-warn`.

### 4. Resources

- [Hydrogen changelog](https://github.com/Shopify/hydrogen/blob/main/packages/hydrogen/CHANGELOG.md), [classic changelog](https://github.com/Shopify/hydrogen/blob/2026-04/packages/hydrogen/CHANGELOG.md)
- [React Router template](https://github.com/Shopify/hydrogen/tree/main/templates/react-router) (Hydrogen 2026.10) and [classic skeleton](https://github.com/Shopify/hydrogen/tree/2026-04/templates/skeleton) (Hydrogen 2026.4)
- [Weaverse v6 & Hydrogen 2026.10 migration guide](https://docs.weaverse.io/migration-advanced/v6-migration)
