-- ONE POS 0117: Administration → Payments. FACTS has no type for its payment methods, so each read sorts them by name (cash; card
-- words; platforms). An admin sets the type of a method by its name without the location code ("Visa Card"): it applies at every
-- branch with that method, now and after every later read. Each branch's method can be switched off there: not offered at its
-- till (a card type it doesn't take) nor for its platforms; bills already paid with it still post with it.
CREATE TABLE payment_mode_type (
  company_id uuid NOT NULL REFERENCES company,
  label_key  text NOT NULL,                 -- lower(trim(label)): "visa card"
  kind       text NOT NULL CHECK (kind IN ('cash','card','platform')),
  set_by     uuid NULL REFERENCES app_user,
  set_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, label_key)
);
ALTER TABLE payment_mode_type ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_isolation ON payment_mode_type USING (company_id = app_company_id()) WITH CHECK (company_id = app_company_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON payment_mode_type TO onepos_app;

ALTER TABLE erp_payment_mode ADD COLUMN is_off boolean NOT NULL DEFAULT false;
-- When ONE POS first read it: a method read in the last 7 days whose type nobody set is marked NEW. Those read so far aren't new.
ALTER TABLE erp_payment_mode ADD COLUMN first_read_at timestamptz NOT NULL DEFAULT now();
UPDATE erp_payment_mode SET first_read_at = '2026-01-01';
