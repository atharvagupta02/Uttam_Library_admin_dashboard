-- Memberships stay 'pending' until their payment is verified. Run ONCE, before starting the new backend.
-- Existing memberships keep their current status.
ALTER TABLE memberships
  MODIFY COLUMN status ENUM('pending','active','expired','cancelled') NOT NULL DEFAULT 'active',
  ADD COLUMN gateway_order_id VARCHAR(100) NULL;
