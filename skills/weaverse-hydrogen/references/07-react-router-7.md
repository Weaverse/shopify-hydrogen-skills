# 07 — React Router

> Routes, layouts, loaders/actions, conventions, imports. For React Router 8, with what differs on 7.

## Imports

Pilot runs on React Router 8 since 2026.12.8; themes made from an earlier release are still on 7. `@weaverse/hydrogen` 6.4 and later supports both, so read `react-router` in the project's `package.json` and keep it and `@react-router/dev` on the same version. All router imports come from `react-router` (the `react-router-dom` package is gone in 8):

```tsx
// ✅ React Router 7 and 8
import { useLoaderData, useNavigate, Link, Outlet } from 'react-router';
import type { LoaderFunctionArgs, ActionFunctionArgs } from 'react-router';

// ❌ Remix / classic Hydrogen (removed)
import { useLoaderData } from '@remix-run/react';
import type { LoaderFunctionArgs } from '@shopify/remix-oxygen';
```

## React Router 7 or 8

What the code of a section or route has to respect:

| | React Router 8 | React Router 7 |
| --- | --- | --- |
| Loader result in `meta`, `matches` and `useMatches()` | `loaderData` (`data` is gone) | `loaderData`; `data` still works, deprecated |
| `request.url` in loaders, actions and middleware | Raw: `/products/hat.data?_routes=...` on a client-side navigation | The same with `v8_passThroughRequests`, which Pilot set; otherwise already clean |
| Clean page URL | The `url` argument, or Pilot's `getRequestUrl(request)` | Pilot's `getRequestUrl(request)` |
| `future.v8_*` in `react-router.config.ts` | An error: the flags are always on | Keep the ones the theme sets |
| Options for one build in `vite.config.ts` | `environments.ssr` / `environments.client` | `build`, with `isSsrBuild` |
| Requires | Node.js 22.22, React 19.2.7, Vite 7 | Node.js 20 |

Don't move a theme from 7 to 8 while doing something else; that upgrade is in the `hydrogen-upgrades` skill, `references/upgrade-2026.10.3-to-2026.10.5.md`.

## Configuration

### `react-router.config.ts`

