# Advanced Features

> Localization, custom routing, templates, global sections, data connectors, and CSP.

## Data Connectors

Data connectors let merchants bind dynamic data (product titles, prices, etc.) to component settings in Weaverse Studio — no code required.

### How It Works

1. Data comes from React Router **loader functions** (route loaders)
2. Studio shows a database icon (🔗) above text, textarea, and richtext fields
3. Merchants click to browse and select data paths
4. Template syntax `{{path}}` is generated automatically

### Template Syntax

```
{{root.shop.name}}                              → Shop name
{{routes/product.product.title}}                → Product title
{{routes/product.product.priceRange.minVariantPrice.amount}}  → Price
{{routes/collection.collection.title}}          → Collection title
{{current.product.description}}                 → Current page product
```

### Data Source Patterns

| Pattern | Source | Example |
|---------|--------|---------|
| `root.*` | Root loader (global) | `{{root.shop.name}}` |
| `routes/[route].*` | Specific route loader | `{{routes/product.product.title}}` |
| `current.*` | Current page context | `{{current.product.price}}` |

### Adding Custom Data Sources

Any data returned from a route loader automatically appears in Studio:

```tsx
// app/routes/products/product.tsx
export async function loader({ params, context }: LoaderFunctionArgs) {
  let product = await getProduct(params.productHandle);

  // Custom API data → automatically available in Studio
  let reviews = await fetch(`https://reviews-api.com/product/${params.productHandle}`)
    .then(res => res.json());

  return { product, reviews };
}
// Merchants can now bind {{routes/product.reviews.average}}
```

### Using in Schema Defaults

```tsx
export let schema = createSchema({
  type: 'product-info',
  title: 'Product Info',
  settings: [
    {
      group: 'Content',
      inputs: [
        {
          type: 'text',
          name: 'title',
          label: 'Title',
          defaultValue: '{{routes/product.product.title}}',
        },
        {
          type: 'text',
          name: 'price',
          label: 'Price',
          defaultValue: '${{routes/product.product.priceRange.minVariantPrice.amount}}',
        },
      ],
    },
  ],
});
```

---

## Localization (i18n)

Weaverse page loading consumes the active public locale, but it is only one
boundary in a Shopify Markets implementation. Use the
[`hydrogen-markets-localization`](../../hydrogen-markets-localization/SKILL.md)
skill to trace routing, Hydrogen and Weaverse context, cart, accounts, SEO,
translations, and production readback as one contract.

Do not infer support from a `language-country`-shaped URL or assume a fixed
fallback locale. Resolve `loadPage({locale})` from the storefront's canonical,
merchant-specific market allowlist. Use
[`weaverse-content-api`](../../weaverse-content-api/SKILL.md) for authenticated
per-locale content reads and writes.

---

## Custom Routing

Create custom URL structures mapped to Weaverse page types.

### Custom Page Type

```tsx
// app/routes/custom/page.tsx, registered in app/routes.ts as route('custom/:slug', ...)
export async function loader({ context }: LoaderFunctionArgs) {
  // No `handle`: Weaverse resolves the custom page from the full path, so
  // `/custom/summer` serves the custom page whose handle is `custom/summer`.
  let weaverseData = await context.weaverse.loadPage({ type: 'CUSTOM' });
  validateWeaverseData(weaverseData); // from ~/weaverse: 404 when no page matches

  return { weaverseData };
}

