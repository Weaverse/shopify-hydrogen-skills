---
name: weaverse-integration
description: "Integrate Weaverse into an existing Shopify Hydrogen project — analyze codebase, convert existing components to Weaverse sections, set up SDK, configure routes, and preserve coding style. For projects not yet using Weaverse."
---

# Weaverse Integration — Existing Hydrogen Project

> **Purpose:** You are integrating Weaverse into a Hydrogen project that does NOT currently use it. This skill guides you through the full process: analysis → SDK setup → component conversion → route migration → verification.
>
> **Key principle:** Respect the existing project. Match their coding style, patterns, and conventions. Don't restructure what already works — extend it with Weaverse.

## Live Documentation

Run these from this skill's own folder. The helpers ship inside the sibling
`shopify-hydrogen` skill, so `../shopify-hydrogen/scripts/` exists whenever the
whole pack is installed.

If you installed this skill on its own, that folder is absent and the commands
below fail with `MODULE_NOT_FOUND`. Add the helpers once:

```bash
npx skills add Weaverse/shopify-hydrogen-skills --skill shopify-hydrogen
```

The phases below and [references/weaverse-5.md](references/weaverse-5.md) (classic
Hydrogen) work offline; the live-doc commands are optional enrichment.

```bash
# Always fetch latest docs before making decisions
node ../shopify-hydrogen/scripts/search_weaverse_docs.mjs "existing hydrogen integration"
node ../shopify-hydrogen/scripts/get_weaverse_page.mjs "migration-advanced/existing-hydrogen-integration"
node ../shopify-hydrogen/scripts/search_shopify_docs.mjs "handleShopifyRoutes"
node ../shopify-hydrogen/scripts/get_weaverse_page.mjs "migration-advanced/v6-migration"
```

