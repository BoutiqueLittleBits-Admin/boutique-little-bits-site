import test from 'node:test';import assert from 'node:assert/strict';
import {validateCart,checkoutHandler,fulfillmentHandler,signQuote,quoteKey,checkQuote,CheckoutError} from '../lib/checkout-core.mjs';
const secret='synthetic-secret-for-tests-123456789-ONLY';
const records=new Map();let sequence=0;
const orderStore={
 async create(order){let id='synthetic-'+(++sequence);records.set(id,{order,status:'pending'});return id},
 async bind(id,sessionId){records.get(id).sessionId=sessionId},
 async claim(id,sessionId){let r=records.get(id);if(!r||r.sessionId!==sessionId)throw Error("bad record");if(r.status==='notified')return{alreadyNotified:true};if(r.status!=='pending')return null;r.status='notifying';r.claim='claim';return{claim:'claim',order:r.order}},
 async mark(id,claim,status,extra){let r=records.get(id);if(r.claim!==claim)throw Error("claim mismatch");r.status=status;Object.assign(r,extra)}
};
const now=new Date('2026-12-29T12:00:00Z');
const products={
 birthday:{active:true,title:'Birthday Countdown',basePrice:32,quantity:5,hasVariations:true,variations:[{name:'7 Days',price:32,inStock:true},{name:'14 Days',price:55,inStock:true}],hasPersonalization:true,personalizationFields:[{key:'birthdayDate',label:'Birthday date',required:true,maxLength:32},{key:'age',label:'Age',required:true,type:'number'},{key:'recipient',label:'Recipient',required:true},{key:'firstOpening',label:'First date',required:true,type:'date'},{key:'email',label:'Order email',type:'email',required:false}],shippingProfile:'large-box',freeShipping:true,countdownKind:'birthday'},
 bracelet:{active:true,title:'Jumbo Friendship Bracelet',basePrice:38.5,quantity:4,hasVariations:true,variations:[{name:'7 letters',price:38.5,inStock:true},{name:'10 letters',price:43.5,inStock:false}],hasPersonalization:true,personalization:{label:'Name/colors',required:true,characterLimit:256},shippingProfile:'large-box'},
 other:{active:true,title:'Little find',basePrice:12,quantity:3,shippingProfile:'small-envelope'},
 hidden:{active:false,title:'Hidden draft',basePrice:1},
};
const getProduct=async slug=>products[slug];
const sibling=(recipient,age,email)=>({slug:'birthday',variationName:'14 Days',name:'Birthday Countdown - 14 Days',price:'55.00',quantity:1,personalizationAnswers:{birthdayDate:'February 4',firstOpening:'2027-01-22',age,recipient,email}});
const body={items:[sibling('Synthetic A likes art','8','sibling-a@example.invalid'),sibling('Synthetic B likes sports','10','')],zipCode:'72714',giftWrap:true,giftMessage:'Synthetic gift message'};
test('two sibling orders retain distinct private details and authoritative total',async()=>{
 let sent;const res=await checkoutHandler(body,{getProduct,createSession:async p=>{sent=p;return{id:'synthetic_order',url:'https://example.invalid/test-checkout'}},secret,orderStore,baseUrl:'https://example.invalid',now});
 assert.equal(res.url,'https://example.invalid/test-checkout');assert.equal(sent.line_items[0].price_data.unit_amount,5500);assert.equal(sent.line_items[1].price_data.unit_amount,5500);assert.equal(sent.line_items[2].price_data.unit_amount,350);
 assert(!JSON.stringify(sent.metadata).includes('Synthetic'));assert(!JSON.stringify(sent.metadata).includes('sibling-a'));
 assert.deepEqual(Object.keys(sent.metadata).sort(),['littlebits_order_id','littlebits_version']);const recorded=records.get(sent.metadata.littlebits_order_id).order;assert.equal(recorded.expectedCents,11350);let fulfillment;
 const status=await fulfillmentHandler({id:'synthetic_order',payment_status:'paid',amount_total:11350,currency:'usd',metadata:sent.metadata,shipping_details:{address:{country:'US',postal_code:'72714'}},customer_details:{email:'buyer@example.invalid'}},{secret,orderStore,notifySeller:async x=>{fulfillment=x}});
 assert.equal(status.status,'notified');assert.equal(fulfillment.items.length,2);
 assert.equal(fulfillment.items[0].personalization.find(a=>a.key==='recipient').value,'Synthetic A likes art');assert.equal(fulfillment.items[1].personalization.find(a=>a.key==='recipient').value,'Synthetic B likes sports');
 assert.equal(fulfillment.items[0].personalization.find(a=>a.key==='email').value,'sibling-a@example.invalid');assert.equal(fulfillment.items[1].personalization.find(a=>a.key==='email'),undefined);
 assert.equal(fulfillment.giftMessage,'Synthetic gift message');
 records.get(sent.metadata.littlebits_order_id).status='pending';let hold;await fulfillmentHandler({id:'synthetic_order',payment_status:'paid',amount_total:11349,currency:'usd',metadata:sent.metadata,shipping_details:{address:{country:'US',postal_code:'00000'}}},{secret,orderStore,notifySeller:async x=>hold=x});assert.match(hold.fulfillmentStatus,/HOLD/);
});
test('invalid client price or inactive item, bad quantity, missing field, invalid date, mismatched countdown rejected',async()=>{
 const cases=[{...sibling('A','8',''),price:'1.00'},{...sibling('A','8',''),quantity:-1},{...sibling('A','8',''),quantity:2},{...sibling('A','8',''),personalizationAnswers:{}},{...sibling('A','8',''),personalizationAnswers:{...sibling('A','8','').personalizationAnswers,email:'invalid'}},{...sibling('A','8',''),personalizationAnswers:{...sibling('A','8','').personalizationAnswers,firstOpening:'2027-01-23'}},{slug:'hidden',price:1,quantity:1},{slug:'bracelet',price:43.5,name:'Jumbo Friendship Bracelet - 10 letters',quantity:1,personalization:'A'}];
 for(const x of cases)await assert.rejects(validateCart({items:[x]},getProduct,now),CheckoutError);
});
test('legacy bracelet personalization retained; signed shipping bound to cart and ZIP',async()=>{
 const b={items:[{slug:'bracelet',price:38.5,name:'Jumbo Friendship Bracelet - 7 letters',quantity:1,personalization:'Synthetic name, three colors'}],zipCode:'72714'};
 const order=await validateCart(b,getProduct,now);assert.equal(order.lines[0].personalization[0].value,'Synthetic name, three colors');const q={id:'synthetic-rate',carrier:'USPS',service:'Ground Advantage',cents:900,days:4,zip:'72714',signature:quoteKey(order,'72714'),expiresAt:now.getTime()+600000};const token=signQuote(q,secret);
 assert.equal(checkQuote(token,order,'72714',secret,now.getTime()).cents,900);assert.throws(()=>checkQuote(token,order,'00000',secret,now.getTime()),CheckoutError);
 assert.throws(()=>checkQuote(token.slice(0,-3)+'abc',order,'72714',secret,now.getTime()),CheckoutError);assert.throws(()=>checkQuote(token,order,'72714',secret,now.getTime()+999999),CheckoutError);
 let sent;await checkoutHandler({...b,shippingToken:token,shippingRate:{price:0}},{getProduct,createSession:async p=>{sent=p;return{id:'legacy_synthetic',url:'mock'}},secret,orderStore,baseUrl:'https://example.invalid',now});assert.equal(sent.line_items[1].price_data.unit_amount,900);
});
test('enforce cumulative stock and reject invalid zip',async()=>{
 const row={slug:'other',quantity:2,price:12};await assert.rejects(validateCart({items:[row,row]},getProduct,now),CheckoutError);
 await assert.rejects(checkoutHandler({...body,zipCode:'invalid'},{getProduct,createSession:async()=>{throw Error('not called')},secret,orderStore,baseUrl:'https://example.invalid',now}),CheckoutError);
});
test('unpaid sessions do not fulfill; missing private records fail',async()=>{let notified=false;const result=await fulfillmentHandler({payment_status:'unpaid'},{secret,orderStore,notifySeller:async()=>{notified=true}});assert.equal(result.status,'ignored');assert(!notified);await assert.rejects(fulfillmentHandler({id:'bad',payment_status:'paid',metadata:{littlebits_version:'2',littlebits_order_id:'bad'}},{secret,orderStore,notifySeller:async()=>{throw Error('should not call')}}));});

