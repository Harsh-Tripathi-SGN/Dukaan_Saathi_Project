-- ==============================================================================
-- Dukaan Saathi — Hardened Supabase Row Level Security (RLS) Policies
-- Ensures strict multi-tenant isolation per shopkeeper (auth.uid()) and blocks
-- anonymous/client access via the public Supabase anon key.
-- Run this idempotent script in Supabase SQL Editor after pushing Prisma schema.
-- ==============================================================================

-- Revoke broad default privileges from public/anon; authenticated users rely strictly
-- on per-row policies, while Next.js API routes enforce server-side ownership checks.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_metric_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;

-- Internal security/rate-limit tables must never be readable/writable by browser roles
REVOKE ALL ON rate_limit_buckets FROM anon, authenticated;
REVOKE ALL ON security_audit_logs FROM anon, authenticated;

-- Drop older policies before recreating idempotently
DROP POLICY IF EXISTS "businesses_owner_isolation" ON businesses;
DROP POLICY IF EXISTS "products_tenant_isolation" ON products;
DROP POLICY IF EXISTS "suppliers_tenant_isolation" ON suppliers;
DROP POLICY IF EXISTS "purchases_tenant_isolation" ON purchases;
DROP POLICY IF EXISTS "purchase_items_tenant_isolation" ON purchase_items;
DROP POLICY IF EXISTS "inventory_movements_tenant_isolation" ON inventory_movements;
DROP POLICY IF EXISTS "supplier_payments_tenant_isolation" ON supplier_payments;
DROP POLICY IF EXISTS "alerts_tenant_isolation" ON alerts;
DROP POLICY IF EXISTS "shop_aliases_tenant_isolation" ON shop_aliases;
DROP POLICY IF EXISTS "pilot_metric_events_tenant_isolation" ON pilot_metric_events;
DROP POLICY IF EXISTS "quote_requests_tenant_isolation" ON quote_requests;
DROP POLICY IF EXISTS "quote_bids_tenant_isolation" ON quote_bids;

-- Businesses: authenticated owner can only access their own businesses
CREATE POLICY "businesses_owner_isolation" ON businesses
  FOR ALL
  TO authenticated
  USING (owner_user_id = (SELECT auth.uid())::text)
  WITH CHECK (owner_user_id = (SELECT auth.uid())::text);

-- Child tables: business_id must belong to (SELECT auth.uid())
CREATE POLICY "products_tenant_isolation" ON products
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "suppliers_tenant_isolation" ON suppliers
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "purchases_tenant_isolation" ON purchases
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "purchase_items_tenant_isolation" ON purchase_items
  FOR ALL
  TO authenticated
  USING (
    purchase_id IN (
      SELECT id FROM purchases
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text)
    )
  )
  WITH CHECK (
    purchase_id IN (
      SELECT id FROM purchases
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text)
    )
  );

CREATE POLICY "inventory_movements_tenant_isolation" ON inventory_movements
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "supplier_payments_tenant_isolation" ON supplier_payments
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "alerts_tenant_isolation" ON alerts
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "shop_aliases_tenant_isolation" ON shop_aliases
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "pilot_metric_events_tenant_isolation" ON pilot_metric_events
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "quote_requests_tenant_isolation" ON quote_requests
  FOR ALL
  TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text));

CREATE POLICY "quote_bids_tenant_isolation" ON quote_bids
  FOR ALL
  TO authenticated
  USING (
    quote_id IN (
      SELECT id FROM quote_requests
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text)
    )
  )
  WITH CHECK (
    quote_id IN (
      SELECT id FROM quote_requests
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = (SELECT auth.uid())::text)
    )
  );
