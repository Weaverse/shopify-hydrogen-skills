# 01 — Project Structure

> Anatomy of a Weaverse Hydrogen theme.

## Directory Layout

Pilot `main` on Hydrogen 2026.10 and `@weaverse/hydrogen` 6:

```
my-theme/
├── app/
│   ├── .server/             # Server-only modules
│   │   ├── context.ts       # createAppContext(): session, storefront, customerAccount, WeaverseClient
│   │   ├── storefront.ts    # Request-scoped Storefront API client
│   │   ├── session.ts       # Cookie session
│   │   ├── cart.ts          # The theme's own cart handlers (market sync, gift cards)
│   │   └── customer-account.ts  # Hydrogen's cart and Customer Account handlers + context.customerAccount
│   ├── components/          # Reusable UI components (Button, Icon, etc.)
│   ├── graphql/             # gql() queries and fragments
│   ├── hooks/               # Custom React hooks
│   ├── routes/              # Route modules
│   ├── sections/            # Weaverse section components
│   ├── styles/              # Global CSS, Tailwind base
│   ├── types/               # TypeScript type definitions
│   ├── utils/               # Helpers (cache.ts, storefront.ts, locale.ts, request-url.ts, route-templates.ts, ...)
│   ├── weaverse/
│   │   ├── components.ts    # Component registry
│   │   ├── schema.server.ts # Theme schema (global settings)
│   │   ├── csp.ts           # Theme + Weaverse Studio CSP directives
│   │   ├── index.tsx        # <WeaverseContent /> (WeaverseHydrogenRoot)
│   │   └── style.tsx        # Global CSS variables from theme settings
│   ├── entry.client.tsx     # Client entry point
│   ├── entry.server.tsx     # Server entry (ServerRouter + CSP)
│   ├── routes.ts            # Route config
│   └── root.tsx             # Root layout (wrapped with withWeaverse)
├── public/                  # Static assets
├── server.ts                # Fetch handler composing the request lifecycle
├── env.d.ts                 # Env + React Router context types
├── vite.config.ts           # Vite build config (Worker entry, oxygen() + localHttps() plugins)
├── react-router.config.ts   # React Router config
├── tsconfig.json            # TypeScript config (@shopify/hydrogen/ts-plugin)
├── .weaverse/component-manifest.json  # Generated from the schemas: `npm run weaverse:manifest`
└── .env                     # Environment variables
```

There is no GraphQL codegen in Hydrogen 2026.10: `@shopify/hydrogen/ts-plugin` infers result types from `gql()` documents, and `npm run typecheck` runs `hydrogen gql check --fail-on-warn`.

## Key Directories

### `app/sections/`

This is where all Weaverse section components live. Each section is either:

- A **single file**: `app/sections/hero-banner.tsx`
- A **directory**: `app/sections/hero-banner/index.tsx` (for complex components with sub-files)

Every section exports:
1. **`default`** — The React component
2. **`schema`** — The `createSchema()` configuration
3. **`loader`** (optional) — Server-side data fetching function

### `app/weaverse/`

Core Weaverse configuration:

- **`components.ts`** — Registers all section components:
  ```tsx
  import type { WeaverseComponent } from '@weaverse/hydrogen/react-router';
  import * as HeroBanner from '~/sections/hero-banner';
  export let components: WeaverseComponent[] = [HeroBanner];
  ```

- **`schema.server.ts`** — Defines global theme settings (colors, typography, layout):
  ```tsx
  import type { WeaverseThemeSchema } from '@weaverse/hydrogen/react-router';
  export let themeSchema: WeaverseThemeSchema = {
    info: {
      version: '1.0.0',
      author: 'Weaverse',
      name: 'My Theme',
      authorProfilePhoto: 'https://example.com/logo.png',
      documentationUrl: 'https://docs.weaverse.io',
      supportUrl: 'https://help.weaverse.io',
    },
    settings: [
      {
        group: 'Colors',
        inputs: [
          { type: 'color', name: 'colorPrimary', label: 'Primary', defaultValue: '#000000' },
        ],
      },
    ],
  };
  ```

