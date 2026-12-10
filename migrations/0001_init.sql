-- CribLink Embu — initial schema for Cloudflare D1 (SQLite).
--
-- Conventions
--   * TEXT primary keys (random UUIDs from the API; readable ids in the local seed).
--   * Money is whole Kenya shillings (INTEGER) — M-Pesa has no cents.
--   * Timestamps are UTC ISO-8601 text, e.g. 2026-12-11T07:30:00.000Z.
--   * Booleans are INTEGER 0/1 guarded by CHECK constraints.
--   * Neighborhood slugs are validated by the API (src/lib/domain.ts) rather than a CHECK,
--     so a new area doesn't need a table rebuild.
-- D1 wraps each migration in a transaction and enforces foreign keys; don't add BEGIN/COMMIT.

-- ---------------------------------------------------------------------------
-- People. Caretakers belong to exactly one landlord (landlord_id); nobody else has one.
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id                 TEXT PRIMARY KEY,
  full_name          TEXT NOT NULL CHECK (length(full_name) BETWEEN 2 AND 80),
  -- Normalised Kenyan mobile number: 2547XXXXXXXX or 2541XXXXXXXX.
  phone              TEXT NOT NULL UNIQUE
                       CHECK (phone GLOB '254[17][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  email              TEXT COLLATE NOCASE UNIQUE,
  role               TEXT NOT NULL CHECK (role IN ('tenant', 'landlord', 'caretaker', 'admin')),
  landlord_id        TEXT REFERENCES users (id),
  is_verified        INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  is_active          INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  -- Caretaker permissions (ignored for other roles).
  can_update_vacancy INTEGER NOT NULL DEFAULT 1 CHECK (can_update_vacancy IN (0, 1)),
  can_host_tours     INTEGER NOT NULL DEFAULT 1 CHECK (can_host_tours IN (0, 1)),
  password_hash      TEXT NOT NULL,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK ((role = 'caretaker') = (landlord_id IS NOT NULL))
);
CREATE INDEX idx_users_role_verified ON users (role, is_verified);
CREATE INDEX idx_users_landlord ON users (landlord_id);

-- ---------------------------------------------------------------------------
-- Listings. caretaker_id is the caretaker assigned to this property (same landlord,
-- enforced by the API). moderation_status hides listings until an admin approves them.
-- ---------------------------------------------------------------------------
CREATE TABLE properties (
  id                TEXT PRIMARY KEY,
  landlord_id       TEXT NOT NULL REFERENCES users (id),
  caretaker_id      TEXT REFERENCES users (id) ON DELETE SET NULL,
  title             TEXT NOT NULL CHECK (length(title) BETWEEN 8 AND 100),
  slug              TEXT NOT NULL UNIQUE,
  neighborhood      TEXT NOT NULL,
  house_type        TEXT NOT NULL
                      CHECK (house_type IN ('single_room', 'bedsitter', 'one_bedroom', 'two_bedroom')),
  rent_kes          INTEGER NOT NULL CHECK (rent_kes BETWEEN 500 AND 300000),
  deposit_kes       INTEGER NOT NULL DEFAULT 0 CHECK (deposit_kes >= 0),
  viewing_fee_kes   INTEGER NOT NULL DEFAULT 0 CHECK (viewing_fee_kes BETWEEN 0 AND 5000),
  -- Walking minutes to the nearest University of Embu gate.
  walking_mins_uoem INTEGER NOT NULL CHECK (walking_mins_uoem BETWEEN 1 AND 120),
  nearest_gate      TEXT NOT NULL CHECK (nearest_gate IN ('main_gate', 'kangaru_gate')),
  water_source      TEXT NOT NULL CHECK (water_source IN ('borehole', 'county', 'both')),
  has_wifi          INTEGER NOT NULL DEFAULT 0 CHECK (has_wifi IN (0, 1)),
  is_token_meter    INTEGER NOT NULL DEFAULT 0 CHECK (is_token_meter IN (0, 1)),
  status            TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'taken')),
  moderation_status TEXT NOT NULL DEFAULT 'pending'
                      CHECK (moderation_status IN ('pending', 'approved', 'suspended')),
  description       TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  views_count       INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_properties_search ON properties (moderation_status, neighborhood, status, rent_kes);
