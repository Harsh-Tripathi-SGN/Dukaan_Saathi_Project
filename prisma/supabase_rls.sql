-- ==============================================================================
-- Dukaan Saathi — Supabase Row Level Security (RLS) Policies
-- Ensures strict multi-tenant isolation per shopkeeper (auth.uid()).
-- Run this in Supabase SQL Editor after pushing Prisma schema.
-- ==============================================================================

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

-- Businesses: owner can only see/manage their own businesses
CREATE POLICY "businesses_owner_isolation" ON businesses
  FOR ALL
  USING (owner_user_id = auth.uid()::text)
  WITH CHECK (owner_user_id = auth.uid()::text);

-- Helper expression for child tables: business_id belongs to auth.uid()
CREATE POLICY "products_tenant_isolation" ON products
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "suppliers_tenant_isolation" ON suppliers
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "purchases_tenant_isolation" ON purchases
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "purchase_items_tenant_isolation" ON purchase_items
  FOR ALL
  USING (
    purchase_id IN (
      SELECT id FROM purchases
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text)
    )
  )
  WITH CHECK (
    purchase_id IN (
      SELECT id FROM purchases
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text)
    )
  );

CREATE POLICY "inventory_movements_tenant_isolation" ON inventory_movements
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "supplier_payments_tenant_isolation" ON supplier_payments
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "alerts_tenant_isolation" ON alerts
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "shop_aliases_tenant_isolation" ON shop_aliases
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "pilot_metric_events_tenant_isolation" ON pilot_metric_events
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

ALTER TABLE quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_bids ENABLE ROW LEVEL SECURITY;

CREATE POLICY "quote_requests_tenant_isolation" ON quote_requests
  FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text));

CREATE POLICY "quote_bids_tenant_isolation" ON quote_bids
  FOR ALL
  USING (
    quote_id IN (
      SELECT id FROM quote_requests
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text)
    )
  )
  WITH CHECK (
    quote_id IN (
      SELECT id FROM quote_requests
      WHERE business_id IN (SELECT id FROM businesses WHERE owner_user_id = auth.uid()::text)
    )
  );
