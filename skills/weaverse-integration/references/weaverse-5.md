# Integrate Weaverse 5 into Classic Hydrogen

For `@shopify/hydrogen` 2025.5 to 2026.4 on React Router 7: the project calls `createHydrogenContext()` and `storefront.query()`. `@weaverse/hydrogen` 6 does not run there.

This page replaces the code of Phases 2 to 4 in [SKILL.md](../SKILL.md). The analysis, the conversion rules, the page types and the checklist stay the same. It was run on Shopify's classic skeleton with Hydrogen 2026.4.9, React Router 7.18 and `@weaverse/hydrogen` 5.25.

## Names

Import everything from the root entry, `@weaverse/hydrogen`. The `/react-router` and `/manifest` entries and the names on the right belong to 6 and don't exist in 5.

| Write (5) | Not (6) |
|---|---|
| `HydrogenComponent` | `WeaverseComponent` |
| `HydrogenComponentProps` | `WeaverseComponentProps` |
| `ComponentLoaderArgs` | `WeaverseComponentLoaderArgs` |
| `HydrogenThemeSchema` | `WeaverseThemeSchema` |
| `storefront.query()`, `` `#graphql ...` as const `` | `storefront.graphql()`, `gql()` |
| `storefront.CacheShort()` | `Cache.short()` |

`WeaverseClient`, `WeaverseHydrogenRoot`, `withWeaverse`, `useThemeSettings`, `createSchema`, `WeaverseImage` and `WeaverseCollection` have the same names in both.

## Install

Current 5.x needs React 19 and brings `react`, `react-dom` and `react-router` as dependencies of its own. In a project on React 18, which Shopify's classic skeleton is, npm installs a second copy of them without an error, and Weaverse's hooks then read the wrong React and the wrong router.

1. On React 18, move the project to React 19 first (`react`, `react-dom`, `@types/react`, `@types/react-dom`). It is a change of its own with small fixes in the project's components, such as `RefObject<HTMLInputElement | null>`. Tell the user before you do it.
2. Install the SDK with the project's package manager: `npm install @weaverse/hydrogen@5`. Not `@latest`, that is 6.
3. Check that there is one copy of each: `npm ls react react-router`. If `@weaverse/hydrogen` has a `react-router` of its own, override it in `package.json` and install again:

```json
"overrides": {
  "@weaverse/hydrogen": { "react-router": "$react-router" }
}
```

`WEAVERSE_PROJECT_ID` works as described in 2.2 of the skill. Step 2.6 doesn't apply: `createHydrogenContext()` reads `PUBLIC_STOREFRONT_API_TOKEN` itself. `HydrogenEnv` in the project's `Env` is enough for the types.

## `app/weaverse/`

```ts
// app/weaverse/schema.server.ts
import type { HydrogenThemeSchema } from "@weaverse/hydrogen";
import pkg from "../../package.json";

export let themeSchema: HydrogenThemeSchema = {
  info: {
    version: pkg.version,
    author: "Your Store Name",
    name: "Your Theme Name",
    authorProfilePhoto: "https://example.com/logo.png",
    documentationUrl: "https://example.com/docs",
    supportUrl: "https://example.com/support",
  },
  settings: [
    {
      group: "Colors",
      inputs: [
        { type: "color", name: "colorBackground", label: "Background", defaultValue: "#ffffff" },
        { type: "color", name: "colorText", label: "Text", defaultValue: "#1a1a1a" },
      ],
    },
  ],
};
```

`app/weaverse/style.tsx` is the `GlobalStyle` component of the skill, with `useThemeSettings` from `@weaverse/hydrogen`.

```ts
// app/weaverse/components.ts
import type { HydrogenComponent } from "@weaverse/hydrogen";
import * as FeaturedCollection from "~/sections/featured-collection";
import * as HeroBanner from "~/sections/hero-banner";

export let components: HydrogenComponent[] = [HeroBanner, FeaturedCollection];
```

```tsx
// app/weaverse/index.tsx
import { WeaverseHydrogenRoot, type WeaverseLoaderData } from "@weaverse/hydrogen";
import { components } from "./components";

export function WeaverseContent() {
  return <WeaverseHydrogenRoot components={components} errorComponent={LoadError} />;
}

function LoadError() {
  return <p role="alert">This content could not be loaded.</p>;
}

// For a page that doesn't exist in Studio, loadPage() returns a placeholder that
// says "Please add new section to start."; 5.x marks it only in the page ID. A
// page that exists but has no section yet holds only its root item. Studio's
// design mode needs both, shoppers must not see either.
export function hasWeaversePage(
  weaverseData: WeaverseLoaderData | null,
): weaverseData is WeaverseLoaderData {
  const page = weaverseData?.page;
  if (!page?.id) return false;
  if (weaverseData?.configs?.requestInfo?.queries?.isDesignMode) return true;
  return !page.id.includes("fallback") && page.items.length > 1;
}
```

```ts
// app/weaverse/csp.ts
const STUDIO_HOST = /^https:\/\/(?:[a-z0-9-]+\.)*weaverse\.(?:io|dev)$/;

// Anyone can write `weaverseHost` into a URL, so only Weaverse's own hosts pass
export function getWeaverseCsp(request: Request) {
  const studio = new URL(request.url).searchParams.get("weaverseHost");
  if (!studio || !STUDIO_HOST.test(studio)) return {};

  return {
    defaultSrc: [studio, "'unsafe-eval'"],
    connectSrc: [studio],
    styleSrc: [studio],
    frameAncestors: [studio],
  };
}
```

