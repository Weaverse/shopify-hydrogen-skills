// app/weaverse/components.ts (shortened from Pilot)
// Component registry — ALL Weaverse sections must be registered here.
//
// Rules:
// 1. ALWAYS use namespace imports: import * as X from '~/sections/x'
// 2. NEVER use default imports: import X from '~/sections/x'  ← WRONG
// 3. Add each new component to the array exactly once
// 4. Run `npm run weaverse:manifest` when the theme has that script
// 5. Restart the dev server after adding new components

import type { WeaverseComponent } from "@weaverse/hydrogen/react-router";
// Child components (used inside sections via childTypes)
import * as Heading from "~/components/heading";
import * as Link from "~/components/link";
import * as Paragraph from "~/components/paragraph";
import * as Spacer from "~/components/spacer";
import * as SubHeading from "~/components/subheading";
// Sections, each followed by the children that belong to it
import * as FeaturedProducts from "~/sections/featured-products";
import * as FeaturedProductItems from "~/sections/featured-products/product-items";
import * as HeroImage from "~/sections/hero-image";
import * as ImageWithText from "~/sections/image-with-text";
import * as ImageWithTextContent from "~/sections/image-with-text/content";
import * as ImageWithTextImage from "~/sections/image-with-text/image";
import * as Newsletter from "~/sections/newsletter";
import * as RelatedProducts from "~/sections/related-products";
import * as Testimonials from "~/sections/testimonials";

export const components: WeaverseComponent[] = [
	// Shared child components
	Heading,
	SubHeading,
	Paragraph,
	Link,
	Spacer,

	// Sections
	HeroImage,
	ImageWithText,
	ImageWithTextContent,
	ImageWithTextImage,
	FeaturedProducts,
	FeaturedProductItems,
	RelatedProducts,
	Testimonials,
	Newsletter,
];