export default function CustomPage() {
  return <WeaverseContent />; // WeaverseHydrogenRoot wrapper from ~/weaverse
}
```

Studio opens a custom page at `/<handle>` after the market's path prefix, and the theme schema's `routes` cannot remap `CUSTOM`. Leaving `handle` out keeps the public URL and the Studio preview on the same path; passing `handle: params.slug` would load `summer` at `/custom/summer` while Studio opens `custom/summer` there. Root-level custom pages need the `*` catch-all, and a root-level route for another resource (for example `:handle` for collections) must fall back to the custom page when its own resource is missing. See [Custom Pages](https://weaverse.io/docs/features/custom-pages#where-studio-opens-a-custom-page).

### Multiple Templates per Type

Different products can use different templates:

```tsx
// app/routes/products/product.tsx
export async function loader({ context, params }: LoaderFunctionArgs) {
  let handle = params.productHandle;
  let [{ product }, weaverseData] = await Promise.all([
    context.storefront
      .graphql(PRODUCT_QUERY, { variables: { handle }, cache: CACHE_DEFAULT })
      .then(unwrapStorefront),
    // Weaverse Studio handles template assignment
    context.weaverse.loadPage({ type: 'PRODUCT', handle }),
  ]);

  return { product, weaverseData };
}
```

In Weaverse Studio, merchants assign templates to specific products/collections.

---

## Custom Templates

Weaverse supports multiple templates per page type:

1. Create a template in Weaverse Studio
2. Design sections for that template
3. Assign the template to specific products/collections/pages
4. The `loadPage()` call automatically resolves the correct template

This is similar to Shopify Liquid's template system but built for Hydrogen.

---

## Global Sections

Reusable content blocks that appear across multiple pages.

### Creating in Studio

1. Create a section
2. Select it → click "Save as Global Section" in toolbar
3. Name and save

### Using Global Sections

1. Open Global Sections modal (top-left of page editor)
2. Select desired global section
3. Click "Add to Page"

**Note:** Only one global section per page.

### Code Implications

No special code needed — global sections use the same component system. Changes to a global section automatically propagate to all pages using it.

---

## Content Security Policy (CSP)

Weaverse Studio requires specific CSP directives for the live preview to work.

Pilot's `app/weaverse/csp.ts` (`getCspDirectives(request, checkoutDomain)`) adds the theme's third-party sources and merges `getWeaverseStudioCspDirectives(request)` from `@weaverse/hydrogen/react-router`, which adds the Studio origin (`frameAncestors`, scripts, styles, fonts, images, connections) and, in design mode, `'unsafe-eval'` for the Studio bridge, only for a trusted `weaverseHost`. `entry.server.tsx` passes the result to Hydrogen's `createContentSecurityPolicy({ nonce: false, shop, directives })`. Both files are shown in [09-deployment.md](09-deployment.md#content-security-policy-csp) and [01-project-structure.md](01-project-structure.md#entryservertsx).

---

## Multi-Project Architecture

Use different Weaverse projects for different purposes: multi-market, multi-brand, and A/B testing. Each project is an independent theme/content set sharing one Shopify backend; route traffic by setting `projectId` (client-level function or per-route `loadPage({ projectId })`).

### Domain-Based Selection

```tsx
export async function loader({ request, context }: LoaderFunctionArgs) {
  let url = new URL(request.url);
  let projectId = url.origin === 'https://store.se'
    ? 'project-sweden'
    : 'project-default';

  let weaverseData = await context.weaverse.loadPage({
    type: 'INDEX',
    projectId,
  });

  return { weaverseData };
}
```

### A/B Testing — `@weaverse/experiments`

For experiments, use the optional [`@weaverse/experiments`](https://www.npmjs.com/package/@weaverse/experiments) package rather than hand-rolling cookie logic. It assigns each visitor to a variant **deterministically** (sticky without a per-experiment cookie — no flicker) and maps the variant to a `projectId`. The engine + `/server` adapter are framework-agnostic (web `Request`/`Headers`/`crypto`, zero deps); `/react` is an optional `react` peer.

```tsx
// app/.server/context.ts (inside createAppContext)
import { getExperiments } from '@weaverse/experiments/server';
import { WeaverseClient } from '@weaverse/hydrogen/react-router';

  // Deterministic, sticky assignment — no manual cookie handling.
  let { projectId, assignments, headers } = getExperiments(request, {
    experiments: [
      {
        id: 'green-theme-test',
        variants: [
          { id: 'control', projectId: env.WEAVERSE_PROJECT_CONTROL },
          { id: 'b', weight: 0.2, projectId: env.WEAVERSE_PROJECT_VARIANT_B }, // ~17%
        ],
      },
    ],
  });

  let weaverse = new WeaverseClient({
    storefront, env, cache, waitUntil, request, themeSchema, components,
    projectId, // winning variant's project
  });

  // Return `assignments` with the app context and merge `headers` into the response in server.ts
```

**Analytics:** segment events by variant and fire an exposure event once consent allows tracking. Hydrogen 2026.10 replaced `Analytics.Provider`/`useAnalytics` with `ShopifyScripts` and the `window.Shopify.analytics` bus; see the `hydrogen-analytics-tracking` skill → "Experiment exposure".

> **Caching caveat (FPC):** Variant choice depends on the `_wv_vid` cookie, but Oxygen/CDN full-page caching keys on the URL and skips the worker on a cache hit — and a returning visitor's response carries no `Set-Cookie`. A cached page can therefore pin one variant for *every* visitor and corrupt the split. On experiment-driven routes, disable full-page caching or add `_wv_vid` to the cache key (`Vary`).

### Use Cases

- **Multi-market:** Different designs per country/locale (domain/locale switch above)
- **A/B testing:** `@weaverse/experiments` — deterministic variant → `projectId` mapping
- **Multi-brand:** Different projects per brand on shared infrastructure

See the [Multi-Project Architecture Guide](https://docs.weaverse.io/guides/multi-project-architecture) for full details.

---


## Third-Party Integration

### Judge.me Reviews

```tsx
export let loader = async ({ weaverse, data }: WeaverseComponentLoaderArgs) => {
  let { fetchWithCache, env } = weaverse;

  return await fetchWithCache(
    `https://judge.me/api/v1/reviews?shop_domain=${env.PUBLIC_STORE_DOMAIN}`,
    {
      headers: { 'Authorization': `Bearer ${env.JUDGEME_PRIVATE_API_TOKEN}` },
    }
  );
};
```

### Google GTM

Pilot reads the container ID from `PUBLIC_GOOGLE_GTM_ID`, returns it from the root loader and accepts only `GTM-XXXXXXX` (`app/components/root/custom-analytics.tsx`). In a theme without that, add to your root layout:

```tsx
function Layout({ children }: { children: React.ReactNode }) {
  // root loader: googleGtmID: env.PUBLIC_GOOGLE_GTM_ID
  let googleGtmID = useRouteLoaderData<typeof loader>('root')?.googleGtmID;

  return (
    <html>
      <head>
        {googleGtmID && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){...})(window,document,'script','dataLayer','${googleGtmID}');`,
            }}
          />
        )}
      </head>
      <body>{children}</body>
    </html>
  );
}
```

### Shopify Inbox

Hydrogen 2026.10 loads the chat itself, with no shop ID: turn on `inbox` on the `ShopifyScripts` the root layout already renders, and render Shopify's element in the body.

```tsx
// app/root.tsx
<ShopifyScripts {...scripts} inbox={Boolean(settings.shopifyChatEnabled)} />
// in <body>
{settings.shopifyChatEnabled ? <shopify-chat suppressHydrationWarning /> : null}
```

Pilot `main` has this built in (theme settings → **Shopify chat (Inbox)** → **Enable Shopify chat**, `app/components/shopify-inbox.tsx`); releases up to 2026.12.29 don't yet. The store needs the Shopify Inbox app with its agent turned on, and the chat works only on the live store, not in Studio's preview. See [Shopify Inbox](https://weaverse.io/docs/hydrogen-integrations/shopify-inbox).
