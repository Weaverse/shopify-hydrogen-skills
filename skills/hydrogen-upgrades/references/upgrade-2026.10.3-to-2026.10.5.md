# Hydrogen upgrade guide: 2026.10.3 to 2026.10.5, and React Router 8

Two separate moves that Pilot made one after the other:

- **Hydrogen 2026.10.5** is a patch release with new APIs. It runs on React Router 7 and 8.
- **React Router 8** is a major release with its own requirements. Hydrogen 2026.10 doesn't need it.

You can stop after step 1. When you do both, finish and release the first before you start the second.

Pilot's changes: Hydrogen 2026.10.4 ([#274](https://github.com/Weaverse/pilot/pull/274)), the Vite Environment API ([#276](https://github.com/Weaverse/pilot/pull/276)), page URLs ([#283](https://github.com/Weaverse/pilot/pull/283)) and React Router 8 ([#284](https://github.com/Weaverse/pilot/pull/284)), all in [v2026.12.8](https://github.com/Weaverse/pilot/releases/tag/v2026.12.8), then Hydrogen 2026.10.5 ([#319](https://github.com/Weaverse/pilot/pull/319)). Shopify's notes: [2026.10.4](https://github.com/Shopify/hydrogen/releases/tag/%40shopify/hydrogen%402026.10.4), [2026.10.5](https://github.com/Shopify/hydrogen/releases/tag/%40shopify/hydrogen%402026.10.5). React Router's: [v8 changelog](https://github.com/remix-run/react-router/blob/main/packages/react-router/CHANGELOG.md).

----

## Package version changes

| Package | Current | Target | Notes |
|---------|---------|--------|-------|
| `@shopify/hydrogen` | `^2026.10.3` | `^2026.10.5` | |
| `@weaverse/hydrogen` | `^6.3.0` | `^6.11.0` | React Router 8 needs 6.4.0 or later |
| `@shopify/mini-oxygen` | `^4` | `^4.5.0` | Adds the `compatibilityDate` option |
| `react-router`, `@react-router/dev` | `^7` | `^8.5.5` | Step 4 only; keep both on the same version |
| `react`, `react-dom` | `^19` | `^19.2.7` | Step 4 only |
| `vite` | `^6`, `^7` or `^8` | `^7` or `^8` | Step 4 only |
| Node.js | `^22.18 \|\| ^24.11` | `^22.22 \|\| ^24.11` | Step 4 only; also in CI and `engines` |

----

## Step 1: Hydrogen 2026.10.5

```bash
npm install @shopify/hydrogen@^2026.10.5 @weaverse/hydrogen@^6.11.0
npm install -D @shopify/mini-oxygen@^4.5.0
npx @shopify/hydrogen skills sync
```

### Required changes

- **Discount links.** Hydrogen answers `/discount/{code}`, also under a market prefix, as soon as the cart handlers are registered. Delete the theme's own route (`app/routes/others/discount-code.tsx`) and its `route("discount/:code", ...)` line in `app/routes.ts`: they are never reached.
- **`getCartId(request)`** reads only the `cart` cookie. A `cartId` search parameter is ignored; pass an ID you have to `getCart()`.
- **`/products` with a customized collection list.** A `collectionList` template of `/collections` no longer redirects the old `/products` path to it. Add the redirect in the app's router if the store relies on it.
- **A cart read on the server makes the page private.** `cartHandlers.get()` marks the response as personalized, so a page that renders the cart isn't cached anymore. Keep the cart out of the root and page loaders; `CartProvider` loads it in the browser.

### Customer cart sync

With Customer Accounts, pass the customer session to the cart handlers and the cart handlers to the account handlers. Sign-in then attaches the customer to the cart, and sign-out detaches them:

```ts
const cartHandlers = createCartServerHandlers({ fragment: CART_FRAGMENT, customerSession });
const accountHandlers = createCustomerAccountServerHandlers({
  customerSession,
  cartServerHandlers: cartHandlers,
  defaultPostLoginRedirectPathname: "/account",
});
```

Register both in `handleShopifyRoutes()`. On 2026.10.3 and 2026.10.4 this threw under `vite dev`; remove a workaround that left out `cartServerHandlers` in development.

### Oxygen's compatibility date

```diff
 // vite.config.ts
- ...oxygen(),
+ ...oxygen({ compatibilityDate: "2026-10-01" }),
```

The build writes it to `dist/server/oxygen.json`. Without it MiniOxygen uses the date of its bundled runtime, which can be older than the one Hydrogen 2026.10 expects.

### Markets under a path prefix

A cart created from `/fr-ca` was priced in the default market, because the browser posts to the unprefixed `/api/cart`. Hydrogen 2026.10.4 adds `LocaleProvider` (`@shopify/hydrogen/react`), which adds the prefix to cart and predictive search requests. Pilot doesn't need it: its request context takes the market of these paths from the `Referer` (`resolveRequestLocale` in `app/.server/storefront.ts`). Use one of the two, and switch markets with a full page load.

### New APIs

The rest is opt-in: `ProductView` and `CollectionView`, `getHtmlLang`, `withStorefrontRateLimit`, `ShopifyAccount`, `createAppProxyServerHandlers`, `getStandardRoute` and `@defer`. The `shopify-hydrogen` skill lists them with the release that added each: `references/05-storefront-contracts.md`, "Added After 2026.10.3".

----

## Step 2: Read page URLs without `.data`

React Router 8 hands loaders, actions and middleware the raw request. On a client-side navigation its URL is `/products/hat.data?_routes=...`, so a redirect, canonical link or market built from `request.url` goes wrong. React Router 7 does the same with `future.v8_passThroughRequests`. Do this step before the upgrade; it works on both.

Pilot adds `app/utils/request-url.ts`:

```ts
export function getRequestUrl(request: Request): URL {
  const url = new URL(request.url);
  url.pathname = url.pathname
    .replace(/\/_(root)?\.data$/, "/")
    .replace(/\.data$/, "");
  url.searchParams.delete("_routes");
  const index = url.searchParams.getAll("index").filter(Boolean);
  url.searchParams.delete("index");
  for (const value of index) url.searchParams.append("index", value);
  return url;
}
```

Then replace every `new URL(request.url)` and `request.url` in `app/` that means the page: locale resolution, redirects, pagination, SEO, sitemaps, `robots.txt`. `entry.server.tsx` keeps `<ServerRouter url={request.url}>`. In React Router 8 a loader also gets the clean URL as its `url` argument.

----

## Step 3: Vite Environment API

React Router 8 always builds with it. It resolves `vite.config.ts` once for both builds, so `isSsrBuild` can't tell them apart and per-build options move under `environments`. To test this step alone on React Router 7, set `future.v8_viteEnvironmentApi: true`.

```diff
 // vite.config.ts
-export default defineConfig(({ isSsrBuild }) => ({
+export default defineConfig(() => ({
   build: {
     assetsInlineLimit: 0,
-    ...(!isSsrBuild && {
-      rollupOptions: { output: { manualChunks } },
-    }),
   },
+  environments: {
+    ssr: {
+      build: { rollupOptions: { input: "./server.ts" } },
+    },
+    client: {
+      build: { rollupOptions: { output: { manualChunks } } },
+    },
+  },
```

The `ssr` input is the Oxygen Worker entry. Without it React Router bundles only its own server build, and the deployed Worker doesn't start.

----

## Step 4: React Router 8

```bash
npm install react-router@^8.5.5 react@^19.2.7 react-dom@^19.2.7
npm install -D @react-router/dev@^8.5.5
```

### Files to modify

- **`react-router.config.ts`**: remove every `v8_*` flag. Their behavior is always on, and a leftover flag is an error.
- **`meta` functions, `matches` and `useMatches()`**: read `loaderData`; `data` is gone.
- **`react-router-dom` imports**: the package no longer exists. Import `RouterProvider` and `HydratedRouter` from `react-router/dom`, everything else from `react-router`.
- **`vite.config.ts`**: remove `react-router > cookie` and `react-router > set-cookie-parser` from `ssr.optimizeDeps.include`.
- **`env.d.ts`**: React Router no longer exports `AppLoadContext`. Loaders typed with it need the theme to declare it, next to `RouterContextProvider`:

  ```ts
  declare module "react-router" {
    interface AppLoadContext extends AppContext {}
    interface RouterContextProvider extends AppContext {}
  }
  ```

- **`package.json`, CI and hosting**: Node.js 22.22 or later.

```diff
 // app/routes/account/orders/order.tsx
-export const meta: MetaFunction<typeof loader> = ({ data }) => {
-  return [{ title: `Order ${data?.order?.name}` }];
+export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
+  return [{ title: `Order ${loaderData?.order?.name}` }];
 };
```

```diff
 // react-router.config.ts
   future: {
-    v8_middleware: true,
-    v8_splitRouteModules: true,
-    v8_viteEnvironmentApi: true,
     unstable_optimizeDeps: true,
-    v8_passThroughRequests: true,
-    v8_trailingSlashAwareDataRequests: true,
   },
```

Sections and Weaverse schemas don't change.

----

## Step 5: Verify

```bash
npm run typecheck
npm run build
npm run weaverse:manifest:check
```

- [ ] `npm run preview` starts the built Worker, and `dist/server/oxygen.json` holds the compatibility date
- [ ] After a client-side navigation the address bar, the canonical link and `og:url` have no `.data`
- [ ] Page titles and descriptions are still there: a `meta` function that still reads `data` loses them
- [ ] `/discount/{code}?redirect=/collections/all` applies the code and lands on the collection, also under a market prefix
- [ ] A cart created on a prefixed market has that market's currency
- [ ] Signing in over `npm run dev:https` keeps the cart