test('one atomic order claim, duplicate paid webhook is suppressed, failure retries', async()=>{
 const stored=await orderStore.create({lines:[],expectedCents:100,zip:'72714',giftMessage:'',giftWrap:false});await orderStore.bind(stored,'duplicate');
 const session={id:'duplicate',payment_status:'paid',currency:'usd',amount_total:100,shipping_details:{address:{country:'US',postal_code:'72714'}},metadata:{littlebits_version:'2',littlebits_order_id:stored}};
 let deliveries=0;await assert.rejects(fulfillmentHandler(session,{orderStore,secret,notifySeller:async()=>{throw Error('temporary failure')}}));
 const result=await Promise.all([fulfillmentHandler(session,{orderStore,secret,notifySeller:async()=>{deliveries++;await new Promise(r=>setTimeout(r,20))}}),fulfillmentHandler(session,{orderStore,secret,notifySeller:async()=>{deliveries++}})]);
 assert.equal(deliveries,1);assert(result.some(x=>x.status==='notified'));assert(result.some(x=>x.status==='duplicate-or-in-progress'));assert.equal(records.get(stored).status,'notified');
});

test('repeated webhook after private record is marked notified succeeds without another delivery',async()=>{
 const stored=await orderStore.create({lines:[],expectedCents:100,zip:'72714',giftMessage:'',giftWrap:false});await orderStore.bind(stored,'repeat');
 const session={id:'repeat',payment_status:'paid',currency:'usd',amount_total:100,shipping_details:{address:{country:'US',postal_code:'72714'}},metadata:{littlebits_version:'2',littlebits_order_id:stored}};
 let n=0;const deps={orderStore,secret,notifySeller:async()=>{n++}};await fulfillmentHandler(session,deps);assert.equal((await fulfillmentHandler(session,deps)).status,'already-notified');assert.equal(n,1);
});

