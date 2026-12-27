-- Reports & finance: manual income/expense entries and daily cash/UPI reconciliation.
-- Safe to run on an existing database (CREATE TABLE IF NOT EXISTS). Run once in phpMyAdmin.
-- Paid student payments are NOT copied here: the Reports page reads them live from `payments`.
CREATE TABLE IF NOT EXISTS ledger_entries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  entry_date DATE NOT NULL,
  entry_type ENUM('Income','Expense') NOT NULL,
  category VARCHAR(60) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  mode ENUM('Cash','UPI') NOT NULL DEFAULT 'Cash',
  note VARCHAR(500) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ledger_date (entry_date),
  INDEX idx_ledger_type (entry_type, entry_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cash_reconciliations (
  recon_date DATE NOT NULL PRIMARY KEY,
  counted_cash DECIMAL(10,2) NOT NULL,
  credited_upi DECIMAL(10,2) NOT NULL,
  note VARCHAR(500) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