## Context

Create the client from the classic context, where the project calls `createHydrogenContext()` (`app/lib/context.ts` in Shopify's skeleton):

```ts
import { WeaverseClient } from "@weaverse/hydrogen";
import { components } from "~/weaverse/components";
import { themeSchema } from "~/weaverse/schema.server";

// after: const hydrogenContext = createHydrogenContext({ ... }, additionalContext);
const weaverse = new WeaverseClient({
  ...hydrogenContext,
  request,
  cache,
  themeSchema,
  components,
});

// keeps the context instance; don't spread it into a plain object
return Object.assign(hydrogenContext, { weaverse });
```

Routes then read `context.weaverse`. Declare it in a file of your own, so `env.d.ts` and the project's declarations stay as they are:

```ts
// app/weaverse/types.d.ts
import type { WeaverseClient } from "@weaverse/hydrogen";

declare global {
  interface HydrogenAdditionalContext {
    weaverse: WeaverseClient;
  }
}
```

This works where Hydrogen types the context (`@shopify/hydrogen/react-router-types` in `env.d.ts` or `tsconfig.json`). A project that declares `AppLoadContext` by hand gets `weaverse: WeaverseClient` in `declare module "react-router" { interface AppLoadContext { ... } }` instead.

## Root and Entry

In `app/root.tsx`, wrap `Layout`, put `<GlobalStyle />` into `<head>`, and return the theme settings from the loader as `weaverseTheme`:

```tsx
import { withWeaverse } from "@weaverse/hydrogen";
import { GlobalStyle } from "~/weaverse/style";

// in the root loader, in parallel with the header query
const [header, weaverseTheme] = await Promise.all([
  storefront.query(HEADER_QUERY, { cache: storefront.CacheLong() }),
  context.weaverse.loadThemeSettings(),
]);

export const Layout = withWeaverse(function RootLayout({
  children,
}: {
  children?: React.ReactNode;
}) {
  // ... their existing Layout code, unchanged
});
```

In `app/entry.server.tsx`, add the Studio sources to the policy the project already sends. Hydrogen appends them to its defaults, and the nonce stays:

```tsx
const { nonce, header, NonceProvider } = createContentSecurityPolicy({
  ...getWeaverseCsp(request),
  shop: {
    checkoutDomain: context.env.PUBLIC_CHECKOUT_DOMAIN,
    storeDomain: context.env.PUBLIC_STORE_DOMAIN,
  },
});
```

If the project passes directives of its own, merge the arrays per directive instead of overwriting them.

## A Section with a Loader

```tsx
// app/sections/featured-collection.tsx
import {
  type ComponentLoaderArgs,
  createSchema,
  type HydrogenComponentProps,
  type WeaverseCollection,
} from "@weaverse/hydrogen";
import { Link } from "react-router";
import type { FeaturedCollectionSectionQuery } from "storefrontapi.generated";

type FeaturedCollectionData = {
  collection?: WeaverseCollection; // a `collection` input
  productsCount: number;
};

interface FeaturedCollectionProps
  extends HydrogenComponentProps<Awaited<ReturnType<typeof loader>>>, FeaturedCollectionData {}

export default function FeaturedCollection(props: FeaturedCollectionProps) {
  const { loaderData, collection: _, productsCount: __, children, ...rest } = props;
  const collection = loaderData?.collection;

  return (
    <section {...rest}>
      <h2>{collection?.title}</h2>
      {collection?.products.nodes.map((product) => (
        <Link key={product.id} to={`/products/${product.handle}`}>
          {product.title}
        </Link>
      ))}
      {children}
    </section>
  );
}

const FEATURED_COLLECTION_QUERY = `#graphql
  query FeaturedCollectionSection(
    $handle: String!
    $first: Int!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      title
      products(first: $first) { nodes { id title handle } }
    }
  }
` as const;

export async function loader({ weaverse, data }: ComponentLoaderArgs<FeaturedCollectionData>) {
  const { storefront } = weaverse;
  if (!data.collection) return null;

  return storefront.query<FeaturedCollectionSectionQuery>(FEATURED_COLLECTION_QUERY, {
    variables: { handle: data.collection.handle, first: data.productsCount ?? 4 },
    cache: storefront.CacheShort(),
  });
}

export const schema = createSchema({
  type: "featured-collection",
  title: "Featured collection",
  settings: [
    {
      group: "Collection",
      inputs: [
        { type: "collection", name: "collection", label: "Collection", shouldRevalidate: true },
        {
          type: "range",
          name: "productsCount",
          label: "Products to show",
          configs: { min: 2, max: 12, step: 1 },
          defaultValue: 4,
          shouldRevalidate: true,
        },
      ],
    },
  ],
  presets: { productsCount: 4 },
});
```

Run the project's `codegen` after you add or change a query; it writes `FeaturedCollectionSectionQuery` into `storefrontapi.generated.d.ts`. `query()` returns the data itself and throws on errors.

## Routes and Manifest

The route pattern of 4.1 works as written: `context.weaverse.loadPage({ type: "INDEX" })`, `hasWeaversePage()`, `<WeaverseContent />`.

The manifest script of 6.1 works with one other import, because 5.x has no `/manifest` entry:

```js
import { generateComponentManifest } from "@weaverse/schema/manifest";
```

`@weaverse/schema` is a dependency of the SDK. With pnpm, which keeps it out of the project's own `node_modules`, add it as a dev dependency at the version the SDK uses (`npm view @weaverse/hydrogen@5 dependencies`).