import {previewProduct,braceletSlug,countdowns} from '../lib/preview-personalized-catalog.mjs';
test('preview bracelet uses verified prices and preserves structured order details',async()=>{
 const product=previewProduct({active:true,title:'Bracelet',quantity:10,shippingProfile:'large-box',description:[{children:[{text:'\nSIZING OPTIONS: 7 letters ($38.50) | 10 letters ($43.50) | 15 letters ($47.50)'}]}]},braceletSlug);
 assert(product.description[0].children[0].text.includes('1-7 letters ($40)'));
 assert.equal(product.images[0],'/bracelets/lily-lochlan-illustrative-model.webp');assert.equal(product.images[1],'/bracelets/madeleine-original.jpeg');assert.equal(product.images.length,9);assert.equal(product.imageLabels.length,9);assert.match(product.imageLabels[0],/AI-assisted illustration/);assert.match(product.specialNote,/AI-assisted background cleanup/);assert.match(product.specialNote,/pom-poms are not included/i);assert(!product.images.some(i=>i.includes('5888005579')));
 const get=async()=>product;
 const make=(style,colors,name='Synthetic',spacer='Pearl')=>({slug:braceletSlug,price:45,variationName:'10 letters',quantity:1,personalizationAnswers:{name,colorStyle:style,colors,spacer,inspiration:'photo 2',email:'sample@example.invalid'}});
 const items=[make('Custom 3 Colors','pink, orange, yellow'),make('Classic Rainbow','Classic','Second','Silver Disco Ball')];
 const result=await validateCart({items},get,now);assert.equal(result.subtotal,9000);assert.equal(result.freeShipping,true);assert.equal(result.lines[1].personalization.find(x=>x.key==='colors').value,'Classic');
 for(const item of [make('Custom 3 Colors','pink, orange'),make('Pastel Rainbow','Classic'),make('Invalid','other'),{...items[0],price:38.5},{...items[0],quantity:2}])await assert.rejects(validateCart({items:[item]},get,now),CheckoutError);
 let sent;await checkoutHandler({items,zipCode:'72714'},{getProduct:get,createSession:async p=>{sent=p;return{id:'synthetic_bracelet',url:'mock'}},secret,orderStore,baseUrl:'https://example.invalid',now});
 const stored=records.get(sent.metadata.littlebits_order_id).order;
 assert.equal(stored.lines[0].personalization.find(x=>x.key==='name').value,'Synthetic');assert.equal(stored.lines[1].personalization.find(x=>x.key==='name').value,'Second');
 assert.equal(stored.lines[0].personalization.find(x=>x.key==='spacer').value,'Pearl');
 assert.equal(stored.lines[1].personalization.find(x=>x.key==='spacer').value,'Silver Disco Ball');
 for(const spacer of ['Pearl','Gold','Plain Silver','Silver Disco Ball']){const result=await validateCart({items:[make('Classic Rainbow','Classic','Example',spacer)]},get,now);assert.equal(result.subtotal,4500);assert.equal(result.lines[0].personalization.find(x=>x.key==='spacer').value,spacer);}
 for(const spacer of ['','Invalid'])await assert.rejects(validateCart({items:[make('Classic Rainbow','Classic','Example',spacer)]},get,now),CheckoutError);
 for(const key of ['name','colorStyle','colors','spacer']){const missing=make('Classic Rainbow','Classic');delete missing.personalizationAnswers[key];await assert.rejects(validateCart({items:[missing]},get,now),CheckoutError);}
 const optionalBlank=make('Classic Rainbow','Classic');delete optionalBlank.personalizationAnswers.email;delete optionalBlank.personalizationAnswers.inspiration;await validateCart({items:[optionalBlank]},get,now);
 assert(!JSON.stringify(sent.metadata).includes('sample@'));
});
test('countdowns display current reference prices and safely remain unavailable to real checkout',async()=>{
 assert.equal(countdowns[0].variations[1].price,42);assert.equal(countdowns[1].basePrice,70);assert.equal(countdowns[1].fixedShipDate,'2027-01-19');
 const birthday=previewProduct(null,'birthday-countdown');const item={...sibling('Synthetic','8',''),slug:'birthday-countdown'};item.personalizationAnswers.avoid='None';
 await assert.rejects(validateCart({items:[item]},async()=>birthday,now),CheckoutError);
 const validated=await validateCart({items:[item]},async()=>({...birthday,quantity:5}),now);assert.equal(validated.subtotal,5500);
 for(const key of ['birthdayDate','age','recipient','avoid','firstOpening']){const missing={...item,personalizationAnswers:{...item.personalizationAnswers,[key]:''}};await assert.rejects(validateCart({items:[missing]},async()=>({...birthday,quantity:5}),now),CheckoutError);}
 const valentine=previewProduct(null,'valentine-countdown');const val={slug:'valentine-countdown',price:70,quantity:1,personalizationAnswers:{name:'Synthetic',age:'8',recipient:'likes drawing',avoid:'no slime',siblings:'No',email:''}};
 await assert.rejects(validateCart({items:[val]},async()=>valentine,now),CheckoutError);
 const simulated=await validateCart({items:[val]},async()=>({...valentine,quantity:5,orderCutoff:'2027-01-18'}),now);assert.equal(simulated.subtotal,7000);assert.equal(simulated.lines[0].personalization.find(a=>a.key==='recipient').value,val.personalizationAnswers.recipient);
 for(const key of ['name','age','recipient','avoid','siblings']) { const missing={...val,personalizationAnswers:{...val.personalizationAnswers,[key]:'  '}}; await assert.rejects(validateCart({items:[missing]},async()=>({...valentine,quantity:5,orderCutoff:'2027-01-18'}),now),CheckoutError); }
 const badAge={...val,personalizationAnswers:{...val.personalizationAnswers,age:'no'}}; await assert.rejects(validateCart({items:[badAge]},async()=>({...valentine,quantity:5,orderCutoff:'2027-01-18'}),now),CheckoutError);
});

test('bracelet rejects a name too long for its selected letter tier',async()=>{
 const product=previewProduct({active:true,title:'Bracelet',quantity:10,shippingProfile:'large-box'},braceletSlug);
 const item={slug:braceletSlug,price:40,variationName:'7 Letters',quantity:1,personalizationAnswers:{name:'SAMPLE LONG NAME',colorStyle:'Pastel Rainbow',colors:'Pastel',spacer:'Silver Disco Ball'}};
 await assert.rejects(validateCart({items:[item]},async()=>product,now),/letter-count option/);
 const accepted={...item,personalizationAnswers:{...item.personalizationAnswers,name:'SAMPLE'}};
 assert.equal((await validateCart({items:[accepted]},async()=>product,now)).subtotal,4000);
});