import { getProduct, getRelatedProducts } from '../../../../lib/product-detail';
import { NextResponse } from 'next/server';
export async function GET(request, {params}) {
 try { const {slug}=await params;const product=await getProduct(slug);const relatedProducts=product?await getRelatedProducts(product,slug):[];return NextResponse.json({product:product||null,relatedProducts:relatedProducts||[]}); } catch {return NextResponse.json({product:null,relatedProducts:[],error:'Unable to load product'},{status:500});}
}
