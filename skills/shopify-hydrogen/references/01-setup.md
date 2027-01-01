# Setup: `server.ts` and the App Context

Reference implementation: [Pilot](https://github.com/Weaverse/pilot) `main` (`server.ts`, `app/.server/*`), on `@shopify/hydrogen` 2026.10.

## Overview

Hydrogen 2026.10 has no `createHydrogenContext()` and no Hydrogen `createRequestHandler`. The app builds its own context and composes the request lifecycle in `server.ts`:

1. Build the app context (session, storefront client, customer account, CMS client).
2. Let Hydrogen answer the routes it owns with `handleShopifyRoutes()`.
3. Render the app with React Router's `createRequestHandler`.
4. Commit the session and apply Shopify's response headers.
5. On a 404, look the path up in Shopify's URL redirects with `handleShopifyRedirects()`.

Shopify's React Router template runs the same phases in a root-route `middleware` export. Pilot keeps them in `server.ts`; the phase-by-phase mapping is in [05-storefront-contracts.md](05-storefront-contracts.md#serverts-vs-shopifys-root-middleware-template). Before a deploy, run the [production checklist](05-storefront-contracts.md#production-checklist).

> Upgrading from classic Hydrogen (2026.4 and earlier)? See the `hydrogen-upgrades` skill, `upgrade-2026.4.7-to-2026.10.2.md`.

## Env Vars

```bash
SESSION_SECRET=                         # signs the session cookie
PUBLIC_STORE_DOMAIN=                    # e.g. mystore.myshopify.com
PUBLIC_STOREFRONT_API_TOKEN=            # public token
PRIVATE_STOREFRONT_API_TOKEN=           # injected by Oxygen for a linked storefront
PUBLIC_STOREFRONT_ID=                   # storefront ID
PUBLIC_CHECKOUT_DOMAIN=                 # checkout domain for CSP
SHOP_ID=                                # numeric shop ID (Customer Accounts)
PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID=  # Customer Account API client ID
```

Declare them on the global `Env` interface in `env.d.ts`. In a Weaverse theme, `Env extends WeaverseEnv` (from `@weaverse/hydrogen/react-router`).

## `server.ts`

```ts
import { handleShopifyRedirects, handleShopifyRoutes } from "@shopify/hydrogen";
import { createRequestHandler, RouterContextProvider } from "react-router";
import * as serverBuild from "virtual:react-router/server-build";
import { createPilotCartHandlers } from "~/.server/cart";
import { createAppContext } from "~/.server/context";
import { getCartHandlers, getCustomerAccountHandlers } from "~/.server/customer-account";
import { predictiveSearchHandlers } from "~/.server/predictive-search";
import { routeTemplates } from "~/utils/route-templates";

const handleRequest = createRequestHandler(serverBuild, process.env.NODE_ENV);

export default {
  async fetch(request: Request, env: Env, executionContext: ExecutionContext) {
    try {
      // 1. The request context and clients
      const appContext = await createAppContext(request, env, executionContext);
      const { session, storefront } = appContext;
      const requestContext = storefront.requestContext;

      // 2. Routes Hydrogen owns: /api/cart, predictive search, /account/login, ...
      const cartHandlers = getCartHandlers(env);
      const shopifyRoute = handleShopifyRoutes({
        request,
        requestContext,
        sessionManager: session,
        storefrontClient: storefront,
        routeTemplates,
        handlers: [
          // App handlers that wrap a library handler go first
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

      // 3. Render the app; loaders read `context.storefront`, `context.session`, ...
      const routerContext = Object.assign(new RouterContextProvider(), appContext);
      const response = await handleRequest(request, routerContext);

      // 4. On a 404, look the path up in Shopify's URL redirects
      if (response.status === 404) {
        const redirect = await handleShopifyRedirects({
          request,
          storefrontClient: storefront,
          routeTemplates,
        });
        if (redirect) return redirect;
      }

      // 5. Commit the session, then apply Shopify's response headers
      await commitSession(response, appContext);
      requestContext.applyResponseHeaders(response.headers);
      return response;
    } catch (error) {
      console.error(error);
      return new Response("An unexpected error occurred", { status: 500 });
    }
  },
};

/** Appends the session cookie when the request changed the session. */
async function commitSession(
  response: Response,
  { session }: Awaited<ReturnType<typeof createAppContext>>,
) {
  const headers = new Headers((await session.commit()) ?? undefined);
  for (const [name, value] of headers) response.headers.append(name, value);
}
```

Notes:

- `handleShopifyRoutes` decides synchronously: a `Promise<Response>` for a path a handler owns, otherwise `null`.
- Handlers match in order. Pilot's `POST /api/cart` syncs the cart's market and customer, then delegates to `cartHandlers`, so it is listed first.
- Hydrogen-owned paths are exact and never carry a market prefix (registered handlers also match with the prefix stripped). Pilot resolves their market from the same-origin `Referer` (and from `return_to` for `/account/login`).
- Besides the registered handlers, `handleShopifyRoutes` answers the Storefront API proxy, `/checkout`, cart and `/buy` permalinks, discount links (2026.10.5), the AJAX cart, `/.well-known/ucp`, `/api/mcp` and `/api/ucp/mcp`. The full list is in [05-storefront-contracts.md](05-storefront-contracts.md#routes-hydrogen-owns).
- Pilot's real `server.ts` also rejects a `GET`/`HEAD` with a body, collapses `//` in paths, rewrites `http:` to `https:` behind a TLS-terminating proxy (`x-forwarded-proto`), makes the redirect lookup market-aware, and routes cart permalinks without a `payment` param to its own `/cart/:lines` route.

## Route Templates

```ts
// app/utils/route-templates.ts
import { defineShopifyRouteTemplates } from "@shopify/hydrogen";

// Maps Shopify resources to your routes: `?variant=` product links, URL
// redirects and `ShopifyScripts` links. Never include a market prefix.
// (`createShopifyRouteTemplates` is the deprecated alias.)
export const routeTemplates = defineShopifyRouteTemplates({
  productInCollection: "/products/:productHandle",
});
```

## `createAppContext()`

```ts
// app/.server/context.ts
export async function createAppContext(
  request: Request,
  env: Env,
  executionContext: ExecutionContext,
) {
  if (!env?.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable is not set");
  }

  const waitUntil = executionContext.waitUntil.bind(executionContext);
  const [cache, session] = await Promise.all([
    caches.open("hydrogen"),
    AppSession.init(request, [env.SESSION_SECRET]),
  ]);
  const storefront = createRequestStorefront({ request, env, cache, waitUntil });
  const customerAccount = createCustomerAccount({ env, request, session, storefront });
  // A CMS client goes here too, e.g. Weaverse's `new WeaverseClient({ storefront, env, cache, waitUntil, request, ... })`

  return { env, cache, waitUntil, session, storefront, customerAccount };
}

export type AppContext = Awaited<ReturnType<typeof createAppContext>>;
```

Type it onto React Router's context in `env.d.ts`, so loaders keep reading `context.storefront` and friends:

```ts
declare module "react-router" {
  interface AppLoadContext extends AppContext {}
  interface RouterContextProvider extends AppContext {}
}
```

## Locale Definition

`createShopifyRequestContext` takes a module-scope `defineShopifyI18n` definition as `i18n` (since 2026.10.3). Passing a fixed `{ language, country, pathPrefix }` instead is deprecated.

```ts
// app/utils/locale.ts
import { defineShopifyI18n } from "@shopify/hydrogen";

export const i18n = defineShopifyI18n({
  defaultLocale: { language: "EN", country: "US" }, // served unprefixed
  routing: {
    type: "pathname",
    locales: [
      { language: "FR", country: "CA" }, // → /fr-ca
      { language: "ZH_TW", country: "TW", pathSegment: "zh-tw" }, // pin a prefix
    ],
  },
});
```

Pilot builds the list from its `SUPPORTED_LOCALES` (Shopify's provider language, the existing prefix as `pathSegment`); the `hydrogen-markets-localization` skill covers the full market model.

## The Storefront Client

```ts
// app/.server/storefront.ts
import {
  type CacheInstance,
  type CachingStrategy,
  createShopifyRequestContext,
  createStorefrontClient,
  type PublicStorefrontClient,
  type RequestScopedPrivateStorefrontClient,
} from "@shopify/hydrogen";
import { i18n, providerLocaleFor } from "~/utils/locale";

// The bare client types drop `cache` from `graphql()` options; carry it.
type StorefrontCallOptions = { cache?: CachingStrategy };

export type Storefront = (
  | RequestScopedPrivateStorefrontClient<StorefrontCallOptions>
  | PublicStorefrontClient<StorefrontCallOptions>
) & { locale: StorefrontLocale }; // StorefrontLocale: your market shape plus `pathPrefix`

export function createRequestStorefront({
  request,
  env,
  cache,
  waitUntil,
}: {
  request: Request;
  env: Env;
  cache: CacheInstance;
  waitUntil: ExecutionContext["waitUntil"];
}): Storefront {
  // Pilot resolves the market itself (`.data` suffix, `Referer` for unprefixed
  // Hydrogen endpoints) and passes it as `locale`. Without such needs, omit
  // `locale` and Hydrogen matches it from the URL with `i18n`.
  const locale = providerLocaleFor(resolveRequestLocale(request));
  const buyerIp = getBuyerIp(request.headers); // `oxygen-buyer-ip`, then proxy headers
  const config = {
    storeDomain: env.PUBLIC_STORE_DOMAIN,
    storefrontId: env.PUBLIC_STOREFRONT_ID || undefined,
    cache,
    waitUntil,
  };

  // Oxygen injects the private token for a linked storefront; the private
  // client forwards the buyer IP for Shopify's bot protection.
  if (env.PRIVATE_STOREFRONT_API_TOKEN && buyerIp) {
    return createStorefrontClient({
      type: "private",
      requestContext: createShopifyRequestContext({ request, i18n, locale, buyerIp }),
      config: { ...config, privateStorefrontToken: env.PRIVATE_STOREFRONT_API_TOKEN },
    }) as Storefront;
  }

  return createStorefrontClient({
    type: "public",
    requestContext: createShopifyRequestContext({ request, i18n, locale }),
    config: { ...config, publicStorefrontToken: env.PUBLIC_STOREFRONT_API_TOKEN || undefined },
  }) as Storefront;
}
```

The client exposes `storefront.graphql(doc, { variables, cache })`, `storefront.locale` (the resolved market; `storefront.i18n` is its deprecated alias) and `storefront.requestContext`. See Pilot's `app/.server/storefront.ts` for the market resolver and buyer-IP lookup.

## Querying in Routes

```ts
import { gql, type StorefrontApi } from "@shopify/hydrogen";
import { CACHE_DEFAULT } from "~/utils/cache";
import { unwrapStorefront } from "~/utils/storefront";

export const PRODUCT_QUERY = gql(
  `
  query product($country: CountryCode, $language: LanguageCode, $handle: String!)
  @inContext(country: $country, language: $language) {
    product(handle: $handle) { ...ProductDetails }
  }
`,
  [PRODUCT_FRAGMENT], // fragments are passed, not interpolated
);
export type ProductQuery = StorefrontApi.ResultOf<typeof PRODUCT_QUERY>;

export async function loader({ context, params }: LoaderFunctionArgs) {
  const { product } = await context.storefront
    .graphql(PRODUCT_QUERY, {
      variables: { handle: params.productHandle }, // no country/language
      cache: CACHE_DEFAULT,
    })
    .then(unwrapStorefront);
  if (!product) throw new Response(null, { status: 404 });
  return { product };
}
```

`graphql()` returns `{ data, errors, headers }` and doesn't throw on GraphQL errors. Pilot keeps the throwing contract with a helper:

```ts
// app/utils/storefront.ts
import type { GraphQLFormattedError } from "@shopify/hydrogen";

export function unwrapStorefront<T>(result: {
  data: T | null;
  errors?: GraphQLFormattedError[];
}): T {
  if (result.errors?.length || !result.data) {
    const messages = result.errors?.map(({ message }) => message) ?? ["No data returned"];
    throw new Error(`[storefront.graphql] ${messages.join("\n")}`);
  }
  return result.data;
}
```

Customer Account documents use `gql` from `@shopify/hydrogen/customer-account`.

## Session

The session implements Hydrogen's `WritableCustomerSessionManager` (from `@shopify/hydrogen/customer-account`) on React Router's cookie storage, and `commit()` returns headers only when something changed, so anonymous pages get no `Set-Cookie` and stay full-page cacheable:

```ts
import type { WritableCustomerSessionManager } from "@shopify/hydrogen/customer-account";
import { createCookieSessionStorage, type Session, type SessionStorage } from "react-router";

export class AppSession implements WritableCustomerSessionManager {
  isPending = false;
  readonly #storage: SessionStorage;
  readonly #session: Session;
  readonly #origin: string;

  constructor(storage: SessionStorage, session: Session, origin: string) {
    this.#storage = storage;
    this.#session = session;
    this.#origin = origin;
  }

  static async init(request: Request, secrets: string[]) {
    const storage = createCookieSessionStorage({
      cookie: {
        name: "session",
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: new URL(request.url).protocol === "https:",
        secrets,
      },
    });
    const session = await storage
      .getSession(request.headers.get("Cookie"))
      .catch(() => storage.getSession());
    return new AppSession(storage, session, new URL(request.url).origin);
  }

  getSessionOrigin() { return this.#origin; }
  getSessionItem(key: string) { return this.#session.get(key); }
  setSessionItem(key: string, value: unknown) {
    this.isPending = true;
    this.#session.set(key, value);
  }
  removeSessionItem(key: string) {
    this.isPending = true;
    this.#session.unset(key);
  }
  async commit() {
    if (!this.isPending) return;
    this.isPending = false;
    return { "Set-Cookie": await this.#storage.commitSession(this.#session) };
  }
}
```

## Customer Accounts

```ts
import {
  createCustomerAccountServerHandlers,
  createCustomerSession,
} from "@shopify/hydrogen/customer-account";

const customerSession = createCustomerSession({
  shopId: env.SHOP_ID,
  customerAccountApiClientId: env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID,
});

// Attaches the customer to the cart on sign-in and detaches on sign-out
const cartHandlers = createCartServerHandlers({ fragment: CART_FRAGMENT, customerSession });

// Registered in handleShopifyRoutes: /account/login|authorize|refresh|logout
const handlers = createCustomerAccountServerHandlers({
  customerSession,
  cartServerHandlers: cartHandlers,
  defaultPostLoginRedirectPathname: "/account",
});
```

- `createCustomerSession()` throws when `SHOP_ID` or the client ID is missing or invalid. Create it only when both are set, so a store without accounts keeps serving pages.
- Account loaders call the Customer Account API with `createCustomerAccountClient()` and the session's token. Pilot wraps this as `context.customerAccount` (`graphql`, `isLoggedIn`, `getAccessToken`, `handleAuthStatus`, `logout`); see `app/.server/customer-account.ts`.
- Link to the handler paths with a plain `<a>`/`<form>`. Local login needs HTTPS (`npm run dev:https`).

## Build Configuration

```ts
// vite.config.ts (React Router 8, trimmed)
import { reactRouter } from "@react-router/dev/vite";
import { localHttps } from "@shopify/hydrogen/vite";
import { oxygen } from "@shopify/mini-oxygen/vite";
import { defineConfig } from "vite";

export default defineConfig(() => ({
  plugins: [
    localHttps({ enabled: process.env.npm_lifecycle_event === "dev:https", port: 3456 }),
    ...oxygen({ compatibilityDate: "2026-10-01" }), // returns an array: spread it
    reactRouter(),
  ],
  environments: {
    ssr: {
      // The Oxygen Worker entry. Without it React Router bundles its own server
      // build, which workerd refuses to start.
      build: { rollupOptions: { input: "./server.ts" } },
    },
    // Browser-only build options, such as `manualChunks`, go under `client`
    client: { build: {} },
  },
  ssr: {
    optimizeDeps: {
      // React and React Router must be pre-bundled for the workerd SSR runtime
      include: [
        "react", "react/jsx-runtime", "react/jsx-dev-runtime",
        "react-dom", "react-dom/server", "react-router",
      ],
    },
  },
}));
```

React Router 8 always uses the Vite Environment API and resolves this config once for both builds, so `isSsrBuild` can't tell them apart. `compatibilityDate` is written to `dist/server/oxygen.json`; without it MiniOxygen uses its own, possibly older, date. A theme on React Router 7 keeps its `build` options and its `ssr.optimizeDeps` entries for `react-router > cookie` and `react-router > set-cookie-parser`.

```ts
// react-router.config.ts: no Hydrogen preset anymore
import type { Config } from "@react-router/dev/config";

export default {
  appDirectory: "app",
  buildDirectory: "dist", // read by `shopify hydrogen deploy`
  ssr: true,
  subResourceIntegrity: false,
  future: {
    unstable_optimizeDeps: true,
  },
} satisfies Config;
```

- The `v8_*` future flags belong to React Router 7. On 8 their behavior is always on and a leftover flag in this file is an error.

- `tsconfig.json`: add `{ "name": "@shopify/hydrogen/ts-plugin" }` to `compilerOptions.plugins`; no `*.generated` paths. Ignore the generated `storefront-graphql-env.d.ts` and `customer-account-graphql-env.d.ts` in `.gitignore`.

```json
{
  "scripts": {
    "build": "react-router build",
    "dev": "hydrogen skills check --mode=warn && vite dev --port 3456",
    "dev:https": "hydrogen skills check --mode=warn && vite dev --port 3456",
    "preview": "react-router build && vite preview --port 3456",
    "typecheck": "react-router typegen && tsc --noEmit && hydrogen gql check --fail-on-warn",
    "deploy": "shopify hydrogen deploy --assets-dir dist/client --worker-dir dist/server"
  }
}
```

Pilot runs `dev` and `preview` through Vite+ (`vp dev`, `vp preview`), with the same options. The `hydrogen` binary ships with `@shopify/hydrogen`. `@shopify/cli` stays a dev dependency for `deploy`, `link` and `env pull`.
