import {validateBraceletAnswers} from './preview-personalized-catalog.mjs';
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';

export class CheckoutError extends Error {}
const fail = (message) => { throw new CheckoutError(message); };
export const dollars = n => Math.round(Number(n) * 100);
const positiveMoney = n => Number.isFinite(Number(n)) && Number(n) >= 0 && Number(n) <= 5000;
const clean = (value, limit) => {
  if (typeof value !== 'string') fail('Please check your personalization answers.');
  const t = value.trim();
  if (t.length > limit || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(t)) fail('A personalization answer is invalid or too long.');
  return t;
};
const emailOK = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
const asDate = s => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) fail('Please choose a valid date.');
  const date = new Date(s+'T12:00:00Z');
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0,10)!==s) fail('Please choose a valid date.');
  return date;
};
function answersFor(product, item){
  if (!product.hasPersonalization) return [];
  const fields = product.personalizationFields || [];
  if (fields.length) {
    const values = item.personalizationAnswers;
    if (!values || typeof values !== 'object' || Array.isArray(values)) fail('Please complete the personalization fields.');
    if (Object.keys(values).some(key=>!fields.some(f=>f.key===key))) fail('Personalization fields changed. Please add this gift again.');
    return fields.map(f=>{
      const value = clean(values[f.key] ?? '', Math.min(Number(f.maxLength || 256), 1500));
      if (f.required && !value) fail('Please complete all required personalization fields.');
      if (value && f.type==='select' && !f.options?.includes(value)) fail('Please select a valid option.');
      if (value && f.type==='email' && !emailOK(value)) fail('Please enter a valid email address.');
      if (value && f.type==='number' && (!/^\d+$/.test(value) || Number(value)>130)) fail('Please enter a valid age.');
      if (value && f.type==='date') asDate(value);
      return {key:f.key,label:f.label,value};
    }).filter(x=>x.value);
  }
  const text = clean(item.personalization || '', Math.min(Number(product.personalization?.characterLimit || 256),1500));
  if (product.personalization?.required && !text) fail('Please complete your gift personalization.');
  return text ? [{key:'details',label:product.personalization?.label||'Personalization',value:text}] : [];
}
export async function validateCart(body, getProduct, now = new Date()){
  if (!body || !Array.isArray(body.items) || !body.items.length || body.items.length>25) fail('Your cart is empty or too large.');
  if (body.giftWrap !== undefined && typeof body.giftWrap!=='boolean') fail('Invalid gift wrap choice.');
  const giftMessage = clean(body.giftMessage || '',200);
  const lines=[]; const held=new Map();
  for (const item of body.items){
    if (!item || typeof item.slug!=='string' || !/^[a-z0-9-]{1,130}$/.test(item.slug)) fail('Please refresh an item in your cart.');
    const product = await getProduct(item.slug);
    if (!product || product.active!==true || !product.title || !positiveMoney(product.basePrice)) fail('An item is no longer available.');
    const quantity=item.quantity;
    if (!Number.isSafeInteger(quantity)||quantity<1||quantity>30) fail('Please check item quantities.');
    let variation=null;
    if(product.hasVariations){
      const named=item.variationName || (typeof item.name==='string' && item.name.startsWith(product.title+' - ') ? item.name.slice(product.title.length+3) : '');
      variation=(product.variations||[]).find(v=>v.name===named);
      if(!variation || variation.inStock===false || !positiveMoney(variation.price)) fail('Please select an available option.');
    } else if(item.variationName) fail('Please refresh an item in your cart.');
    const unit=dollars(variation?variation.price:product.basePrice);
    if(!positiveMoney(item.price)||typeof item.price!=='string'&&typeof item.price!=='number'||item.price===''||dollars(item.price)!==unit) fail('An item price changed. Please refresh your cart.');
    const personalization=answersFor(product,item);
    if(product.braceletKind){const problem=validateBraceletAnswers(Object.fromEntries(personalization.map(a=>[a.key,a.value])),variation?.name);if(problem)fail(problem);}

    if(product.hasPersonalization&&quantity!==1&&product.personalizationFields?.length) fail('Please add each personalized gift separately.');
    if(product.countdownKind==='birthday'){
      const fields=Object.fromEntries(personalization.map(a=>[a.key,a.value]));
      const days=Number(variation?.name?.match(/^([0-9]+)\s*days$/i)?.[1]);
      const first=asDate(fields.firstOpening||'');
      const last=new Date(first.getTime());last.setUTCDate(last.getUTCDate()+days-1);
      const birthdayText=last.toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'}).toLowerCase();
      if(![7,10,14].includes(days)||fields.birthdayDate?.trim().toLowerCase()!==birthdayText) fail('First opening date and countdown length must end on the birthday.');
      const mail=new Date(first.getTime());mail.setUTCDate(mail.getUTCDate()-14);
      if(mail.getTime() < now.getTime()) fail('That date is too soon for regular delivery. Please contact us before ordering.');
    }
    if(product.countdownKind==='valentine' && (!product.orderCutoff || !product.fixedShipDate || now.getTime()>=asDate(product.orderCutoff).getTime())) fail('This seasonal ordering window has closed.');
    const total = (held.get(item.slug)||0) + quantity;held.set(item.slug,total);
    if (Number.isSafeInteger(product.quantity) && total>product.quantity) fail('The requested quantity is not available.');
    if (!['small-envelope','large-box','jumbo-bracelet'].includes(product.shippingProfile||'small-envelope')) fail('Shipping details need review.');
    lines.push({slug:item.slug,sku:variation?.sku||product.sku||'',title:product.title,variation:variation?.name||'',unitCents:unit,quantity,shippingProfile:product.shippingProfile||'small-envelope',includedShipping:product.freeShipping===true,image:product.image||'',personalization});
  }
  const subtotal=lines.reduce((n,l)=>n+l.unitCents*l.quantity,0);
  if(subtotal>500000) fail('Please contact us for large custom orders.');
  const giftWrap=body.giftWrap===true;const wrapCents=giftWrap?350:0;
  const giftWrapSubtotal=subtotal+wrapCents;
  const freeShipping=giftWrapSubtotal>=5000||lines.every(l=>l.includedShipping);
  return {lines,subtotal,giftWrap,wrapCents,giftMessage,freeShipping};
}
export function quoteKey(order,zip){
  const packaging=order.lines.map(l=>[l.slug,l.variation,l.shippingProfile,l.quantity,l.unitCents]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return createHash('sha256').update(JSON.stringify([zip,packaging])).digest('hex');
}
function signingKey(secret){if(typeof secret!=='string'||secret.length<32)throw new Error('Checkout secret is not configured');return Buffer.from(secret,'utf8');}
export function signQuote({id,carrier,service,cents,days,zip,signature,expiresAt},secret){
  const data=Buffer.from(JSON.stringify({id,carrier,service,cents,days,zip,signature,expiresAt})).toString('base64url');
  return data+'.'+createHmac('sha256',signingKey(secret)).update(data).digest('base64url');
}
export function checkQuote(token,order,zip,secret,now=Date.now()){
  if(typeof token!=='string'||token.length>3000) fail('Please calculate shipping again.');
  const [data,mac,extra]=token.split('.');
  if(!data||!mac||extra)fail('Please calculate shipping again.');
  const actual=createHmac('sha256',signingKey(secret)).update(data).digest();let supplied;
  try{supplied=Buffer.from(mac,'base64url')}catch{fail('Please calculate shipping again.')}
  if(actual.length!==supplied.length||!timingSafeEqual(actual,supplied))fail('Please calculate shipping again.');
  let q;try{q=JSON.parse(Buffer.from(data,'base64url').toString())}catch{fail('Please calculate shipping again.')}
  if(q.zip!==zip||q.signature!==quoteKey(order,zip)||!Number.isSafeInteger(q.cents)||q.cents<0||q.cents>100000||q.expiresAt<now||q.expiresAt>now+30*60*1000||q.carrier!=='USPS') fail('Your shipping quote expired or your cart changed. Please recalculate.');
  return q;
}
export async function checkoutHandler(body,{getProduct,createSession,secret,baseUrl,orderStore,now=new Date()}){
  const order=await validateCart(body,getProduct,now);
  const zip=typeof body.zipCode==='string'?body.zipCode:'';
  if(!/^\d{5}$/.test(zip)) fail('Please enter a valid US shipping ZIP code.');
  const shipping=order.freeShipping?null:checkQuote(body.shippingToken,order,zip,secret,now.getTime());
  const total=order.subtotal+order.wrapCents+(shipping?.cents||0);
  const record={...order,zip,shipping,expectedCents:total,createdAt:now.toISOString()};
  if(!orderStore) throw new Error('Private order store unavailable');
  const orderId=await orderStore.create(record);
  const metadata={littlebits_version:'2',littlebits_order_id:orderId};
  const line_items=order.lines.map(l=>({price_data:{currency:'usd',product_data:{name:l.variation?l.title+' - '+l.variation:l.title,...(/^https:\/\//.test(l.image)?{images:[l.image]}:{})},unit_amount:l.unitCents},quantity:l.quantity}));
  if(order.giftWrap)line_items.push({price_data:{currency:'usd',product_data:{name:'Gift wrapping'},unit_amount:350},quantity:1});
  if(shipping)line_items.push({price_data:{currency:'usd',product_data:{name:'Shipping - '+shipping.service},unit_amount:shipping.cents},quantity:1});
  const session=await createSession({payment_method_types:['card'],line_items,mode:'payment',success_url:baseUrl+'/success?session_id={CHECKOUT_SESSION_ID}',cancel_url:baseUrl+'/cart',shipping_address_collection:{allowed_countries:['US']},metadata,custom_text:{shipping_address:{message:'Please use the same ZIP code you entered in your cart.'}}});
  await orderStore.bind(orderId,session.id);
  return {url:session.url};
}
export async function fulfillmentHandler(session,{secret,retrieveSession,notifySeller,orderStore}){
  const s=retrieveSession?await retrieveSession(session.id):session;
  if(s.payment_status!=='paid') return {status:'ignored'};
  if(s.metadata?.littlebits_version!=='2') return {status:'legacy'};
  const orderId=s.metadata.littlebits_order_id;
  if(!orderStore) throw new Error('Private order store unavailable');
  const heldClaim=await orderStore.claim(orderId,s.id);
  if(!heldClaim)return {status:'duplicate-or-in-progress'};
  if(heldClaim.alreadyNotified)return {status:'already-notified'};
  const order=heldClaim.order;
  const postal=s.shipping_details?.address?.postal_code?.slice(0,5)||'';
  const country=s.shipping_details?.address?.country;
  const held=s.amount_total!==order.expectedCents||s.currency!=='usd'||country!=='US'||postal!==order.zip;
  // Seller gets operational details only through the configured private notification endpoint; Stripe metadata contains only the opaque order reference.
  const fulfillment={_subject:held?'Little Bits order needs review':'New Little Bits paid order',orderId:s.id,paymentStatus:s.payment_status,fulfillmentStatus:held?'HOLD — payment or shipping address mismatch':'READY',customerEmail:s.customer_details?.email||'',shippingAddress:s.shipping_details||{},amountCents:s.amount_total,expectedCents:order.expectedCents,items:order.lines.map(l=>({...l,personalization:l.personalization})),giftWrap:order.giftWrap,giftMessage:order.giftMessage,shipping:order.shipping||{carrier:'USPS',service:'Free shipping'},quotedZip:order.zip};
  try{
    await notifySeller(fulfillment);
    await orderStore.mark(orderId,heldClaim.claim,'notified',{fulfilledAt:new Date().toISOString(),fulfillmentStatus:fulfillment.fulfillmentStatus});
  }catch(err){
    await orderStore.mark(orderId,heldClaim.claim,'pending');
    throw err;
  }
  return {status:held?'held':'notified',orderId:s.id};
}