CREATE INDEX idx_properties_landlord ON properties (landlord_id);
CREATE INDEX idx_properties_caretaker ON properties (caretaker_id);
CREATE INDEX idx_properties_created ON properties (moderation_status, created_at);

-- r2_key is NULL for media hosted elsewhere (the local seed uses stock photos).
-- width/height let pages reserve the right space before media loads (no layout shift).
CREATE TABLE property_media (
  id          TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  r2_key      TEXT UNIQUE,
  url         TEXT NOT NULL,
  media_type  TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  width       INTEGER CHECK (width IS NULL OR width > 0),
  height      INTEGER CHECK (height IS NULL OR height > 0),
  alt_text    TEXT NOT NULL DEFAULT '' CHECK (length(alt_text) <= 200),
  is_primary  INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (is_primary = 0 OR media_type = 'image')
);
CREATE INDEX idx_media_property ON property_media (property_id, sort_order);
-- At most one cover photo per property.
CREATE UNIQUE INDEX idx_media_one_primary ON property_media (property_id) WHERE is_primary = 1;

CREATE TABLE saved_properties (
  tenant_id   TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (tenant_id, property_id)
);
CREATE INDEX idx_saved_property ON saved_properties (property_id);

-- ---------------------------------------------------------------------------
-- Reverse marketplace: tenants post what they need, landlords respond.
-- ---------------------------------------------------------------------------
CREATE TABLE housing_requests (
  id             TEXT PRIMARY KEY,
  tenant_id      TEXT NOT NULL REFERENCES users (id),
  neighborhood   TEXT NOT NULL,
  house_type     TEXT NOT NULL
                   CHECK (house_type IN ('single_room', 'bedsitter', 'one_bedroom', 'two_bedroom')),
  max_budget_kes INTEGER NOT NULL CHECK (max_budget_kes BETWEEN 500 AND 300000),
  requirements   TEXT NOT NULL DEFAULT '' CHECK (length(requirements) <= 1000),
  status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fulfilled')),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_requests_status ON housing_requests (status, created_at);
CREATE INDEX idx_requests_tenant ON housing_requests (tenant_id);

CREATE TABLE request_responses (
  id          TEXT PRIMARY KEY,
  request_id  TEXT NOT NULL REFERENCES housing_requests (id) ON DELETE CASCADE,
  landlord_id TEXT NOT NULL REFERENCES users (id),
  property_id TEXT REFERENCES properties (id) ON DELETE SET NULL,
  message     TEXT NOT NULL CHECK (length(message) BETWEEN 2 AND 1000),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (request_id, landlord_id)
);
CREATE INDEX idx_responses_landlord ON request_responses (landlord_id);

-- ---------------------------------------------------------------------------
-- Crib Tours. landlord_id/caretaker_id are a snapshot of who hosts this tour, taken at
-- booking, so reassigning a caretaker later doesn't move existing tours.
-- ---------------------------------------------------------------------------
CREATE TABLE crib_tours (
  id           TEXT PRIMARY KEY,
  property_id  TEXT NOT NULL REFERENCES properties (id),
  tenant_id    TEXT NOT NULL REFERENCES users (id),
  landlord_id  TEXT NOT NULL REFERENCES users (id),
  caretaker_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  tour_type    TEXT NOT NULL CHECK (tour_type IN ('physical', 'video')),
  scheduled_at TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  meeting_url  TEXT CHECK (meeting_url IS NULL OR meeting_url LIKE 'https://%'),
  -- Starts the 48-hour window after which a held viewing fee is released automatically.
  completed_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_tours_tenant ON crib_tours (tenant_id, scheduled_at);
CREATE INDEX idx_tours_landlord ON crib_tours (landlord_id, scheduled_at);
CREATE INDEX idx_tours_caretaker ON crib_tours (caretaker_id, scheduled_at);
CREATE INDEX idx_tours_property ON crib_tours (property_id, status);

-- ---------------------------------------------------------------------------
-- Viewing-fee escrow. One row per paid tour; every status change also writes an
-- escrow_events row (append-only audit ledger) in the same D1 batch.
--   pending  -> held | failed
--   held     -> released | disputed | refunded
--   disputed -> released | refunded   (admin only)
-- ---------------------------------------------------------------------------
CREATE TABLE escrow_transactions (
  id                  TEXT PRIMARY KEY,
  tour_id             TEXT NOT NULL UNIQUE REFERENCES crib_tours (id),
  tenant_id           TEXT NOT NULL REFERENCES users (id),
  landlord_id         TEXT NOT NULL REFERENCES users (id),
  amount_kes          INTEGER NOT NULL CHECK (amount_kes > 0),
  platform_fee_kes    INTEGER NOT NULL CHECK (platform_fee_kes >= 0),
  net_payout_kes      INTEGER NOT NULL CHECK (net_payout_kes >= 0),
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'held', 'released', 'refunded', 'disputed', 'failed')),
  mpesa_phone         TEXT NOT NULL,
  checkout_request_id TEXT UNIQUE,
  merchant_request_id TEXT,
  mpesa_receipt       TEXT UNIQUE,
  result_desc         TEXT,
  dispute_reason      TEXT CHECK (dispute_reason IS NULL OR length(dispute_reason) <= 1000),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (platform_fee_kes + net_payout_kes = amount_kes)
);
CREATE INDEX idx_escrow_landlord ON escrow_transactions (landlord_id, status);
CREATE INDEX idx_escrow_tenant ON escrow_transactions (tenant_id);
CREATE INDEX idx_escrow_status ON escrow_transactions (status, updated_at);

