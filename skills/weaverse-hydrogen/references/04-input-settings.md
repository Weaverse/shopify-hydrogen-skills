# 04 — Input Settings

> All input types, configurations, and conditions for component schemas.

## Input Structure

```tsx
type Input = {
  type: InputType;                    // Required: input control type
  name: string;                       // Required: data key (e.g., "title" → component.data.title)
  label?: string;                     // Display label in Studio
  defaultValue?: any;                 // Initial value
  placeholder?: string;               // Placeholder text
  helpText?: string;                  // Help text (supports HTML)
  configs?: object;                   // Additional config (for select, range, toggle-group)
  condition?: (data, weaverse) => boolean;  // Conditional display (function-based, recommended)
  shouldRevalidate?: boolean;         // Re-run loader when this input changes
  sensitive?: boolean;                // Credential or server-only value; give it no defaultValue
};
```

The types on this page are all there are; any other `type` fails the typecheck. There is no `article` picker: offer a `blog` picker, or a `url` or `text` input for one article.

## Conditions

Show/hide inputs based on component data:

```tsx
// ✅ Function-based (recommended)
{
  type: 'text',
  name: 'buttonText',
  label: 'Button Text',
  condition: (data) => data.showButton === true,
}

// ❌ String-based (deprecated)
{
  type: 'text',
  name: 'buttonText',
  label: 'Button Text',
  condition: 'showButton.eq.true',
}
```

## `shouldRevalidate`

When `true`, changing this input re-runs the component's `loader` function:

```tsx
{
  type: 'select',
  name: 'sortBy',
  label: 'Sort By',
  shouldRevalidate: true,  // Changing sort triggers data re-fetch
  configs: { options: [{ value: 'newest', label: 'Newest' }] },
}
```

**Auto-revalidating inputs** (no `shouldRevalidate` needed):
`product`, `collection`, `blog`, `product-list`, `collection-list`

## `sensitive`

Mark a component setting that holds an API key, a token or another server-only value:

```tsx
{
  type: 'text',
  name: 'reviewsApiKey',
  label: 'Reviews API key',
  sensitive: true,
}
```

The SDK then leaves its value out of the generated component manifest, presets included; the name stays visible. Give a sensitive input no `defaultValue`. Prefer an environment variable over a setting for a real secret, and never put one in the theme settings.

---

## Basic Inputs

### `heading`

Decorative heading in the settings panel. No data stored.

```tsx
{ type: 'heading', label: 'Content Settings' }
```

### `text`

Single-line text input. Returns `string`.

```tsx
{
  type: 'text',
  name: 'heading',
  label: 'Heading',
  defaultValue: 'Welcome',
  placeholder: 'Enter heading text',
}
```

### `textarea`

Multi-line text. Returns `string`.

```tsx
{
  type: 'textarea',
  name: 'description',
  label: 'Description',
  defaultValue: 'A longer description here...',
  placeholder: 'Enter description',
}
```

### `richtext`

Rich text editor with formatting (bold, italic, links, lists). Returns `string` (HTML).

```tsx
{
  type: 'richtext',
  name: 'content',
  label: 'Content',
  defaultValue: '<p>Rich <strong>text</strong> content</p>',
}
```

> Has AI-powered content generation built in.

### `url`

URL input. Returns `string`.

```tsx
{
  type: 'url',
  name: 'link',
  label: 'Link',
  defaultValue: '/collections/all',
}
```

### `switch`

Toggle boolean. Returns `boolean`.

```tsx
{
  type: 'switch',
  name: 'showButton',
  label: 'Show Button',
  defaultValue: true,
}
```

### `range`

Numeric slider. Returns `number`. Requires `configs`.

```tsx
{
  type: 'range',
  name: 'gap',
  label: 'Gap',
  defaultValue: 16,
  configs: {
    min: 0,       // Required
    max: 100,     // Required
    step: 4,      // Required
    unit: 'px',   // Optional, display only
  },
}
```

### `select`

Dropdown selector. Returns `string`. Requires `configs.options`.

