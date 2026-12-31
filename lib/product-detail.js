import {previewProduct,countdowns} from './preview-personalized-catalog.mjs';
import { client } from './sanity';

export const productBySlugQuery = `
  *[_type == "product" && slug.current == $slug && active == true][0] {
    _id,
    title,
    slug,
    description,
    "images": images[].asset->url,
    externalImageUrl,
    basePrice,
    compareAtPrice,
    sku,
    category->{
      _id,
      title
    },
    shippingProfile,
    processingTime,
    customProcessingDate,
    quantity,
    hasVariations,
    variations,
    hasPersonalization,
    personalization,
    personalizationFields,
    freeShipping,
    countdownKind,
    specialNote,
    featured
  }
`;

export const relatedProductsQuery = `
  *[_type == "product" && active == true && category._ref == $categoryId && slug.current != $currentSlug][0...4] {
    _id,
    title,
    slug,
    "image": coalesce(images[0].asset->url, externalImageUrl),
    basePrice
  }
`;

export async function getProduct(slug) {
  return previewProduct(countdowns.some(p=>p.slug.current===slug)?null:await client.fetch(productBySlugQuery, { slug }),slug);
}

export async function getRelatedProducts(product, slug) {
  if (!product?.category?._id || product.countdownKind) return [];
  return client.fetch(relatedProductsQuery, {
    categoryId: product.category._id,
    currentSlug: slug,
  });
}
