import Stripe from 'stripe';
import {checkoutHandler, fulfillmentHandler} from './lib/checkout-core.mjs';
const key=process.env.STRIPE_SECRET_KEY;
let stripe,session;
let success=false,stage='prefix';
try {
 if(!/^rk_test_[A-Za-z0-9]+$/.test(key||''))throw Error('requires sandbox restricted key');
 stripe=new Stripe(key);
 const db=new Map();
 const id='order-00000000-0000-4000-8000-000000000001';
 const store={
  async create(order){db.set(id,{order,status:'pending'});return id},
  async bind(id,sessionId){db.get(id).sessionId=sessionId},
  async claim(id,sessionId){const r=db.get(id);if(!r||r.sessionId!==sessionId)throw Error('missing record');if(r.status==='notified')return {alreadyNotified:true};if(r.status!=='pending')return null;r.status='notifying';return {claim:'fictional-claim',order:r.order}},
  async mark(id,claim,status){db.get(id).status=status}
 };
 const product={active:true,title:'SYNTHETIC LITTLE BITS QA ΓÇö NOT FOR SALE',basePrice:55,quantity:2,hasPersonalization:true,personalizationFields:[{key:'note',label:'Note',required:true,maxLength:20}],shippingProfile:'large-box',freeShipping:true};
 const body={items:[{slug:'synthetic-qa',name:product.title,price:'55.00',quantity:1,personalizationAnswers:{note:'Synthetic A'}},{slug:'synthetic-qa',name:product.title,price:'55.00',quantity:1,personalizationAnswers:{note:'Synthetic B'}}],zipCode:'72714'};
 stage='session-create';
 await checkoutHandler(body,{getProduct:async()=>product,createSession:async params=>{
  session=await stripe.checkout.sessions.create(params);
  if(session.livemode!==false)throw Error('not a test session');
  return session;
 },secret:'synthetic-only-checkout-test-no-live-keys',orderStore:store,baseUrl:'https://little-bits-staging.onrender.com'});
 stage='session-retrieve';
 const actual=await stripe.checkout.sessions.retrieve(session.id);
 const items=await stripe.checkout.sessions.listLineItems(session.id,{limit:10});
 if(actual.livemode!==false||actual.payment_status!=='unpaid'||actual.amount_total!==11000||actual.metadata?.littlebits_order_id!==id||items.data.length!==2||JSON.stringify(actual.metadata).includes('Synthetic'))throw Error('checkout verification');
 stage='unpaid-no-notify';
 let calls=0;
 const ignored=await fulfillmentHandler(actual,{orderStore:store,notifySeller:async()=>{calls++}});
 if(ignored.status!=='ignored'||calls)throw Error('unpaid event notified');
 stage='mock-paid-event';
 // No Stripe API payment call: in-memory fictional state only.
 let captured;
 const fiction={...actual,payment_status:'paid',shipping_details:{address:{country:'US',postal_code:'72714'}},customer_details:{email:'fictional@example.invalid'}};
 const sent=await fulfillmentHandler(fiction,{orderStore:store,notifySeller:async rec=>{calls++;captured=rec}});
 const repeat=await fulfillmentHandler(fiction,{orderStore:store,notifySeller:async()=>{calls++}});
 if(sent.status!=='notified'||repeat.status!=='already-notified'||calls!==1||captured.items[0].personalization[0].value!=='Synthetic A'||captured.items[1].personalization[0].value!=='Synthetic B')throw Error('mock fulfillment');
 stage='expire';
 await stripe.checkout.sessions.expire(session.id);
 const expired=await stripe.checkout.sessions.retrieve(session.id);
 if(expired.livemode!==false||expired.status!=='expired'||expired.payment_status!=='unpaid')throw Error('expire check');
 success=true;
 console.log('LITTLE_BITS_STRIPE_QA_PASS: restricted sandbox checkout created, retrieved, total and private metadata verified, no payment, expired; mocked fulfillment retained separate personalization and suppressed duplicates.');
} catch(error) {
 console.error('LITTLE_BITS_STRIPE_QA_FAIL at '+stage+'; sanitized error type '+(typeof error?.type==='string'&&/^Stripe[A-Za-z]+$/.test(error.type)?error.type:'local-test')+'; no key, session ID, or customer data logged.');
 if(session?.livemode===false&&session.id)try{await stripe.checkout.sessions.expire(session.id)}catch{}
 process.exitCode=1;
}
