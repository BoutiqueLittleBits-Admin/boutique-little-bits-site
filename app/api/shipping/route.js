import { CheckoutError, validateCart, quoteKey, signQuote } from '../../../lib/checkout-core.mjs';
import { getCheckoutProduct } from '../../../lib/checkout-catalog';
export async function POST(request){
 try{
  const body=await request.json();const zip=body.zipCode;
  if(typeof zip!=='string'||!/^\d{5}$/.test(zip))return Response.json({error:'Enter a valid US ZIP code.'},{status:400});
  const order=await validateCart(body,getCheckoutProduct);
  if(order.freeShipping)return Response.json({rates:[],freeShipping:true});
  const origin=JSON.parse(process.env.SHIPPING_ORIGIN_JSON||'null');
  const packages=JSON.parse(process.env.SHIPPING_PARCELS_JSON||'null');
  if(!origin||!packages||origin.country!=='US'||!origin.street1||!origin.city||!origin.state||!/^\d{5}$/.test(origin.zip)||!process.env.SHIPPO_API_KEY||!process.env.CHECKOUT_RECORD_SECRET)return Response.json({error:'Shipping needs configuration. Please contact us.'},{status:503});
  const parcels=[];
  for(const line of order.lines){
    const profile=line.shippingProfile==='jumbo-bracelet'?'large-box':line.shippingProfile;
    const parcel=packages[profile];
    if(!parcel||!['weight','length','width','height'].every(k=>Number.isFinite(parcel[k])&&parcel[k]>0))return Response.json({error:'This package needs a shipping quote. Please contact us.'},{status:503});
    for(let i=0;i<line.quantity;i++){parcels.push({length:String(parcel.length),width:String(parcel.width),height:String(parcel.height),weight:String(parcel.weight),distance_unit:'in',mass_unit:'oz'});}
  }
  if(parcels.length>20)return Response.json({error:'Please contact us for a large order.'},{status:400});
  const response=await fetch('https://api.goshippo.com/shipments/',{method:'POST',headers:{Authorization:'ShippoToken '+process.env.SHIPPO_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({address_from:origin,address_to:{zip,country:'US'},parcels,async:false})});
  if(!response.ok)return Response.json({error:'Shipping quote unavailable.'},{status:503});
  const shipment=await response.json();
  const signature=quoteKey(order,zip),expiresAt=Date.now()+15*60*1000;
  const rates=(shipment.rates||[]).filter(r=>r.provider==='USPS'&&r.currency==='USD'&&Number.isFinite(Number(r.amount))&&Number(r.amount)>0&&typeof r.object_id==='string'&&typeof r.servicelevel?.name==='string').map(r=>{
    const cents=Math.ceil(Number(r.amount)*2)*50;
    const q={id:r.object_id,carrier:r.provider,service:r.servicelevel.name,cents,days:r.estimated_days||'3-5',zip,signature,expiresAt};
    return {id:q.id,carrier:q.carrier,service:q.service,price:cents/100,estimatedDays:q.days,token:signQuote(q,process.env.CHECKOUT_RECORD_SECRET)};
  }).sort((a,b)=>a.price-b.price).slice(0,3);
  if(!rates.length)return Response.json({error:'No USPS shipping rates available for this ZIP.'},{status:400});
  return Response.json({rates});
 }catch(err){return Response.json({error:err instanceof CheckoutError?err.message:'Shipping quote unavailable.'},{status:err instanceof CheckoutError?400:503});}
}
