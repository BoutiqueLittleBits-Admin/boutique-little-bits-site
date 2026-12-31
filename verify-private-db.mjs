import { neon } from '@neondatabase/serverless';
import { randomUUID } from 'node:crypto';

try {
  const raw = process.env.PRIVATE_ORDERS_DATABASE_URL;
  if (!raw) throw new Error('missing connection');
  const u = new URL(raw);
  if (!['postgres:','postgresql:'].includes(u.protocol) || !u.hostname.endsWith('.neon.tech') || u.username !== 'littlebits_test_app' || !['require','verify-full'].includes(u.searchParams.get('sslmode'))) throw new Error('connection scope');
  const sql = neon(raw);
  const [grants] = await sql`SELECT current_user AS role, has_table_privilege(current_user,'public.private_orders','SELECT') AS can_read,has_table_privilege(current_user,'public.private_orders','INSERT') AS can_insert,has_table_privilege(current_user,'public.private_orders','UPDATE') AS can_update,has_table_privilege(current_user,'public.private_orders','DELETE') AS can_delete,pg_has_role(current_user,'neon_superuser','MEMBER') AS admin_member`;
  if (grants.role !== 'littlebits_test_app' || !grants.can_read || !grants.can_insert || !grants.can_update || grants.can_delete || grants.admin_member) throw new Error('grant check');
  const id = 'order-' + randomUUID();
  // The inner block rolls back all its writes when our sentinel exception is caught.
  await sql.query(`DO $$
  BEGIN
    BEGIN
      INSERT INTO public.private_orders(id,payload) VALUES ('${id}', '{"synthetic":true}'::jsonb);
      UPDATE public.private_orders SET status='notifying' WHERE id='${id}';
      IF NOT EXISTS (SELECT 1 FROM public.private_orders WHERE id='${id}' AND status='notifying' AND payload->>'synthetic'='true') THEN
        RAISE EXCEPTION 'synthetic verification failure';
      END IF;
      RAISE SQLSTATE 'P0002';
    EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL;
    END;
  END $$;`);
  const [row] = await sql`SELECT count(*)::int AS remaining FROM public.private_orders WHERE id=${id}`;
  if (row.remaining !== 0) throw new Error('rollback verification');
  console.log('LITTLE_BITS_PRIVATE_DB_CHECK_PASS: restricted role; read, insert and update verified; no admin or delete; synthetic writes rolled back.');
} catch {
  console.error('LITTLE_BITS_PRIVATE_DB_CHECK_FAIL: private test connection or permissions not confirmed; no credential details logged.');
  process.exitCode = 1;
}