```tsx
{
  type: 'select',
  name: 'layout',
  label: 'Layout',
  defaultValue: 'grid',
  configs: {
    options: [
      { value: 'grid', label: 'Grid' },
      { value: 'list', label: 'List' },
      { value: 'carousel', label: 'Carousel' },
    ],
  },
}
```

### `toggle-group`

Button group for single selection. Returns `string`. Requires `configs.options`.

```tsx
{
  type: 'toggle-group',
  name: 'textAlign',
  label: 'Text Alignment',
  defaultValue: 'center',
  configs: {
    options: [
      { value: 'left', label: 'Left' },
      { value: 'center', label: 'Center' },
      { value: 'right', label: 'Right' },
    ],
  },
}
```

With icons (Lucide icon names):

```tsx
configs: {
  options: [
    { value: 'left', label: 'Left', icon: 'align-left' },
    { value: 'center', label: 'Center', icon: 'align-center' },
    { value: 'right', label: 'Right', icon: 'align-right' },
  ],
}
```

### `color`

Color picker. Returns `string` (`#RRGGBB` or `#RRGGBBAA`).

```tsx
{
  type: 'color',
  name: 'backgroundColor',
  label: 'Background Color',
  defaultValue: '#FFFFFF',
}
```

### `position`

Nine-way content alignment. Returns `string`: `top left`, `top center`, `top right`, `center left`, `center center`, `center right`, `bottom left`, `bottom center` or `bottom right`.

```tsx
{
  type: 'position',
  name: 'contentPosition',
  label: 'Content position',
  defaultValue: 'center center',
}
```

### `map-autocomplete`

Address field that suggests places while the merchant types. Returns `string`. Experimental.

```tsx
{
  type: 'map-autocomplete',
  name: 'address',
  label: 'Business address',
  defaultValue: 'San Francisco, CA',
}
```

### `datepicker`

Date/time picker. Returns `number` (timestamp).

```tsx
{
  type: 'datepicker',
  name: 'startDate',
  label: 'Start Date',
  defaultValue: '2024-01-01',
}
```

Parse the returned timestamp:
```tsx
let date = new Date(props.startDate);
let formatted = date.toLocaleDateString();
```

### `image`

Image picker from Shopify Files. Returns `WeaverseImage` object.

```tsx
{
  type: 'image',
  name: 'heroImage',
  label: 'Hero Image',
  defaultValue: {
    url: 'https://cdn.shopify.com/...',
    altText: 'Hero banner',
    width: 1920,
    height: 800,
  },
}
```

**WeaverseImage type:**
```tsx
type WeaverseImage = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
  previewSrc: string;
  focalPoint?: { x: number; y: number }; // 0 to 1 from the top-left corner, when the merchant set one
};
```

Render with the theme's `<Image>` component. Hydrogen 2026.10 removed `Image` from `@shopify/hydrogen`; Pilot ports it to `app/components/image.tsx` (CDN `srcset` via `app/components/shopify-image.tsx`):
```tsx
import { Image } from '~/components/image';
<Image data={props.heroImage} sizes="100vw" />
```

The `defaultValue` can also be a simple string URL.

Pilot's `Image` applies `focalPoint` to cropped images. With your own `<img>`, set it as `object-position` next to `object-fit: cover`. `configs: { excludeProductFiles: true, excludeFilenamePrefixes: ['thumb_'] }` hides files from this picker; `media` in the theme schema sets the same for the whole store.

### `video`

Video picker from Shopify Files. Returns `WeaverseVideo` object.

```tsx
{
  type: 'video',
  name: 'backgroundVideo',
  label: 'Background Video',
}
```

**WeaverseVideo type:**
```tsx
type WeaverseVideo = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
  previewSrc: string;
};
```

---

## Resource Picker Inputs

These inputs open Shopify resource pickers. The value is a reference, `{ id: number, handle: string }` (`WeaverseProduct`, `WeaverseCollection`, `WeaverseBlog`, `WeaverseMetaObject`), not the resource itself: load the title, image or price in the component's `loader` by `handle`. For `metaobject`, `handle` is the definition's type.