- **`csp.ts`** — the theme's CSP directives plus Weaverse Studio's, passed to Hydrogen's `createContentSecurityPolicy()`:
  ```tsx
  import type { ContentSecurityPolicyDirectives } from '@shopify/hydrogen';
  import { getWeaverseStudioCspDirectives } from '@weaverse/hydrogen/react-router';

  export function getCspDirectives(request: Request, checkoutDomain?: string) {
    const directives: ContentSecurityPolicyDirectives = { ...THEME_DIRECTIVES }; // third-party sources
    // ... checkout domain as a media source
    // Studio origins only for a trusted `weaverseHost` (+ 'unsafe-eval' in design mode)
    const studio = getWeaverseStudioCspDirectives(request);
    for (const key of Object.keys(studio) as (keyof typeof studio)[]) {
      directives[key] = [...(directives[key] ?? []), ...(studio[key] ?? [])];
    }
    return directives;
  }
  ```
  The full file is in [09-deployment.md](09-deployment.md#content-security-policy-csp).

### `app/routes/` and `app/routes.ts`

Routes are registered in `app/routes.ts` with `route()`, `index()`, `layout()` and `prefix()` from `@react-router/dev/routes`, under a `:locale?` prefix. Weaverse pages are loaded in route loaders:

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

Paths Hydrogen's handlers own never get route files: `/api/cart`, `/api/predictive-search`, the Storefront API proxy, `/checkout`, discount links (`/discount/{code}`), and the Customer Account paths `/account/login|authorize|refresh|logout`.

## Essential Files

### `app/.server/context.ts`

Hydrogen 2026.10 has no `createHydrogenContext()`. The app builds the per-request values itself, including the `WeaverseClient`:

```tsx
import { WeaverseClient } from '@weaverse/hydrogen/react-router';
import { createCustomerAccount } from '~/.server/customer-account';
import { AppSession } from '~/.server/session';
import { createRequestStorefront, resolveRequestLocale } from '~/.server/storefront';
import { components } from '~/weaverse/components';
import { themeSchema } from '~/weaverse/schema.server';

export async function createAppContext(request: Request, env: Env, executionContext: ExecutionContext) {
  if (!env?.SESSION_SECRET) throw new Error('SESSION_SECRET environment variable is not set');

  const waitUntil = executionContext.waitUntil.bind(executionContext);
  const [cache, session] = await Promise.all([
    caches.open('hydrogen'),
    AppSession.init(request, [env.SESSION_SECRET]),
  ]);
  const storefront = createRequestStorefront({ request, env, cache, waitUntil });
  const customerAccount = createCustomerAccount({ env, request, session, storefront });

  const weaverse = new WeaverseClient({
    storefront,
    locale: resolveRequestLocale(request), // optional, @weaverse/hydrogen 6.1+
    env,
    cache,
    waitUntil,
    request,
    customerAccount,
    themeSchema,
    components,
    throwPageLoadFailures: true,
  });

  return { env, cache, waitUntil, session, storefront, customerAccount, weaverse };
}

export type AppContext = Awaited<ReturnType<typeof createAppContext>>;
```

`createRequestStorefront()` wraps `createShopifyRequestContext()` and `createStorefrontClient()` from `@shopify/hydrogen` (private token when Oxygen injects `PRIVATE_STOREFRONT_API_TOKEN`, public otherwise). See Pilot's `app/.server/storefront.ts`.

### `server.ts`

A module-format fetch handler that composes the request lifecycle (trimmed from Pilot):

```tsx
import { handleShopifyRedirects, handleShopifyRoutes } from '@shopify/hydrogen';
import { createRequestHandler, RouterContextProvider } from 'react-router';
import * as serverBuild from 'virtual:react-router/server-build';
import { createPilotCartHandlers } from '~/.server/cart';
import { createAppContext } from '~/.server/context';
import { getCartHandlers, getCustomerAccountHandlers } from '~/.server/customer-account';
import { predictiveSearchHandlers } from '~/.server/predictive-search';
import { routeTemplates } from '~/utils/route-templates';

const handleRequest = createRequestHandler(serverBuild, process.env.NODE_ENV);

export default {
  async fetch(request: Request, env: Env, executionContext: ExecutionContext) {
    try {
      // 1. Request context and clients
      const appContext = await createAppContext(request, env, executionContext);
      const { session, storefront } = appContext;
      const requestContext = storefront.requestContext;

      // 2. Routes Hydrogen owns (returns null for any other path)
      const cartHandlers = getCartHandlers(env);
      const shopifyRoute = handleShopifyRoutes({
        request,
        requestContext,
        sessionManager: session,
        storefrontClient: storefront,
        routeTemplates,
        handlers: [
          createPilotCartHandlers({
            hydrogenCartHandlers: cartHandlers,
            getCustomerAccessToken: appContext.customerAccount.getCartCustomerAccessToken,
          }),
          cartHandlers,
          predictiveSearchHandlers,
          getCustomerAccountHandlers(env),
        ],
      });
      if (shopifyRoute) {
        const response = await shopifyRoute;
        await commitSession(response, appContext);
        return response;
      }

      // 3. Render the app; loaders read context.storefront, context.weaverse, ...
      const routerContext = Object.assign(new RouterContextProvider(), appContext);
      const response = await handleRequest(request, routerContext);

      // 4. On a 404, look the path up in Shopify's URL redirects
      if (response.status === 404) {
        const redirect = await handleShopifyRedirects({ request, storefrontClient: storefront, routeTemplates });
        if (redirect) return redirect;
      }

      // 5. Commit the session, then apply Shopify's response headers
      await commitSession(response, appContext);
      requestContext.applyResponseHeaders(response.headers);
      return response;
    } catch (error) {
      console.error(error);
      return new Response('An unexpected error occurred', { status: 500 });
    }
  },
};

async function commitSession(response: Response, { session }: Awaited<ReturnType<typeof createAppContext>>) {
  const headers = new Headers((await session.commit()) ?? undefined);
  for (const [name, value] of headers) response.headers.append(name, value);
}
```

### `env.d.ts`

```ts
import type { WeaverseEnv } from '@weaverse/hydrogen/react-router';
import type { AppContext } from './app/.server/context';

declare global {
  interface Env extends WeaverseEnv {
    SESSION_SECRET: string;
    PUBLIC_STORE_DOMAIN: string;
    PUBLIC_STOREFRONT_API_TOKEN?: string;
    PRIVATE_STOREFRONT_API_TOKEN?: string;
    // ...
  }
}

declare module 'react-router' {
  interface AppLoadContext extends AppContext {}
  interface RouterContextProvider extends AppContext {}
}
```

### `root.tsx`

The root `Layout` is wrapped with `withWeaverse`:

```tsx
import { withWeaverse } from '@weaverse/hydrogen/react-router';
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';

export const Layout = withWeaverse(function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
});

export default function App() {
  return <Outlet />;
}
```

Pilot's real root also renders `ShopifyScripts` (from `@shopify/hydrogen/react`) first in `<head>` and wraps the body in its `CartProvider`.

### `entry.server.tsx`

Uses `ServerRouter` from React Router and Hydrogen's `createContentSecurityPolicy` (2026.10.3 and later; no local `app/utils/csp.ts`, no `NonceProvider`). Pilot's policy has no nonce, so Oxygen's full-page cache can store the document:

```tsx
import { createContentSecurityPolicy } from '@shopify/hydrogen';
import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import type { EntryContext, RouterContextProvider } from 'react-router';
import { ServerRouter } from 'react-router';
import { getCspDirectives } from '~/weaverse/csp';

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext,
  context: RouterContextProvider,
) {
  const csp = createContentSecurityPolicy({
    nonce: false,
    shop: {
      checkoutDomain: context.env?.PUBLIC_CHECKOUT_DOMAIN || undefined,
      storeDomain: context.env?.PUBLIC_STORE_DOMAIN || undefined,
    },
    directives: getCspDirectives(request, context.env?.PUBLIC_CHECKOUT_DOMAIN || undefined),
  });

  const body = await renderToReadableStream(
    <ServerRouter context={reactRouterContext} url={request.url} />,
    {
      signal: request.signal,
      onError(error) {
        console.error(error);
        responseStatusCode = 500;
      },
    },
  );
  if (isbot(request.headers.get('user-agent'))) await body.allReady;

  responseHeaders.set('Content-Type', 'text/html');
  // Report-only; switch to csp.applyResponseHeaders(responseHeaders) to enforce
  responseHeaders.set('Content-Security-Policy-Report-Only', csp.header);
  // Pilot also sets Oxygen-Cache-Control + Vary here for anonymous documents
  return new Response(body, { headers: responseHeaders, status: responseStatusCode });
}
```

### `.env`

Required environment variables:

```bash
SESSION_SECRET="your-secret"
PUBLIC_STORE_DOMAIN=your-store.myshopify.com
PUBLIC_STOREFRONT_API_TOKEN=your-token
WEAVERSE_PROJECT_ID=your-project-id

# Optional
PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID=your-client-id
PUBLIC_CHECKOUT_DOMAIN=your-checkout-domain
SHOP_ID=your-shop-id
```

Oxygen injects `PRIVATE_STOREFRONT_API_TOKEN` for a linked storefront.

### `react-router.config.ts`

Hydrogen 2026.10 has no React Router preset (`hydrogenPreset()` is gone). Pilot on React Router 8:

```tsx
import type { Config } from '@react-router/dev/config';

export default {
  appDirectory: 'app',
  buildDirectory: 'dist', // `shopify hydrogen deploy` reads dist/client and dist/server
  ssr: true,
  subResourceIntegrity: false,
  future: {
    unstable_optimizeDeps: true,
  },
} satisfies Config;
```

React Router 8 always behaves as the `v8_*` future flags did, and reports an error if one is still in this file. A theme that is still on React Router 7 keeps its flags.

### `vite.config.ts`

React Router 8 always builds with the Vite Environment API, so the Oxygen Worker entry and options for one build live under `environments`, not under `build` with `isSsrBuild` (trimmed from Pilot):

```tsx
import { reactRouter } from '@react-router/dev/vite';
import { localHttps } from '@shopify/hydrogen/vite';
import { oxygen } from '@shopify/mini-oxygen/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig(() => ({
  plugins: [
    localHttps({ enabled: process.env.npm_lifecycle_event === 'dev:https', port: 3456 }),
    ...oxygen({ compatibilityDate: '2026-10-01' }),
    reactRouter(),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  build: { assetsInlineLimit: 0 },
  environments: {
    // Without this input React Router bundles its own server build, which Oxygen refuses to start
    ssr: { build: { rollupOptions: { input: './server.ts' } } },
    // Browser-only build options, such as `manualChunks`, go under `client`
    client: { build: {} },
  },
}));
```

Pilot runs Vite through [Vite+](https://viteplus.dev) (`vp dev`, `vp check`), so its file imports `defineConfig` from `vite-plus` and also holds the lint and format rules.

### `.gitignore` (must include)

```
.react-router/
node_modules/
dist/
# Generated by @shopify/hydrogen/ts-plugin
storefront-graphql-env.d.ts
customer-account-graphql-env.d.ts
```
