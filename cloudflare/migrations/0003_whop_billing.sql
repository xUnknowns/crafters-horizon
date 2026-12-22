ALTER TABLE users ADD COLUMN billing_cycle TEXT;
ALTER TABLE users ADD COLUMN plan_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN plan_renews_at TEXT;
ALTER TABLE users ADD COLUMN whop_membership_id TEXT;

CREATE TABLE IF NOT EXISTS billing_history (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  whop_payment_id TEXT UNIQUE,
  whop_event_id TEXT UNIQUE,
  plan_name TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  purchased_at TEXT NOT NULL,
  renews_at TEXT,
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS billing_history_user_date_idx ON billing_history (user_id, purchased_at DESC);
