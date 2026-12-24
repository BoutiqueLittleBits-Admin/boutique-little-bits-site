import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getProduct, getRelatedProducts } from '../../../lib/product-detail';
import ProductDetails from './ProductDetails';

export const dynamic = 'force-dynamic';

const loadProduct = cache(getProduct);

function descriptionText(description) {
  if (Array.isArray(description)) {
    return description.map(block => block.children?.map(child => child.text || '').join('') || '').join(' ').trim();
  }
  return typeof description === 'string' ? description.trim() : '';
}

export async function generateMetadata({ params }) {
  const product = await loadProduct(params.slug);
  if (!product) return { title: 'Product not found', robots: { index: false, follow: true } };
  const description = descriptionText(product.description).slice(0, 160) || `Shop ${product.title} at Boutique Little Bits.`;
  const canonical = `https://www.boutiquelittlebits.com/shop/${encodeURIComponent(product.slug.current)}`;
  return {
    title: product.title,
    description,
    alternates: { canonical },
    openGraph: { title: product.title, description, url: canonical },
  };
}

export default async function ProductPage({ params }) {
  const product = await loadProduct(params.slug);
  if (!product) notFound();
  let relatedProducts = [];
  try {
    relatedProducts = await getRelatedProducts(product, params.slug) || [];
  } catch (error) {
    console.error('Related products unavailable:', error);
  }
  return <ProductDetails key={params.slug} product={product} relatedProducts={relatedProducts} />;
}