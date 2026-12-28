// app/sections/product-card/index.tsx
// A child component — used inside parent sections via childTypes.

import { gql } from "@shopify/hydrogen";
import type {
	WeaverseComponentLoaderArgs,
	WeaverseComponentProps,
	WeaverseProduct,
} from "@weaverse/hydrogen/react-router";
import { createSchema } from "@weaverse/hydrogen/react-router";
// Hydrogen 2026.10 removed Image and Money; Pilot ports them as local components.
import { Image } from "~/components/image";
// Pilot's Link keeps the market prefix and navigates without a page load.
import { Link } from "~/components/link";
import { Money } from "~/components/money";
import { CACHE_DEFAULT } from "~/utils/cache";
import { unwrapStorefront } from "~/utils/storefront";

type ProductCardData = {
	product?: WeaverseProduct; // a reference: { id, handle }
	showVendor: boolean;
	imageAspectRatio: string;
};

const PRODUCT_QUERY = gql(`
  query ProductCardItem($handle: String!, $country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      id
      title
      handle
      vendor
      featuredImage { url altText width height }
      priceRange { minVariantPrice { amount currencyCode } }
    }
  }
`);

// The picker stores a reference, so title, image and price come from here.
export const loader = async ({
	weaverse,
	data,
}: WeaverseComponentLoaderArgs<ProductCardData>) => {
	if (!data.product?.handle) return null;
	return unwrapStorefront(
		await weaverse.storefront.graphql(PRODUCT_QUERY, {
			variables: { handle: data.product.handle },
			cache: CACHE_DEFAULT,
		}),
	);
};

type ProductCardProps = WeaverseComponentProps<
	Awaited<ReturnType<typeof loader>>
> &
	ProductCardData;

function ProductCard({
	loaderData,
	product: _reference,
	showVendor,
	imageAspectRatio,
	children: _children,
	...rest
}: ProductCardProps) {
	const product = loaderData?.product;
	if (!product) {
		return (
			<div
				{...rest}
				className="animate-pulse rounded-lg bg-gray-100 aspect-square"
			/>
		);
	}

	return (
		<div {...rest}>
			<Link to={`/products/${product.handle}`} className="group block">
				{product.featuredImage && (
					<div className="overflow-hidden rounded-lg bg-gray-100">
						<Image
							data={product.featuredImage}
							aspectRatio={imageAspectRatio}
							sizes="(min-width: 45em) 20vw, 50vw"
							className="w-full h-full object-cover transition-transform group-hover:scale-105"
						/>
					</div>
				)}
				<div className="mt-3">
					{showVendor && (
						<p className="text-xs text-gray-500">{product.vendor}</p>
					)}
					<h3 className="text-sm font-medium text-gray-900 group-hover:underline">
						{product.title}
					</h3>
					<Money
						data={product.priceRange.minVariantPrice}
						className="mt-1 text-sm text-gray-600"
					/>
				</div>
			</Link>
		</div>
	);
}

export default ProductCard;

export const schema = createSchema({
	type: "product-card",
	title: "Product Card",
	settings: [
		{
			group: "Content",
			inputs: [
				{
					type: "product",
					name: "product",
					label: "Product",
				},
				{
					type: "switch",
					name: "showVendor",
					label: "Show vendor",
					defaultValue: false,
				},
			],
		},
		{
			group: "Design",
			inputs: [
				{
					type: "select",
					name: "imageAspectRatio",
					label: "Image aspect ratio",
					configs: {
						options: [
							{ value: "1/1", label: "Square (1:1)" },
							{ value: "3/4", label: "Portrait (3:4)" },
							{ value: "4/3", label: "Landscape (4:3)" },
							{ value: "16/9", label: "Wide (16:9)" },
						],
					},
					defaultValue: "3/4",
				},
			],
		},
	],
	// No childTypes — this is a leaf component
	presets: {
		showVendor: false,
		imageAspectRatio: "3/4",
	},
});
