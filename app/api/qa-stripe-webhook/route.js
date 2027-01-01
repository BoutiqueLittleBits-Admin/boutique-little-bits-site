import Stripe from 'stripe';
export const runtime = 'nodejs';
export async function POST(request) {
  const key=process.env.STRIPE_SECRET_KEY;
  const secret=process.env.STRIPE_QA_WEBHOOK_SECRET;
  if(!/^rk_test_[A-Za-z0-9]+$/.test(key||'') || !/^whsec_[A-Za-z0-9]+$/.test(secret||'')) {
    return Response.json({error:'Sandbox callback unavailable'},{status:503});
  }
  const stripe=new Stripe(key);
  let event;
  try {
    event=stripe.webhooks.constructEvent(await request.text(),request.headers.get('stripe-signature'),secret);
  } catch {
    return Response.json({error:'Invalid signature'},{status:400});
  }
  // An expired test checkout has no charge. Never accept or fulfill a real order here.
  if(event.livemode!==false || event.type!=='checkout.session.expired' || event.data?.object?.livemode!==false ||
      event.data?.object?.payment_status!=='unpaid' || event.data?.object?.status!=='expired') {
    return Response.json({error:'Only expired sandbox checkout events are accepted'},{status:400});
  }
  console.log('LITTLE_BITS_QA_SIGNED_WEBHOOK_PASS: verified unpaid expired sandbox checkout; no fulfillment.');
  return Response.json({received:true,testOnly:true});
}