Hydrogen 2026.10 has no React Router preset, so the theme sets the values itself (see [01-project-structure.md](01-project-structure.md#react-routerconfigts)):

```tsx
import type { Config } from '@react-router/dev/config';

export default {
  appDirectory: 'app',
  buildDirectory: 'dist',
  ssr: true,
} satisfies Config;
```

### TypeScript

```jsonc
// tsconfig.json (trimmed from Pilot)
{
  "include": ["./**/*.d.ts", "./**/*.ts", "./**/*.tsx", "**/.server/**/*", ".react-router/types/**/*"],
  "compilerOptions": {
    "rootDirs": [".", "./.react-router/types"],
    "types": ["@shopify/oxygen-workers-types", "node", "react-router", "vite/client"],
    "paths": { "~/*": ["./app/*"] },
    "plugins": [{ "name": "@shopify/hydrogen/ts-plugin" }]
  }
}
```

Keep `"**/.server/**/*"`: the other patterns skip folders that start with a dot, and Vite+ 1.11.1 then can't resolve `~/` imports in `app/.server/`.

### `.gitignore`

```
.react-router/
storefront-graphql-env.d.ts
customer-account-graphql-env.d.ts
```

### `env.d.ts`

`server.ts` copies the object returned by `createAppContext()` onto React Router's context, so the context types extend it:

```tsx
import type { AppContext } from './app/.server/context';

declare module 'react-router' {
  interface AppLoadContext extends AppContext {}
  interface RouterContextProvider extends AppContext {}
}
```

## Route Config (`app/routes.ts`)

Pilot registers routes programmatically with `@react-router/dev/routes` (no flat file routing; `hydrogenRoutes()` is gone in Hydrogen 2026.10). Every page sits under an optional `:locale?` prefix:

```tsx
// app/routes.ts (trimmed)
import { index, layout, prefix, type RouteConfig, route } from '@react-router/dev/routes';

export default [
  route('robots.txt', 'routes/seo/robots.ts'),
  layout('routes/market-guard-resources.ts', [
    ...prefix(':locale?', [
      route('sitemap.xml', 'routes/seo/sitemap.ts'),
      route('cart/checkout', 'routes/cart/checkout.tsx'),
      // ... other resource routes
    ]),
  ]),
  layout('routes/market-guard.ts', [
    ...prefix(':locale?', [
      index('routes/home.tsx'),
      route('products/:productHandle', 'routes/products/product.tsx'),
      route('collections/:collectionHandle', 'routes/collections/collection.tsx'),
      route('pages/:pageHandle', 'routes/pages/regular-page.tsx'),
      // ... other pages
      route('*', 'routes/catch-all.tsx'), // Weaverse custom pages
    ]),
  ]),
] satisfies RouteConfig;
```

Don't add route files for paths Hydrogen's handlers own in `server.ts`: `/api/cart`, `/api/predictive-search`, the Storefront API proxy, `/checkout`, `/discount/{code}` (since 2026.10.5) and `/account/login|authorize|refresh|logout`. Link to the account paths with a plain `<a>`/`<form>`, not `<Link>`/`<Form>`.

## Route Structure with Weaverse

Pilot renders Weaverse content through a small wrapper:

```tsx
// app/weaverse/index.tsx
import { WeaverseHydrogenRoot } from '@weaverse/hydrogen/react-router';
import { GenericError } from '~/components/root/generic-error';
import { components } from './components';

export function WeaverseContent() {
  return <WeaverseHydrogenRoot components={components} errorComponent={GenericError} />;
}
```

### Homepage

```tsx
// app/routes/home.tsx
import type { LoaderFunctionArgs } from 'react-router';
import { WeaverseContent } from '~/weaverse';

export async function loader({ context }: LoaderFunctionArgs) {
  let weaverseData = await context.weaverse.loadPage({ type: 'INDEX' });
  return { weaverseData };
}

export default function Homepage() {
  return <WeaverseContent />;
}
```

### Product Page

```tsx
// app/routes/products/product.tsx
import { getSelectedProductOptions } from '@weaverse/hydrogen/react-router';
import type { LoaderFunctionArgs } from 'react-router';
import { PRODUCT_QUERY } from '~/graphql/queries';
import { CACHE_DEFAULT } from '~/utils/cache';
import { unwrapStorefront } from '~/utils/storefront';
import { WeaverseContent } from '~/weaverse';

export async function loader({ context, params, request }: LoaderFunctionArgs) {
  let { productHandle: handle } = params;
  let { storefront, weaverse } = context;
  if (!handle) throw new Response(null, { status: 404 });

  // Shopify and Weaverse data in parallel
  let [{ product }, weaverseData] = await Promise.all([
    storefront
      .graphql(PRODUCT_QUERY, {
        variables: { handle, selectedOptions: getSelectedProductOptions(request) },
        cache: CACHE_DEFAULT,
      })
      .then(unwrapStorefront),
    weaverse.loadPage({ type: 'PRODUCT', handle }),
  ]);

  if (!product) throw new Response('Product not found', { status: 404 });
  return { product, weaverseData };
}

export default function ProductPage() {
  return <WeaverseContent />;
}
```

Pilot's real product route also wraps `<WeaverseContent />` in Hydrogen's `ProductProvider` (from `createProductComponents()` in `@shopify/hydrogen/react`) so every section reads the same variant selection.

### Collection Page

```tsx
// app/routes/collections/collection.tsx
export async function loader({ context, params }: LoaderFunctionArgs) {
  let weaverseData = await context.weaverse.loadPage({
    type: 'COLLECTION',
    handle: params.collectionHandle,
  });
  return { weaverseData };
}

export default function CollectionPage() {
  return <WeaverseContent />;
}
```

### Regular Page

```tsx
// app/routes/pages/regular-page.tsx
export async function loader({ context, params }: LoaderFunctionArgs) {
  let weaverseData = await context.weaverse.loadPage({
    type: 'PAGE',
    handle: params.pageHandle,
  });
  return { weaverseData };
}
```

## Entry Server

Uses `ServerRouter` and Hydrogen's `createContentSecurityPolicy({ nonce: false, shop, directives })` from `@shopify/hydrogen` (no `NonceProvider`). Full file: [01-project-structure.md](01-project-structure.md#entryservertsx).

## Loader Patterns

### Return data directly

```tsx
export async function loader({ context }: LoaderFunctionArgs) {
  let data = await context.weaverse.loadPage({ type: 'INDEX' });
  return { weaverseData: data };  // No json() wrapper
}
```

### Read the page's URL

A loader gets the raw request. On a client-side navigation its URL ends in `.data` and carries React Router's own parameters, so a redirect, canonical link or market built from `request.url` is wrong. Pilot reads page URLs through one helper:

```tsx
import { redirect, type LoaderFunctionArgs } from 'react-router';
import { getRequestUrl } from '~/utils/request-url';

export async function loader({ request }: LoaderFunctionArgs) {
  let url = getRequestUrl(request);
  if (url.searchParams.has('old')) {
    url.searchParams.delete('old');
    throw redirect(url.toString());
  }
  return { canonical: url.href };
}
```

### Actions

```tsx
export async function action({ request, context }: ActionFunctionArgs) {
  let formData = await request.formData();
  // Process form data
  return { success: true };
}
```

### Meta

```tsx
import type { MetaArgs } from 'react-router';

export function meta({ loaderData }: MetaArgs<typeof loader>) {
  return [
    { title: loaderData?.page?.title || 'My Store' },
    { name: 'description', content: loaderData?.page?.description || '' },
  ];
}
```

`loaderData` is `undefined` when the loader failed, so read it with `?.`. Pilot's pages return a `seo` object from the loader and export `meta = ({ matches }) => seoMetaFromMatches(matches)` (`~/utils/seo`), which merges it with the root's.

## Key Hooks

```tsx
import {
  useLoaderData,    // Access loader data in components
  useActionData,    // Access action return data
  useNavigate,      // Programmatic navigation
  useParams,        // URL params
  useSearchParams,  // Query string params
  useLocation,      // Current location
  Link,             // Navigation link
  NavLink,          // Navigation link with active state
  Form,             // Form with action
  Outlet,           // Render child routes
} from 'react-router';
```
