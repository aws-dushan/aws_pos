-- ONE POS 0117: a FACTS payment method's type set by hand. FACTS has no type for them, so the payment methods read sorts them by
-- name (cash, card words, platforms); an admin can set the type of each one on FACTS posting → Payment methods, and that choice
-- stays through every later read. kind_manual false = the type comes from the name.
ALTER TABLE erp_payment_mode ADD COLUMN kind_manual boolean NOT NULL DEFAULT false;

-- Or switched off at that branch ('off', set by hand only): not offered at the till (a card type the branch doesn't take) nor for
-- its platforms. Bills already paid with it still post with it.
ALTER TABLE erp_payment_mode DROP CONSTRAINT erp_payment_mode_kind_check;
ALTER TABLE erp_payment_mode ADD CONSTRAINT erp_payment_mode_kind_check CHECK (kind IN ('cash','card','platform','off'));
