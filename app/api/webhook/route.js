import Stripe from 'stripe';
import { getFormspreeUrl } from '../../../lib/formspree';
import { fulfillmentHandler } from '../../../lib/checkout-core.mjs';
import {privateOrderStore} from '../../../lib/private-order-store';
export async function POST(request){
  if(!process.env.STRIPE_SECRET_KEY||!process.env.STRIPE_WEBHOOK_SECRET)return Response.json({error:'Missing setup'},{status:503});
  const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try{event=stripe.webhooks.constructEvent(await request.text(),request.headers.get('stripe-signature'),process.env.STRIPE_WEBHOOK_SECRET);}
  catch{return Response.json({error:'Invalid signature'},{status:400});}
  if(event.type!=='checkout.session.completed'&&event.type!=='checkout.session.async_payment_succeeded')return Response.json({received:true});
  const formspree=getFormspreeUrl();
  if(!formspree||!formspree.startsWith('https://formspree.io/'))return Response.json({error:'Seller notification unavailable'},{status:503});
  try{
   const session=event.data.object;
   const actual=await stripe.checkout.sessions.retrieve(session.id);
   if(actual.payment_status!=='paid'||actual.metadata?.littlebits_notified==='yes')return Response.json({received:true});
   const notifySeller=async order=>{
     const result=await fetch(formspree,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({...order,items:JSON.stringify(order.items),shippingAddress:JSON.stringify(order.shippingAddress),shipping:JSON.stringify(order.shipping)})});
     if(!result.ok)throw new Error('Seller notification failed');
   };
   if(actual.metadata?.littlebits_version!=='2'){
     // Pre-fix paid orders may still arrive during deployment.
     const items=await stripe.checkout.sessions.listLineItems(actual.id,{limit:100});
     await notifySeller({_subject:'New Little Bits paid order (legacy — confirm personalization)',orderId:actual.id,paymentStatus:actual.payment_status,fulfillmentStatus:'HOLD — legacy record; verify details',customerEmail:actual.customer_details?.email||'',shippingAddress:actual.shipping_details||{},items:items.data.map(l=>({title:l.description,quantity:l.quantity,amountCents:l.amount_total})),amountCents:actual.amount_total,giftMessage:actual.metadata?.giftMessage||'',shipping:{}});
   }else{
     const result=await fulfillmentHandler(actual,{secret:process.env.CHECKOUT_RECORD_SECRET,notifySeller,orderStore:privateOrderStore()});
     if(result.status==="duplicate-or-in-progress")return Response.json({error:"Order notification already in progress; retry required"},{status:503});
   }
   await stripe.checkout.sessions.update(actual.id,{metadata:{littlebits_notified:'yes'}});
   return Response.json({received:true});
  } catch {return Response.json({error:'Order notification failed; retry required'},{status:503});}
}

