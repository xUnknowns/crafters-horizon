-- Stores the coarse Cloudflare geolocation captured when a session is created.
-- The worker also adds this column on first use when the database allows it.
ALTER TABLE device_sessions ADD COLUMN location TEXT NOT NULL DEFAULT '';