This skill targets **Hydrogen 2026.10** and **`@weaverse/hydrogen` 6** on React
Router 8 or 7. Later 2026.10.x and 6.x releases change nothing here. The phases
were run on Shopify's own React Router template with Hydrogen 2026.10.5, React
Router 8.5 and `@weaverse/hydrogen` 6.11. For a complete theme, read
[Pilot](https://github.com/Weaverse/pilot) `main`.

---

## Phase 1: Analyze the Existing Project

Before touching any code, read and document the project's current state.

### 1.1 Detect Framework Version

```bash
# Check package.json
cat package.json | grep -E '"react-router"|"@remix-run"|"@shopify/hydrogen"|"@weaverse"'
```

| What you find | Weaverse version to install |
|---|---|
| `@shopify/hydrogen` 2026.10 or later (library: the app calls `handleShopifyRoutes`) | `@weaverse/hydrogen@6`: **this skill** |
| `@shopify/hydrogen` 2025.5 – 2026.4 (classic: `createHydrogenContext`, React Router 7) | `@weaverse/hydrogen@5`: [references/weaverse-5.md](references/weaverse-5.md) |
| `@remix-run/react` | Migrate to React Router 7 and Hydrogen 2026.10 first, or `@weaverse/hydrogen@4` |

Install the major that fits, never `@latest`: `@latest` is 6, which does not run on classic Hydrogen. Current 6.x needs `@shopify/hydrogen` 2026.10.3 or later, React 19 and React Router 7 or 8. The CSP and locale steps below use 2026.10.3 APIs too (`createContentSecurityPolicy`, `defineShopifyI18n`); on 2026.10.0-2, update Hydrogen first.

Shopify ships its own skills inside `@shopify/hydrogen` (`node_modules/@shopify/hydrogen/skills/`). Read `hydrogen-request-handlers` there to see how the project wires `handleShopifyRoutes`.

**If the project is a Next.js app** (`next` in `package.json`, `proxy.ts` or `middleware.ts`), use the `weaverse-nextjs` skill instead.

**If the project is on classic Hydrogen (2026.4 or earlier):**
- Integrate on the version the project has. [references/weaverse-5.md](references/weaverse-5.md) replaces every code block of Phases 2 to 4 below; the analysis, the conversion rules and the checklist stay the same. Never mix names from the two.
- Moving to Hydrogen 2026.10 is a project of its own: it rewrites the request lifecycle, every query, the cart and analytics. Mention that Weaverse 6 needs it, and do it only when the user asks: [`upgrade-2026.4.7-to-2026.10.2.md`](../hydrogen-upgrades/references/upgrade-2026.4.7-to-2026.10.2.md) and Shopify's packaged migration skill (`node_modules/@shopify/hydrogen/skills/migrate-to-hydrogen-2026-10/`, available once `@shopify/hydrogen@2026.10` is installed). Then integrate Weaverse 6 with this skill.

### 1.2 Catalog the Codebase

Read these files and note their patterns:

| File | What to observe |
|---|---|
| `package.json` | Dependencies, scripts, package manager (npm/yarn/pnpm/bun) |
| `app/root.tsx` | Layout structure, providers, global styles |
| `app/entry.server.tsx` | CSP setup, rendering approach |
| `server.ts` and the `middleware` export of `app/root.tsx` | Request lifecycle: `handleShopifyRoutes`, React Router handler, session commit, `handleShopifyRedirects` |
| The file that creates the Storefront client per request | Where `WeaverseClient` goes. Two wirings are common, see [2.4](#24-create-the-weaverseclient) |
| `env.d.ts` | `Env` type and, if present, the `RouterContextProvider` augmentation |
| `app/routes/**` | Route structure, loader patterns, naming convention |
| `app/components/**` | Component patterns, props, styling approach |
| `app/sections/**` | If sections exist — how they're structured |
| `app/styles/**` or `tailwind.config.*` | Styling approach (Tailwind, CSS modules, styled-components, etc.) |
| `vite.config.ts` | Build plugins, aliases |
| `.env.example` | Names of the existing env vars (DO NOT read `.env`) |
| `tsconfig.json` | Path aliases, strictness settings |

### 1.3 Document Coding Conventions

Note and **preserve** these patterns:

- **Component style:** Function declarations vs arrow functions vs `forwardRef`
- **Export style:** `export default` vs named exports vs `export let`
- **Styling:** Tailwind classes, CSS modules, styled-components, inline styles
- **State management:** Hooks, context, stores
- **Data fetching:** Loader patterns, GraphQL query structure, error handling
- **File naming:** kebab-case, PascalCase, camelCase
- **Import style:** Absolute (`~/`) vs relative, namespace imports vs default
- **TypeScript:** Strictness, interface vs type, generics usage
- **Comments:** Level of documentation, JSDoc usage

> ⚠️ **CRITICAL:** Your converted Weaverse components MUST match these conventions. If the project uses `function` declarations, don't use `const X = () =>`. If they use Tailwind, don't introduce CSS modules.

### 1.4 Identify Convertible Components

Find components that are good candidates for Weaverse sections:

**Good candidates:**
- Hero banners / sliders
- Featured collections / product grids
- Testimonials / reviews
- Newsletter signups
- Promotional banners
- Custom content sections (image + text, video, etc.)
- Footer sections (newsletter, social links)
- Navigation components with editable content

**Skip (don't convert):**
- Layout primitives (Button, Input, Modal — keep as shared components)
- Route-level wrappers
- Cart / checkout logic components
- Analytics / tracking components
- Server utilities

---

## Phase 2: Install & Configure Weaverse SDK

### 2.1 Install Package

```bash
# Use whatever package manager the project already uses
npm install @weaverse/hydrogen@6
```

`@weaverse/hydrogen` 6 pins an exact `@weaverse/react` version. Don't add it to `package.json`; if it is already there, align it to the version `@weaverse/hydrogen` depends on (`npm view @weaverse/hydrogen@6 dependencies`), or two copies of `@weaverse/react` break the React context. Never install `@weaverse/next`: it is deprecated in favour of `@weaverse/hydrogen/next` (6.2.0+).

Import everything from `@weaverse/hydrogen/react-router`. Never import from `@weaverse/hydrogen/internal` (Studio and CLI only).

### 2.2 Environment Variables

Weaverse needs one variable, the project ID from the Weaverse project's settings:

```env
WEAVERSE_PROJECT_ID="provided-by-user"
```

Locally it goes into `.env`, with the name (no value) in `.env.example`. **Skip this step** when the environment you work in already provides the variable, or when your instructions rule out environment files. Either way, tell the user that their own deployment needs the same variable.

`WEAVERSE_API_KEY` is not part of an integration: `WeaverseClient` never reads it. It is only for server code of your own that calls the Content API.

**Types.** `WeaverseClient` takes the project's `Env` as it is, unless TypeScript reports `Index signature for type 'string' is missing in type 'Env'`. Then extend the SDK's `WeaverseEnv` in `env.d.ts`:

```ts
import type { WeaverseEnv } from "@weaverse/hydrogen/react-router";

declare global {
  interface Env extends WeaverseEnv {
    // ... the project's existing variables
  }
}
```

If `env.d.ts` has to stay untouched, pass a copy instead: `new WeaverseClient({ env: { ...env }, ... })`.

### 2.3 Create `app/weaverse/` Directory

Create these 5 files. **Match the project's existing code style** (exports, naming, quotes, semicolons).

#### `app/weaverse/schema.server.ts` — Theme Schema

```ts
import type { WeaverseThemeSchema } from "@weaverse/hydrogen/react-router";
import pkg from "../../package.json";

export let themeSchema: WeaverseThemeSchema = {
  info: {
    version: pkg.version,
    author: "Your Store Name",
    name: "Your Theme Name",
    authorProfilePhoto: "https://example.com/logo.png",
    documentationUrl: "https://example.com/docs",
    supportUrl: "https://example.com/support",
  },
  settings: [
    // Start minimal — add more as you convert components
    {
      group: "Colors",
      inputs: [
        {
          type: "color",
          name: "colorPrimary",
          label: "Primary Color",
          defaultValue: "#000000",
        },
        {
          type: "color",
          name: "colorBackground",
          label: "Background Color",
          defaultValue: "#ffffff",
        },
        {
          type: "color",
          name: "colorText",
          label: "Text Color",
          defaultValue: "#1a1a1a",
        },
      ],
    },
    {
      group: "Typography",
      inputs: [
        {
          type: "range",
          name: "headingBaseSize",
          label: "Heading Base Size",
          configs: { min: 14, max: 32, step: 1, unit: "px" },
          defaultValue: 28,
        },
        {
          type: "range",
          name: "bodyBaseSize",
          label: "Body Base Size",
          configs: { min: 12, max: 20, step: 1, unit: "px" },
          defaultValue: 16,
        },
      ],
    },
  ],
};
```

#### `app/weaverse/style.tsx` — Global Styles

Read the project's existing global styles (CSS files, Tailwind config, root layout) and create CSS variables that integrate with their existing setup.

```tsx
import { useThemeSettings } from "@weaverse/hydrogen/react-router";

export function GlobalStyle() {
  let settings = useThemeSettings();
  if (!settings) return null;

  return (
    <style
      id="weaverse-global-style"
      key="weaverse-global-style"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{
        __html: `
          :root {
            --color-primary: ${settings.colorPrimary};
            --color-bg: ${settings.colorBackground};
            --color-text: ${settings.colorText};
            --heading-base: ${settings.headingBaseSize}px;
            --body-base: ${settings.bodyBaseSize}px;
          }
        `,
      }}
    />
  );
}
```

#### `app/weaverse/components.ts` — Component Registry

```ts
import type { WeaverseComponent } from "@weaverse/hydrogen/react-router";

// Import converted sections here — start empty, add as you convert
// MUST use namespace imports: import * as X, NOT import X from
export let components: WeaverseComponent[] = [
  // Sections will be added during Phase 3
];
```

#### `app/weaverse/index.tsx` — WeaverseContent

```tsx
import { WeaverseHydrogenRoot, type WeaverseLoaderData } from "@weaverse/hydrogen/react-router";
import { components } from "./components";

export function WeaverseContent() {
  return <WeaverseHydrogenRoot components={components} errorComponent={LoadError} />;
}

function LoadError() {
  return <p role="alert">This content could not be loaded.</p>;
}

// For a page that doesn't exist in Studio, loadPage() returns a placeholder that
// says "Please add new section to start.". A page that exists but has no section
// yet holds only its root item. Studio's design mode needs both, shoppers must
// not see either.
export function hasWeaversePage(
  weaverseData: WeaverseLoaderData | null,
): weaverseData is WeaverseLoaderData {
  if (!weaverseData?.page?.id) return false;
  if (weaverseData.configs?.requestInfo?.queries?.isDesignMode) return true;
  return !weaverseData.isFallback && weaverseData.page.items.length > 1;
}
```

Use the project's existing error component instead of `LoadError` if they have one. `isFallback` exists from `@weaverse/hydrogen` 6.5. Pilot's `validateWeaverseData()` is for routes with nothing to fall back to: it throws the 404 itself and lets a page without sections render empty.

#### `app/weaverse/csp.ts` — Content Security Policy

Trimmed from Pilot's `app/weaverse/csp.ts`; add the project's own third-party origins. The Weaverse part comes from the SDK (`@weaverse/hydrogen/react-router` 6.3+), which adds the Studio origin only inside Studio and only for a trusted `weaverseHost`.

```ts
import type { ContentSecurityPolicyDirectives } from "@shopify/hydrogen";
import { getWeaverseStudioCspDirectives } from "@weaverse/hydrogen/react-router";

// The project's own third-party sources; each array extends Hydrogen's defaults
const THEME_DIRECTIVES = {
  scriptSrc: ["'unsafe-inline'"], // only with a nonce-free policy, see 2.5
} satisfies ContentSecurityPolicyDirectives;

export function getCspDirectives(request: Request): ContentSecurityPolicyDirectives {
  const directives: ContentSecurityPolicyDirectives = { ...THEME_DIRECTIVES };
  const studio = getWeaverseStudioCspDirectives(request);
  for (const key of Object.keys(studio) as (keyof typeof studio)[]) {
    directives[key] = [...(directives[key] ?? []), ...(studio[key] ?? [])];
  }
  return directives;
}
```

### 2.4 Create the `WeaverseClient`

Hydrogen 2026.10 has no `createHydrogenContext()`: the project creates its own **request-scoped Storefront client**. Create one `WeaverseClient` per request right after it, and hand it to the routes the way the project hands over that Storefront client. **Don't restructure this**, follow the wiring you find:

**Keys and root middleware** (Shopify's React Router template: routes read `context.get(storefrontClientContext)`). Add a key of your own:

```ts
// app/weaverse/context.ts
import type { WeaverseClient } from "@weaverse/hydrogen/react-router";
import { createContext } from "react-router";

export const weaverseContext = createContext<WeaverseClient>();
```

Set it in the `middleware` of `app/root.tsx`, next to the Storefront client:

```ts
context.set(
  weaverseContext,
  new WeaverseClient({
    storefront: storefrontClient,
    env,
    cache: context.get(cacheContext),
    waitUntil: context.get(waitUntilContext),
    request,
    customerAccount: customerAccount?.customerAccount, // optional; passed through to section loaders
    themeSchema,
    components,
  }),
);
```

Routes then read `context.get(weaverseContext)`. Where the examples below say `context.weaverse`, write that instead.

**One context object** (Pilot: `createAppContext()` builds it, `server.ts` copies it onto `RouterContextProvider`, routes read `context.storefront`). Add the client to the returned object:

```ts
// app/.server/context.ts (or the project's equivalent)
import { WeaverseClient } from "@weaverse/hydrogen/react-router";
import { components } from "~/weaverse/components";
import { themeSchema } from "~/weaverse/schema.server";

export async function createAppContext(
  request: Request,
  env: Env,
  executionContext: ExecutionContext,
) {
  const waitUntil = executionContext.waitUntil.bind(executionContext);
  // ... the project's existing cache, session, storefront and customerAccount

  // ADD
  const weaverse = new WeaverseClient({
    storefront, // the request-scoped 2026.10 Storefront client
    env,
    cache,
    waitUntil,
    request,
    customerAccount, // optional; passed through to section loaders
    themeSchema,
    components,
  });

  return { env, cache, waitUntil, session, storefront, customerAccount, weaverse };
}
```

- Weaverse reads `storefront.locale` (`language`, `country`, `pathPrefix`) for the content locale (`@shopify/hydrogen` 2026.10.3; `storefront.i18n` is the deprecated alias). If a market's Shopify `LanguageCode` differs from the locale its translations are keyed by (for example `ZH_TW` for a Hong Kong market), pass the market as `locale: { language, country, pathPrefix }` (`@weaverse/hydrogen` 6.1+) instead of relabeling the storefront client. Pilot passes `locale: resolveRequestLocale(request)`.
- The client reads the store the Storefront client reads. If that is Shopify's sample shop, see [2.6](#26-only-a-public-storefront-token).
- Optional: `throwPageLoadFailures: true` makes `loadPage()` reject with a `WeaverseLoadError` on a Weaverse outage, so a route can answer 503 instead of 404.
- `server.ts` needs no Weaverse-specific change: with one context object it copies the whole object (Pilot: `Object.assign(new RouterContextProvider(), appContext)`), with keys it doesn't know about Weaverse.

### 2.5 Update Root & Entry Files

#### `app/root.tsx` — Wrap with `withWeaverse`

Wrap the component that renders the document. Pilot wraps its `Layout` export:

```tsx
import { withWeaverse } from "@weaverse/hydrogen/react-router";
import { GlobalStyle } from "~/weaverse/style";

// BEFORE:
// export function Layout({ children }: { children: React.ReactNode }) { ... }

// AFTER: same body, wrapped
export const Layout = withWeaverse(function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ... their existing Layout code, unchanged
});
```

Wrap `Layout`, not the default `App` export: wrapped around `App`, the Weaverse providers sit below the document, and theme settings and Studio's design mode don't start. Only when there is no `Layout` export and `App` renders `<html>` itself, wrap `App`. Add `<GlobalStyle />` inside `<head>`.

The root loader also returns the theme settings, under exactly this name: `weaverseTheme: await context.weaverse.loadThemeSettings()`. Load them in parallel with the project's own root data.

#### `app/entry.server.tsx` — Add Weaverse CSP

`@shopify/hydrogen` 2026.10.3 exports `createContentSecurityPolicy({ shop, nonce, directives })` again (2026.10.0-2 didn't, so some projects have a local `app/utils/csp.ts` port; replace it with Hydrogen's on 2026.10.3).

**If the project already sends a policy, keep it as it is** (nonce, enforced or report-only) and only add the Studio sources to its `directives`. Shopify's template passes none of its own, so one line does it, and `app/weaverse/csp.ts` isn't needed:

```tsx
directives: getWeaverseStudioCspDirectives(request), // from "@weaverse/hydrogen/react-router"
```

A policy with directives of its own merges both through `getCspDirectives(request)`. Leave out `'unsafe-inline'` when the policy has a nonce (`csp.nonce` passed to `ServerRouter`, `Scripts` and `ShopifyScripts`), since browsers ignore it next to a nonce.

**If the project has no policy yet**, Pilot's is nonce-free, so the document stays cacheable:

```tsx
import { createContentSecurityPolicy } from "@shopify/hydrogen";
import { getCspDirectives } from "~/weaverse/csp";

// Inside handleRequest(request, responseStatusCode, responseHeaders, reactRouterContext, context):
const csp = createContentSecurityPolicy({
  nonce: false,
  shop: {
    checkoutDomain: context.env?.PUBLIC_CHECKOUT_DOMAIN || undefined,
    storeDomain: context.env?.PUBLIC_STORE_DOMAIN || undefined,
  },
  directives: getCspDirectives(request),
});
// ... render, then report-only until the store is ready to enforce
responseHeaders.set("Content-Security-Policy-Report-Only", csp.header);
```

### 2.6 Only a Public Storefront Token

Shopify's React Router template shows Shopify's sample shop (mock.shop) as long as `PRIVATE_STOREFRONT_API_TOKEN` is not set (`shouldUseMockShop` in `app/lib/shop.ts`), even when `PUBLIC_STORE_DOMAIN` names the real store. On a developer's own computer there is often only `PUBLIC_STOREFRONT_API_TOKEN`. The pages then show products of another store, and what is picked in Studio isn't found.

**Skip this step** when the private token is set, or when the project's Storefront client already takes the public one, as Pilot's does (`createRequestStorefront()` in `app/.server/storefront.ts`). Otherwise let the template use the public token when it is the only one:

```ts
// app/lib/env.ts: add to `Env`
PUBLIC_STOREFRONT_API_TOKEN?: string;
```

```ts
// app/lib/shop.ts
export function shouldUseMockShop(
  env: Pick<
    Env,
    | "MOCK_SHOP"
    | "PRIVATE_STOREFRONT_API_TOKEN"
    | "PUBLIC_STOREFRONT_API_TOKEN"
    | "PUBLIC_STORE_DOMAIN"
  >,
): boolean {
  return (
    env.MOCK_SHOP === "1" ||
    !(env.PRIVATE_STOREFRONT_API_TOKEN || env.PUBLIC_STOREFRONT_API_TOKEN) ||
    isMockShopDomain(env.PUBLIC_STORE_DOMAIN)
  );
}
```

Add `"PUBLIC_STOREFRONT_API_TOKEN"` to the `Pick` of `resolveShopIdentity()` in the same file too. Then, in `createRequestStorefrontClient()`, between the sample shop and the private client:

```ts
// app/lib/storefront.ts
if (!env.PRIVATE_STOREFRONT_API_TOKEN) {
  return createStorefrontClient({
    type: "public",
    requestContext: createShopifyRequestContext({ request, i18n }),
    config: {
      storeDomain: getStoreDomain(env),
      publicStorefrontToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      storefrontId: env.PUBLIC_STOREFRONT_ID,
      cache,
      waitUntil,
    },
  });
}
```

With a private token nothing changes: the client stays private. Never pass the private token as `publicStorefrontToken`. `PUBLIC_STORE_DOMAIN` has to be set as well, or the template reads its example store.

---

## Phase 3: Convert Existing Components to Weaverse Sections

This is the most important phase. Convert the user's existing components into Weaverse-editable sections while **preserving their exact visual output and behavior**.

### 3.1 Conversion Strategy

For each convertible component:

1. **Read the original** — understand props, state, data fetching, styling
2. **Create a Weaverse wrapper** — add schema + optional loader
3. **Keep the original rendering** — don't rewrite the JSX, just wrap it
4. **Register in components.ts** — add namespace import

### 3.2 Conversion Pattern

**Original component (before):**
```tsx
// app/components/hero-banner.tsx
interface HeroBannerProps {
  heading: string;
  subtitle: string;
  backgroundImage: string;
  alignment: "left" | "center";
}

function HeroBanner({ heading, subtitle, backgroundImage, alignment }: HeroBannerProps) {
  return (
    <section className="relative bg-cover bg-center" style={{ backgroundImage: `url(${backgroundImage})` }}>
      <div className={`flex flex-col ${alignment === 'center' ? 'items-center text-center' : 'items-start'}`}>
        <h1 className="text-4xl font-bold">{heading}</h1>
        <p className="text-xl mt-4">{subtitle}</p>
      </div>
    </section>
  );
}
export default HeroBanner;
```

**Converted component (after):**
```tsx
// app/sections/hero-banner.tsx (or keep original path, just add schema)
import {
  createSchema,
  type WeaverseComponentProps,
  type WeaverseImage,
} from "@weaverse/hydrogen/react-router";

interface HeroBannerProps extends WeaverseComponentProps {
  heading: string;
  subtitle: string;
  backgroundImage?: WeaverseImage | string;
  alignment: "left" | "center";
}

function HeroBanner({ heading, subtitle, backgroundImage, alignment, children, ...rest }: HeroBannerProps) {
  const imageUrl = typeof backgroundImage === "object" ? backgroundImage.url : backgroundImage;
  return (
    <section
      {...rest}
      className="relative bg-cover bg-center"
      style={imageUrl ? { backgroundImage: `url(${JSON.stringify(imageUrl)})` } : undefined}
    >
      <div className={`flex flex-col ${alignment === 'center' ? 'items-center text-center' : 'items-start'}`}>
        <h1 className="text-4xl font-bold">{heading}</h1>
        <p className="text-xl mt-4">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}
export default HeroBanner;

export let schema = createSchema({
  type: "hero-banner",
  title: "Hero Banner",
  settings: [
    {
      group: "Content",
      inputs: [
        { type: "text", name: "heading", label: "Heading", defaultValue: "Welcome" },
        { type: "textarea", name: "subtitle", label: "Subtitle" },
        { type: "image", name: "backgroundImage", label: "Background Image" },
        {
          type: "toggle-group",
          name: "alignment",
          label: "Alignment",
          configs: {
            options: [
              { value: "left", label: "Left" },
              { value: "center", label: "Center" },
            ],
          },
          defaultValue: "center",
        },
      ],
    },
  ],
  presets: {
    heading: "Welcome",
    alignment: "center",
  },
});
```

**Key changes:**
- Extend `WeaverseComponentProps` (adds `children`, `loaderData`, and Weaverse internals)
- Spread `{...rest}` on root element (required for Studio interaction)
- Render `{children}` if the component can accept nested sections
- An `image` setting arrives as a `WeaverseImage` object (`url`, `altText`, `width`, `height`), or as a plain URL from a default value or preset. Handle both, and the empty case
- Add `schema` export with `createSchema()`
- Keep the exact same JSX structure and styling

### 3.3 Schema Design Rules

When creating schemas for converted components:

| Original prop type | Schema input type |
|---|---|
| `string` (short text) | `text` |
| `string` (long text) | `textarea` or `richtext` |
| `string` (URL) | `url` |
| `string` (image path) | `image` |
| `string` (hex color) | `color` |
| `number` | `range` (with appropriate min/max/step) |
| `boolean` | `switch` |
| `string` (enum) | `select` or `toggle-group` |
| Object with Shopify data | `product`, `collection`, `blog`, etc. |

**Group settings logically** — match what makes sense for the component, typically:
- "Content" group — text, images, links
- "Design" group — colors, spacing, layout options
- "Advanced" group — visibility, custom CSS class

### 3.4 Converting Data-Fetching Components

If the original component fetches data (e.g., a featured collection), convert the data fetching to a Weaverse loader:

```tsx
import { Cache, gql } from "@shopify/hydrogen";
import type {
  WeaverseCollection,
  WeaverseComponentLoaderArgs,
} from "@weaverse/hydrogen/react-router";

type SectionData = {
  collection?: WeaverseCollection; // a `collection` input
  count: number;
};

const COLLECTION_QUERY = gql(`
  query SectionCollection($handle: String!, $first: Int!, $country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      title
      products(first: $first) { nodes { id title handle } }
    }
  }
`);

export let loader = async ({ weaverse, data }: WeaverseComponentLoaderArgs<SectionData>) => {
  if (!data.collection) return null;
  const result = await weaverse.storefront.graphql(COLLECTION_QUERY, {
    variables: { handle: data.collection.handle, first: data.count ?? 8 },
    cache: Cache.short(),
  });
  if (result.errors) throw new Error("The collection query failed");
  return result.data.collection;
};
```

- `weaverse.storefront` is the same 2026.10 client the routes use: `graphql(doc, { variables, cache })` returns `{ data, errors }` and does not throw. There is no `query()`.
- Pass `cache` explicitly; 2026.10 has no default cache. Use the project's strategies if it has them (Pilot: `CACHE_DEFAULT`, `CACHE_SHORT`, `CACHE_LONG`, `CACHE_NONE` in `app/utils/cache.ts`).
- Handle `errors` the way the project does (Pilot: `unwrapStorefront()` in `app/utils/storefront.ts` throws on them).
- Don't pass `country`/`language`; the client fills `$country`/`$language` from the request.
- Give an input that feeds the loader `shouldRevalidate: true`, or Studio keeps showing the old data after a change.

Use the project's existing `gql()` documents and fragments — don't rewrite them. If they have a `graphql/` directory with shared queries, import from there. A fragment goes into the second argument: `gql(query, [PRODUCT_CARD_FRAGMENT])`.

### 3.5 Register Converted Components

Update `app/weaverse/components.ts`:

```ts
import * as HeroBanner from "~/sections/hero-banner";
import * as FeaturedCollection from "~/sections/featured-collection";
// ... other converted components

export let components: WeaverseComponent[] = [
  HeroBanner,
  FeaturedCollection,
  // ...
];
```

**MUST use `import * as X`** — not `import X from`. This is the most common mistake.

---

## Phase 4: Update Routes

For each route that should be Weaverse-editable:

### 4.1 Route Conversion Pattern

```tsx
// BEFORE — original route
import HeroBanner from "~/components/hero-banner";
import ProductGrid from "~/components/product-grid";
import type { Route } from "./+types/_index";

export async function loader({ context }: Route.LoaderArgs) {
  return { products: await loadFeaturedProducts(context) };
}

export default function Homepage({ loaderData }: Route.ComponentProps) {
  return (
    <div>
      <HeroBanner heading="Sale" subtitle="Big deals" backgroundImage="/sale.jpg" alignment="center" />
      <ProductGrid products={loaderData.products} />
    </div>
  );
}
```

```tsx
// AFTER — Weaverse-enabled route
import HeroBanner from "~/components/hero-banner";
import ProductGrid from "~/components/product-grid";
import { hasWeaversePage, WeaverseContent } from "~/weaverse";
import type { Route } from "./+types/_index";

export async function loader({ context }: Route.LoaderArgs) {
  const weaverseData = await context.weaverse.loadPage({ type: "INDEX" });
  if (hasWeaversePage(weaverseData)) return { weaverseData, products: null };
  return { weaverseData: null, products: await loadFeaturedProducts(context) };
}

export default function Homepage({ loaderData }: Route.ComponentProps) {
  // Renders the loaded page with the registered components
  if (loaderData.weaverseData) return <WeaverseContent />;

  // Nobody has built the page in Studio yet: shoppers keep the page they know
  return (
    <div>
      <HeroBanner heading="Sale" subtitle="Big deals" backgroundImage="/sale.jpg" alignment="center" />
      <ProductGrid products={loaderData.products} />
    </div>
  );
}
```

- With a `createContext` key the loader reads `context.get(weaverseContext)`. With one context object on React Router 8, type it `LoaderFunctionArgs`, see [5.4](#54-typescript-types).
- The loader returns the page under exactly this name, `weaverseData`: `WeaverseContent` reads it from the route's data.
- Data that a section now loads itself (3.4) leaves the route. Data that sections read from the route (the product on a product page) stays: load it with the page in one `Promise.all`.
- Keep the route's `meta`, `headers`, wrappers such as `withStorefrontRateLimit()`, and the element around the content (`<main id="main-content">`).
- A URL that exists only in Weaverse (the `*` catch-all) has nothing to fall back to: `if (!hasWeaversePage(weaverseData)) throw new Response(null, { status: 404 });`
- Tell the user that a converted page changes for shoppers once it is built and published in Studio. After that, the original components in the route can go.

### 4.2 Page Types

| Route | `type` value |
|---|---|
| Homepage (`_index`) | `"INDEX"` |
| Product page | `"PRODUCT"` (with `handle: params.productHandle`) |
| Collection page | `"COLLECTION"` (with `handle: params.collectionHandle`) |
| Collections list (`/collections`) | `"COLLECTION_LIST"` |
| All products (`/products`) | `"ALL_PRODUCTS"` |
| Blog | `"BLOG"` (with `handle: params.blogHandle`) |
| Article | `"ARTICLE"` (with `handle: params.articleHandle`) |
| Shopify page (`/pages/:pageHandle`) | `"PAGE"` (with `handle: params.pageHandle`) |
| Weaverse custom page (the `*` catch-all) | `"CUSTOM"` (no `handle`: resolved from the request URL) |

Studio opens a Weaverse custom page at `/<handle>`, after the market's path prefix, and the theme schema's `routes` cannot remap `CUSTOM`. Keep a route that answers that URL with `loadPage({ type: "CUSTOM" })`, usually the `*` catch-all. If a root-level route serves another resource (for example `:handle` for collections), make it fall back to the custom page when its own resource is missing. See [Custom Pages](https://weaverse.io/docs/features/custom-pages#where-studio-opens-a-custom-page).

### 4.3 Gradual Migration (Recommended)

You don't have to convert all routes at once. Start with:

1. **Homepage** — highest impact, usually simplest
2. **Product page** — merchant value is high
3. **Collection page** — enables visual merchandising
4. **Other pages** — as needed

For routes not yet converted, keep them as-is. Weaverse doesn't interfere with non-Weaverse routes.

---

## Phase 5: Handle Edge Cases

### 5.1 Existing Layout Components

If the project has shared layout components (header, footer, nav):

- **Header/Footer** — keep them outside Weaverse for now, rendered in `root.tsx` Layout
- OR convert them to Weaverse components if the user wants them editable
- Ask the user which approach they prefer

### 5.2 Shared Components (Buttons, Inputs, etc.)

Don't convert primitive/shared components. They stay in `app/components/` and are used inside Weaverse sections.

### 5.3 Third-Party Integrations

If the project uses:
- **Analytics** (GA4, Segment, etc.) — keep in route loaders or root layout
- **A/B testing** — keep outside Weaverse page rendering
- **Custom middleware** — ensure Weaverse CSP doesn't block third-party scripts
- **CMS data** (Contentful, Sanity, etc.) — can coexist; Weaverse handles visual layout, external CMS handles structured content

### 5.4 TypeScript Types

- With `createContext` keys, `weaverseContext` (2.4) carries the type. Nothing to add.
- With one context object whose type comes from the factory (Pilot's `env.d.ts`: `interface RouterContextProvider extends AppContext {}`), adding `weaverse` to the returned object is enough.
- With a context typed by hand, declare the client in a file of your own. TypeScript merges it with the project's declaration:

```ts
// app/weaverse/types.d.ts
import type { WeaverseClient } from "@weaverse/hydrogen/react-router";

declare module "react-router" {
  interface RouterContextProvider {
    weaverse: WeaverseClient;
  }
}
```

React Router 8 types the `context` of loaders and actions as `RouterContextProvider`. Its generated `Route.LoaderArgs` and `Route.ActionArgs` don't show properties added this way (`Property 'weaverse' does not exist`): type those loaders and actions with `LoaderFunctionArgs` and `ActionFunctionArgs` from `react-router`, as Pilot does, or read a `createContext` key. On React Router 7 without middleware it is `AppLoadContext`: declare `weaverse` there too.

---

## Phase 6: Verify

### 6.1 Check the Registry with the Component Manifest

`generateComponentManifest` reads every registered schema and fails on an invalid schema or on a `type` used twice, which `typecheck` and `build` let through. Run it over the whole registry before you hand over. If your environment runs this check for you, leave it to that and add no script.

```js
// scripts/component-manifest.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { generateComponentManifest } from "@weaverse/hydrogen/manifest";
import { createServer } from "vite";
import packageJson from "../package.json" with { type: "json" };

// Shopify's oxygen() plugin runs Vite's `ssr` environment in workerd, so
// `ssrLoadModule` fails there. The registry gets a Node environment of its own.
const server = await createServer({
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false },
  environments: { manifest: { resolve: { noExternal: [/^@weaverse\//] } } },
});

try {
  const { components } = await server.environments.manifest.runner.import(
    "/app/weaverse/components.ts",
  );
  const manifest = await generateComponentManifest(components, {
    source: { name: packageJson.name, revision: `v${packageJson.version}` },
  });
  await mkdir(".weaverse", { recursive: true });
  await writeFile(".weaverse/component-manifest.json", manifest.json);
} finally {
  await server.close();
}
```

The `@weaverse/hydrogen/manifest` entry exists from 6.8. Pilot keeps the same check as `npm run weaverse:manifest` and `weaverse:manifest:check`, and commits the file.

### 6.2 Checklist

- [ ] `npm run dev` starts without errors
- [ ] Existing routes still render correctly (visual regression check)
- [ ] Weaverse Studio preview loads at the local dev URL
- [ ] Converted components appear in Weaverse Studio component picker
- [ ] Theme settings show in Studio > Theme > Customize
- [ ] Converted components render identically to their originals
- [ ] Component schemas expose the right editable settings
- [ ] Data-fetching sections load data correctly
- [ ] `npm run build` completes without errors
- [ ] `npm run typecheck` reports no new errors (on 2026.10 it also runs `hydrogen gql check`)
- [ ] The component manifest generates from the whole registry
- [ ] Cart, checkout, and customer account flows still work
- [ ] No console errors related to CSP

---

## Common Mistakes to Avoid

| Mistake | Fix |
|---|---|
| `import X from` instead of `import * as X` | Always namespace import for component registration |
| Forgetting `{...rest}` on root element | Required for Weaverse Studio drag/drop interaction |
| Not rendering `{children}` in container components | Required for nested sections |
| Overriding existing CSP instead of merging | Append the Studio sources to the project's `directives` |
| Rewriting component JSX "to make it better" | Preserve the exact original rendering |
| Converting ALL components at once | Convert sections first, keep primitives as shared components |
| Using `inspector` in schema | Use `settings` — `inspector` is deprecated |
| Creating `app/weaverse/` outside `app/` | Must be inside the app directory |
| `Env` lacks an index signature | `Env extends WeaverseEnv`, or pass `env: { ...env }` |
| Importing from root `@weaverse/hydrogen` or `/internal` | Import from `@weaverse/hydrogen/react-router` |
| `@weaverse/hydrogen@latest` on classic Hydrogen | `@weaverse/hydrogen@5`, see [references/weaverse-5.md](references/weaverse-5.md) |
| `weaverse.storefront.query(...)` in loaders | `weaverse.storefront.graphql(doc, { variables, cache })` |
| `new WeaverseClient({ ...hydrogenContext })` | Pass `storefront`, `env`, `cache`, `waitUntil`, `request` explicitly |

---

## Quick Reference — File Changes Summary

| File | Action |
|---|---|
| `package.json` | Add `@weaverse/hydrogen` dependency |
| `.env`, `.env.example` | Add `WEAVERSE_PROJECT_ID`, unless the environment provides it |
| `app/weaverse/schema.server.ts` | **CREATE** — theme schema |
| `app/weaverse/style.tsx` | **CREATE** — global styles component |
| `app/weaverse/components.ts` | **CREATE** — component registry |
| `app/weaverse/index.tsx` | **CREATE** — WeaverseContent wrapper |
| `app/weaverse/csp.ts` | **CREATE** — only if the policy has directives of its own |
| `app/weaverse/context.ts` | **CREATE** — only with `createContext` keys |
| `app/lib/env.ts`, `app/lib/shop.ts`, `app/lib/storefront.ts` | **MODIFY** — only in Shopify's template without a private token, see 2.6 |
| `app/root.tsx` middleware or the project's context factory | **MODIFY** — create the `WeaverseClient` |
| `app/root.tsx` | **MODIFY** — wrap with `withWeaverse`, add `<GlobalStyle />` |
| `app/entry.server.tsx` | **MODIFY** — merge Weaverse CSP |
| `app/sections/*.tsx` | **CREATE/MODIFY** — converted components |
| Route files | **MODIFY** — add `weaverse.loadPage()`, render `<WeaverseContent />` |
| `env.d.ts` | **MODIFY** — only if `Env` lacks an index signature |
| `scripts/component-manifest.mjs` | **CREATE** — unless your environment runs the manifest check |
| `.gitignore` | **VERIFY** — `.react-router/` is ignored |