CREATE TABLE escrow_events (
  id            TEXT PRIMARY KEY,
  escrow_id     TEXT NOT NULL REFERENCES escrow_transactions (id),
  from_status   TEXT,
  to_status     TEXT NOT NULL,
  -- NULL when the system acted (M-Pesa callback or the hourly release job).
  actor_user_id TEXT REFERENCES users (id),
  note          TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_escrow_events_escrow ON escrow_events (escrow_id, created_at);

-- ---------------------------------------------------------------------------
-- Move-in services directory.
-- ---------------------------------------------------------------------------
CREATE TABLE move_in_services (
  id            TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  category      TEXT NOT NULL CHECK (category IN ('movers', 'cleaners', 'gas_water', 'wifi')),
  phone         TEXT NOT NULL,
  neighborhood  TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  rating        REAL NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  is_verified   INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_services_category ON move_in_services (category, neighborhood);

-- ---------------------------------------------------------------------------
-- Leads, moderation reports and demand analytics.
-- ---------------------------------------------------------------------------
CREATE TABLE inquiries (
  id          TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  tenant_id   TEXT REFERENCES users (id) ON DELETE SET NULL,
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  phone       TEXT NOT NULL,
  message     TEXT NOT NULL DEFAULT '' CHECK (length(message) <= 1000),
  channel     TEXT NOT NULL CHECK (channel IN ('whatsapp', 'in_app')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_inquiries_property ON inquiries (property_id, created_at);

CREATE TABLE listing_reports (
  id          TEXT PRIMARY KEY,
  property_id TEXT NOT NULL REFERENCES properties (id) ON DELETE CASCADE,
  reporter_id TEXT REFERENCES users (id) ON DELETE SET NULL,
  reason      TEXT NOT NULL CHECK (reason IN ('fake', 'scam', 'taken', 'wrong_price', 'other')),
  details     TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_by TEXT REFERENCES users (id),
  resolved_at TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_reports_status ON listing_reports (status, created_at);
CREATE INDEX idx_reports_property ON listing_reports (property_id);

-- One row per filtered search, for "most searched areas". No personal data.
CREATE TABLE search_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  neighborhood TEXT,
  house_type   TEXT,
  max_rent_kes INTEGER,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_search_events_area ON search_events (neighborhood, created_at);
CREATE INDEX idx_search_events_created ON search_events (created_at);