### `product`

Shopify product picker. Returns `WeaverseProduct`.

```tsx
{
  type: 'product',
  name: 'product',
  label: 'Product',
}
```

### `collection`

Shopify collection picker. Returns `WeaverseCollection`.

```tsx
{
  type: 'collection',
  name: 'collection',
  label: 'Collection',
}
```

### `blog`

Shopify blog picker. Returns `WeaverseBlog`.

```tsx
{
  type: 'blog',
  name: 'blog',
  label: 'Blog',
}
```

### `metaobject`

Shopify metaobject definition picker. Returns `WeaverseMetaObject`.

```tsx
{
  type: 'metaobject',
  name: 'metaobject',
  label: 'Metaobject',
}
```

### `product-list`

Multi-product picker. Returns `WeaverseProduct[]`.

```tsx
{
  type: 'product-list',
  name: 'products',
  label: 'Products',
}
```

### `collection-list`

Multi-collection picker. Returns `WeaverseCollection[]`.

```tsx
{
  type: 'collection-list',
  name: 'collections',
  label: 'Collections',
}
```

---

## Translation Inputs

For the theme settings in `app/weaverse/schema.server.ts`, not for sections. `translation-key` edits one text of the theme's `i18n.staticContent`, `translation-image` one image URL kept there; both are stored per language. `name` is the key in that JSON, not a prop, and the theme reads it with `t()` from `useTranslation()`:

```tsx
{ type: 'translation-key', name: 'cart.title', label: 'Cart title' }
```

---

## Complete Settings Example

```tsx
settings: [
  {
    group: 'Content',
    inputs: [
      { type: 'heading', label: 'Text' },
      { type: 'text', name: 'heading', label: 'Heading', defaultValue: 'Shop Now' },
      { type: 'richtext', name: 'description', label: 'Description' },
      { type: 'heading', label: 'Button' },
      { type: 'switch', name: 'showButton', label: 'Show Button', defaultValue: true },
      {
        type: 'text', name: 'buttonText', label: 'Button Text',
        defaultValue: 'Learn More',
        condition: (data) => data.showButton === true,
      },
      {
        type: 'url', name: 'buttonLink', label: 'Button Link',
        defaultValue: '/collections/all',
        condition: (data) => data.showButton === true,
      },
    ],
  },
  {
    group: 'Media',
    inputs: [
      { type: 'image', name: 'backgroundImage', label: 'Background Image' },
      { type: 'video', name: 'backgroundVideo', label: 'Background Video' },
    ],
  },
  {
    group: 'Data',
    inputs: [
      { type: 'collection', name: 'collection', label: 'Collection' },
      {
        type: 'range', name: 'productsCount', label: 'Products to Show',
        defaultValue: 4,
        shouldRevalidate: true,
        configs: { min: 1, max: 12, step: 1 },
      },
      {
        type: 'select', name: 'sortBy', label: 'Sort By',
        defaultValue: 'BEST_SELLING',
        shouldRevalidate: true,
        configs: {
          options: [
            { value: 'BEST_SELLING', label: 'Best Selling' },
            { value: 'CREATED_AT', label: 'Newest' },
            { value: 'PRICE', label: 'Price: Low to High' },
          ],
        },
      },
    ],
  },
  {
    group: 'Style',
    inputs: [
      { type: 'color', name: 'bgColor', label: 'Background Color', defaultValue: '#f7f7f7' },
      { type: 'color', name: 'textColor', label: 'Text Color', defaultValue: '#000000' },
      {
        type: 'toggle-group', name: 'textAlign', label: 'Text Alignment',
        defaultValue: 'left',
        configs: {
          options: [
            { value: 'left', label: 'Left', icon: 'align-left' },
            { value: 'center', label: 'Center', icon: 'align-center' },
            { value: 'right', label: 'Right', icon: 'align-right' },
          ],
        },
      },
    ],
  },
],
```
