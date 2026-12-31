import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';

const validId=id=>typeof id==='string'&&/^order-[a-f0-9-]{36}$/.test(id);
export function createOrderStore(sql) {
 const check=id=>{if(!validId(id))throw Error('Invalid order reference');};
 return {
 async create(order){const id='order-'+randomUUID(); await sql`INSERT INTO private_orders (id, payload) VALUES (${id}, ${JSON.stringify(order)}::jsonb)`; return id;},
 async bind(id,sessionId){check(id); const rows=await sql`UPDATE private_orders SET session_id=${sessionId} WHERE id=${id} AND (session_id IS NULL OR session_id=${sessionId}) RETURNING id`; if(rows.length!==1)throw Error('Order session mismatch');},
 async read(id){check(id); const rows=await sql`SELECT id, session_id, status, payload AS "order", claim, claim_expires FROM private_orders WHERE id=${id}`; return rows[0];},
 async claim(id,sessionId,now=Date.now()){
   check(id);const claim=randomUUID(), timestamp=new Date(now).toISOString(),expires=new Date(now+300000).toISOString();
   const rows=await sql`UPDATE private_orders SET session_id=${sessionId}, status='notifying',claim=${claim},claim_expires=${expires}::timestamptz WHERE id=${id} AND (session_id IS NULL OR session_id=${sessionId}) AND (status='pending' OR (status='notifying' AND claim_expires<=${timestamp}::timestamptz)) RETURNING payload AS "order"`;
   if(rows.length===1)return {claim,order:rows[0].order};
   const doc=await this.read(id);
   if(!doc||doc.session_id!==sessionId)throw Error('Missing or mismatched order');
   return doc.status==='notified'?{alreadyNotified:true}:null;
 },
 async mark(id,claim,status,extra={}){
   check(id);if(!['pending','notified'].includes(status))throw Error('Invalid status');
   const rows=await sql`UPDATE private_orders SET status=${status},claim=NULL,claim_expires=NULL,fulfillment=${JSON.stringify(extra)}::jsonb WHERE id=${id} AND claim=${claim} AND status='notifying' RETURNING id`;
   if(rows.length!==1)throw Error('Order claim changed');
 }
 };
}
export function privateOrderStore() {
 const url=process.env.PRIVATE_ORDERS_DATABASE_URL;
 if(!url||process.env.PRIVATE_ORDERS_CONFIRMED!=='yes')throw Error('Private database has not been verified');
 const parsed=new URL(url);
 if(!['postgres:','postgresql:'].includes(parsed.protocol)||!parsed.hostname.endsWith('.neon.tech')||!['require','verify-full'].includes(parsed.searchParams.get('sslmode')))throw Error('Unverified secure Neon connection');
 return createOrderStore(neon(url));
}

