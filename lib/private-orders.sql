CREATE TABLE IF NOT EXISTS private_orders (
  id text PRIMARY KEY CHECK (id LIKE 'order-%'),
  session_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','notifying','notified')),
  payload jsonb NOT NULL,
  claim text,
  claim_expires timestamptz,
  fulfillment jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE private_orders FROM PUBLIC;

