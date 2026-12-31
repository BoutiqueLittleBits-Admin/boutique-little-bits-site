import Stripe from 'stripe';
import { CheckoutError, checkoutHandler } from '../../../lib/checkout-core.mjs';
import { getCheckoutProduct } from '../../../lib/checkout-catalog';
import {privateOrderStore} from '../../../lib/private-order-store';
export async function POST(request){
 try{
  if(!process.env.CHECKOUT_RECORD_SECRET||!process.env.STRIPE_SECRET_KEY) return Response.json({error:'Checkout needs setup. Please contact us.'},{status:503});
  const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
  const orderStore=privateOrderStore();const body=await request.json();
  const result=await checkoutHandler(body,{getProduct:getCheckoutProduct,createSession:p=>stripe.checkout.sessions.create(p),secret:process.env.CHECKOUT_RECORD_SECRET,orderStore,baseUrl:process.env.NEXT_PUBLIC_BASE_URL||'https://www.boutiquelittlebits.com'});
  return Response.json(result);
 } catch(err){return Response.json({error:err instanceof CheckoutError?err.message:'Checkout could not start. Please try again.'},{status:err instanceof CheckoutError?400:503});}
}

