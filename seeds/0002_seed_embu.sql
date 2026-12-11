-- CribLink Embu — DEMO DATA. Never load it into the production database (uoem-cribs-db --remote).
--
--   pnpm db:migrate:local && pnpm db:seed:local   # your machine
--   pnpm db:migrate:demo && pnpm db:seed:demo     # the hosted client demo (its own database)
--
-- It wipes the tables first so it can be re-run to reset the demo.
-- Every demo account uses the password  CribDemo#2026  (hash made by scripts/hash-password.mjs).
-- Phone numbers are placeholders; photos/video are stock media hosted on Unsplash/Pexels,
-- so their r2_key is NULL. Dates are relative to the moment the seed runs, so "upcoming"
-- tours stay upcoming and the 30-day reports always have data.

DELETE FROM search_events;
DELETE FROM listing_reports;
DELETE FROM inquiries;
DELETE FROM escrow_events;
DELETE FROM escrow_transactions;
DELETE FROM crib_tours;
DELETE FROM request_responses;
DELETE FROM housing_requests;
DELETE FROM saved_properties;
DELETE FROM property_media;
DELETE FROM properties;
DELETE FROM move_in_services;
DELETE FROM users WHERE role = 'caretaker';
DELETE FROM users;

-- ---------------------------------------------------------------------------
-- Users: 1 admin, 5 landlords (1 unverified), 4 caretakers (1 inactive), 5 tenants.
-- ---------------------------------------------------------------------------
INSERT INTO users (id, full_name, phone, email, role, landlord_id, is_verified, is_active, can_update_vacancy, can_host_tours, password_hash, created_at) VALUES
  ('usr_admin',      'Grace Njeri',     '254700000001', 'admin@criblink.test',  'admin',    NULL, 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-200 days')),
  ('usr_ll_mercy',   'Mercy Wanjiku',   '254700000101', 'mercy@criblink.test',  'landlord', NULL, 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-190 days')),
  ('usr_ll_peter',   'Peter Kariuki',   '254700000102', 'peter@criblink.test',  'landlord', NULL, 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-185 days')),
  ('usr_ll_anne',    'Anne Muthoni',    '254700000103', 'anne@criblink.test',   'landlord', NULL, 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-170 days')),
  ('usr_ll_james',   'James Njeru',     '254700000104', NULL,                   'landlord', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')),
  ('usr_ll_lucy',    'Lucy Nthiga',     '254700000105', 'lucy@criblink.test',   'landlord', NULL, 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-160 days'));

INSERT INTO users (id, full_name, phone, email, role, landlord_id, is_verified, is_active, can_update_vacancy, can_host_tours, password_hash, created_at) VALUES
  ('usr_ct_kevin',   'Kevin Mugo',      '254700000201', NULL, 'caretaker', 'usr_ll_mercy', 1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-180 days')),
  ('usr_ct_faith',   'Faith Wawira',    '254700000202', NULL, 'caretaker', 'usr_ll_peter', 0, 1, 1, 0, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 days')),
  ('usr_ct_brian',   'Brian Ireri',     '254700000203', NULL, 'caretaker', 'usr_ll_anne',  1, 0, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-150 days')),
  ('usr_ct_esther',  'Esther Karimi',   '254700000204', NULL, 'caretaker', 'usr_ll_lucy',  1, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-150 days'));

INSERT INTO users (id, full_name, phone, email, role, landlord_id, is_verified, is_active, can_update_vacancy, can_host_tours, password_hash, created_at) VALUES
  ('usr_tn_joyline', 'Joyline Kendi',   '254700000301', 'joyline@criblink.test', 'tenant', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-60 days')),
  ('usr_tn_dennis',  'Dennis Mwenda',   '254700000302', NULL,                    'tenant', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-55 days')),
  ('usr_tn_sharon',  'Sharon Wanja',    '254700000303', NULL,                    'tenant', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-45 days')),
  ('usr_tn_collins', 'Collins Muriuki', '254700000304', NULL,                    'tenant', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-40 days')),
  ('usr_tn_purity',  'Purity Gakii',    '254700000305', NULL,                    'tenant', NULL, 0, 1, 1, 1, 'pbkdf2_sha256$100000$+RgQUV3QMd4DWwdg8PKjHA==$AnSKhWRLIhk4j4f0xfbodhm6njx6AfDbu/cR3/K6lBg=', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-90 days'));

-- ---------------------------------------------------------------------------
-- Listings: three per neighborhood plus one suspended scam listing.
-- created_at is spread over six months so the rent-trend report has history.
-- ---------------------------------------------------------------------------
INSERT INTO properties (id, landlord_id, caretaker_id, title, slug, neighborhood, house_type, rent_kes, deposit_kes, viewing_fee_kes, walking_mins_uoem, nearest_gate, water_source, has_wifi, is_token_meter, status, moderation_status, description, views_count, created_at, updated_at) VALUES
  ('prp_kg_01', 'usr_ll_mercy', 'usr_ct_kevin', 'Bright bedsitter near Kangaru Gate', 'bright-bedsitter-near-kangaru-gate-kg01', 'kangaru', 'bedsitter', 6500, 6500, 200, 7, 'kangaru_gate', 'borehole', 1, 1, 'vacant', 'approved',
   'An airy bedsitter with a secure gate, borehole water and a token meter. Shops and the matatu stage are a short walk away, and the caretaker lives on the compound.', 412,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-40 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('prp_kg_02', 'usr_ll_mercy', 'usr_ct_kevin', 'Single room with token meter in Kangaru', 'single-room-with-token-meter-in-kangaru-kg02', 'kangaru', 'single_room', 3800, 3800, 0, 5, 'kangaru_gate', 'county', 0, 1, 'taken', 'approved',
   'A simple single room in a busy student compound with county water and a token meter. Five minutes from Kangaru Gate.', 296,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-150 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days')),
  ('prp_kg_03', 'usr_ll_lucy', 'usr_ct_esther', 'Furnished one-bedroom off Kangaru Road', 'furnished-one-bedroom-off-kangaru-road-kg03', 'kangaru', 'one_bedroom', 11500, 11500, 300, 10, 'main_gate', 'both', 1, 1, 'vacant', 'approved',
   'A furnished one-bedroom with a separate kitchen, borehole and county water, and fibre Wi-Fi ready. Suits a postgraduate student or staff member.', 188,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-12 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-12 days')),

  ('prp_bg_01', 'usr_ll_peter', 'usr_ct_faith', 'Sunny single room in Bagik', 'sunny-single-room-in-bagik-bg01', 'bagik', 'single_room', 3500, 3500, 0, 12, 'main_gate', 'county', 0, 1, 'vacant', 'approved',
   'A tidy, sunlit room in a calm compound with a token meter and county water. A good fit for a simple campus routine.', 154,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-120 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 days')),
  ('prp_bg_02', 'usr_ll_peter', 'usr_ct_faith', 'Quiet bedsitter with borehole in Bagik', 'quiet-bedsitter-with-borehole-in-bagik-bg02', 'bagik', 'bedsitter', 5200, 5200, 150, 15, 'main_gate', 'borehole', 1, 1, 'vacant', 'approved',
   'A quiet bedsitter with daily borehole water and Wi-Fi ready. The compound has a lockable gate and lighting at night.', 233,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-95 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('prp_bg_03', 'usr_ll_peter', NULL, 'Budget room near Bagik shops', 'budget-room-near-bagik-shops-bg03', 'bagik', 'single_room', 3000, 3000, 0, 18, 'main_gate', 'county', 0, 0, 'taken', 'approved',
   'An affordable room near the Bagik shops. Shared electricity meter; county water.', 97,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-175 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')),

  ('prp_nj_01', 'usr_ll_anne', NULL, 'Quiet one-bedroom in Njukiri', 'quiet-one-bedroom-in-njukiri-nj01', 'njukiri', 'one_bedroom', 12000, 12000, 0, 16, 'main_gate', 'borehole', 1, 1, 'vacant', 'approved',
   'A comfortable one-bedroom with a separate living area, borehole water and Wi-Fi ready, in a gated compound surrounded by greenery.', 201,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-70 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-14 days')),
  ('prp_nj_02', 'usr_ll_anne', NULL, 'Two-bedroom for sharing in Njukiri', 'two-bedroom-for-sharing-in-njukiri-nj02', 'njukiri', 'two_bedroom', 18000, 18000, 300, 20, 'main_gate', 'both', 1, 1, 'vacant', 'approved',
   'Two bedrooms and a shared living room — popular with friends who split rent. Borehole plus county water and space to dry clothes.', 143,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 days')),
  ('prp_nj_03', 'usr_ll_anne', NULL, 'Green-compound bedsitter in Njukiri', 'green-compound-bedsitter-in-njukiri-nj03', 'njukiri', 'bedsitter', 6000, 6000, 100, 14, 'main_gate', 'borehole', 0, 1, 'taken', 'approved',
   'A bedsitter in a leafy compound with borehole water and a token meter.', 121,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-160 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-45 days')),

  ('prp_km_01', 'usr_ll_lucy', 'usr_ct_esther', 'Secure bedsitter in Kamiu', 'secure-bedsitter-in-kamiu-km01', 'kamiu', 'bedsitter', 7500, 7500, 200, 9, 'kangaru_gate', 'borehole', 1, 1, 'vacant', 'approved',
   'A well-kept bedsitter in a secure compound. Borehole water and Wi-Fi ready for a smooth move-in.', 267,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-55 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('prp_km_02', 'usr_ll_james', NULL, 'Single room by Kamiu stage', 'single-room-by-kamiu-stage-km02', 'kamiu', 'single_room', 4200, 4200, 0, 11, 'kangaru_gate', 'county', 1, 1, 'vacant', 'pending',
   'A single room next to the Kamiu matatu stage with county water and Wi-Fi ready.', 0,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
  ('prp_km_03', 'usr_ll_lucy', NULL, 'One-bedroom with balcony in Kamiu', 'one-bedroom-with-balcony-in-kamiu-km03', 'kamiu', 'one_bedroom', 10500, 10500, 200, 13, 'kangaru_gate', 'both', 1, 1, 'taken', 'approved',
   'A one-bedroom on the first floor with a small balcony, borehole and county water.', 176,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-140 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-35 days')),

  ('prp_bv_01', 'usr_ll_lucy', 'usr_ct_esther', 'Spacious one-bedroom in Blue Valley', 'spacious-one-bedroom-in-blue-valley-bv01', 'blue-valley', 'one_bedroom', 14500, 14500, 300, 11, 'kangaru_gate', 'borehole', 1, 0, 'vacant', 'approved',
   'A larger one-bedroom for renters who want more room. Borehole water, Wi-Fi ready and a verified caretaker on site.', 318,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-33 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('prp_bv_02', 'usr_ll_mercy', NULL, 'Two-bedroom family unit in Blue Valley', 'two-bedroom-family-unit-in-blue-valley-bv02', 'blue-valley', 'two_bedroom', 21000, 21000, 300, 17, 'main_gate', 'both', 1, 1, 'vacant', 'approved',
   'A two-bedroom unit with a fitted kitchen, suitable for staff or sharing students. Borehole plus county water.', 129,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-18 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-18 days')),
  ('prp_bv_03', 'usr_ll_mercy', 'usr_ct_kevin', 'Bedsitter with parking in Blue Valley', 'bedsitter-with-parking-in-blue-valley-bv03', 'blue-valley', 'bedsitter', 8000, 8000, 150, 8, 'kangaru_gate', 'county', 1, 1, 'taken', 'approved',
   'A bedsitter with secure parking for a motorbike, county water and Wi-Fi ready.', 254,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-110 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-19 days')),

  ('prp_et_01', 'usr_ll_james', NULL, 'Affordable room near Embu Town', 'affordable-room-near-embu-town-et01', 'embu-town', 'single_room', 4200, 4200, 0, 22, 'main_gate', 'county', 1, 1, 'taken', 'approved',
   'An affordable room close to town services, marked taken so house hunters can skip an unnecessary visit.', 88,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-28 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days')),
  ('prp_et_02', 'usr_ll_james', NULL, 'Town-centre bedsitter on Embu-Meru Road', 'town-centre-bedsitter-on-embu-meru-road-et02', 'embu-town', 'bedsitter', 7000, 7000, 100, 20, 'main_gate', 'county', 1, 1, 'vacant', 'pending',
   'A bedsitter in town with county water and Wi-Fi ready, close to supermarkets and banks.', 0,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('prp_et_03', 'usr_ll_peter', NULL, 'One-bedroom near Embu Town matatu stage', 'one-bedroom-near-embu-town-matatu-stage-et03', 'embu-town', 'one_bedroom', 9500, 9500, 200, 25, 'main_gate', 'both', 0, 1, 'vacant', 'approved',
   'A one-bedroom near the main matatu stage, with borehole and county water and a token meter.', 109,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-80 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 days')),
  ('prp_et_04', 'usr_ll_james', NULL, 'Cheap two-bedroom, deposit via M-Pesa first', 'cheap-two-bedroom-deposit-via-m-pesa-first-et04', 'embu-town', 'two_bedroom', 6000, 12000, 0, 24, 'main_gate', 'county', 0, 0, 'vacant', 'suspended',
   'Send the deposit to reserve before viewing.', 37,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-15 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-13 days'));

-- Media: one cover photo per listing, a second photo for some, and a walkthrough video.
WITH cover (property_id, photo, alt_text) AS (VALUES
  ('prp_kg_01', 'photo-1522708323590-d24dbb6b0267', 'Bright furnished bedsitter with a sofa and a large window'),
  ('prp_kg_02', 'photo-1505693416388-ac5ce068fe85', 'Neat single room with a bed and simple furnishings'),
  ('prp_kg_03', 'photo-1600210492486-724fe5c67fb0', 'Furnished living area with warm natural light'),
  ('prp_bg_01', 'photo-1505693416388-ac5ce068fe85', 'Sunlit single room with a bed and window'),
  ('prp_bg_02', 'photo-1502672260266-1c1ef2d93688', 'Cosy bedsitter with a kitchenette'),
  ('prp_bg_03', 'photo-1505693416388-ac5ce068fe85', 'Simple single room with clean flooring'),
  ('prp_nj_01', 'photo-1494526585095-c41746248156', 'Modern one-bedroom with a bright living area'),
  ('prp_nj_02', 'photo-1600210492486-724fe5c67fb0', 'Shared living room in a two-bedroom unit'),
  ('prp_nj_03', 'photo-1502672260266-1c1ef2d93688', 'Bedsitter with a kitchen corner'),
  ('prp_km_01', 'photo-1502672260266-1c1ef2d93688', 'Modern bedsitter with a kitchenette and natural light'),
  ('prp_km_02', 'photo-1505693416388-ac5ce068fe85', 'Single room with a bed by the window'),
  ('prp_km_03', 'photo-1494526585095-c41746248156', 'One-bedroom living area opening to a balcony'),
  ('prp_bv_01', 'photo-1600210492486-724fe5c67fb0', 'Spacious living room with warm natural light'),
  ('prp_bv_02', 'photo-1494526585095-c41746248156', 'Two-bedroom unit living area'),
  ('prp_bv_03', 'photo-1522708323590-d24dbb6b0267', 'Furnished bedsitter with a large window'),
  ('prp_et_01', 'photo-1505693416388-ac5ce068fe85', 'Affordable single room with a window'),
  ('prp_et_02', 'photo-1522708323590-d24dbb6b0267', 'Town bedsitter with a sofa'),
  ('prp_et_03', 'photo-1494526585095-c41746248156', 'One-bedroom with a bright living area'),
  ('prp_et_04', 'photo-1600210492486-724fe5c67fb0', 'Living room photo')
)
INSERT INTO property_media (id, property_id, r2_key, url, media_type, width, height, alt_text, is_primary, sort_order)
SELECT 'med_' || property_id || '_cover', property_id, NULL,
       'https://images.unsplash.com/' || photo || '?auto=format&fit=crop&w=1200&h=800&q=80',
       'image', 1200, 800, alt_text, 1, 0
FROM cover;

WITH extra (property_id, photo, alt_text) AS (VALUES
  ('prp_kg_01', 'photo-1502672260266-1c1ef2d93688', 'Kitchen corner of the bedsitter'),
  ('prp_kg_03', 'photo-1494526585095-c41746248156', 'Separate kitchen and dining space'),
  ('prp_km_01', 'photo-1522708323590-d24dbb6b0267', 'Sitting area by the window'),
  ('prp_bv_01', 'photo-1494526585095-c41746248156', 'Bedroom with built-in wardrobe'),
  ('prp_nj_01', 'photo-1600210492486-724fe5c67fb0', 'Living room with natural light')
)
INSERT INTO property_media (id, property_id, r2_key, url, media_type, width, height, alt_text, is_primary, sort_order)
SELECT 'med_' || property_id || '_photo2', property_id, NULL,
       'https://images.unsplash.com/' || photo || '?auto=format&fit=crop&w=1200&h=800&q=80',
       'image', 1200, 800, alt_text, 0, 1
FROM extra;

INSERT INTO property_media (id, property_id, r2_key, url, media_type, width, height, alt_text, is_primary, sort_order)
SELECT 'med_' || id || '_video', id, NULL,
       'https://videos.pexels.com/video-files/3769951/3769951-hd_1920_1080_25fps.mp4',
       'video', 1920, 1080, 'Walkthrough video of ' || title, 0, 2
FROM properties
WHERE moderation_status <> 'suspended';

-- ---------------------------------------------------------------------------
-- Saved homes, housing requests and landlord responses.
-- ---------------------------------------------------------------------------
INSERT INTO saved_properties (tenant_id, property_id, created_at) VALUES
  ('usr_tn_joyline', 'prp_kg_01', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('usr_tn_joyline', 'prp_km_01', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('usr_tn_joyline', 'prp_bv_01', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('usr_tn_dennis',  'prp_bg_02', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'));

INSERT INTO housing_requests (id, tenant_id, neighborhood, house_type, max_budget_kes, requirements, status, created_at) VALUES
  ('req_01', 'usr_tn_joyline', 'kangaru',     'bedsitter',   7000,  'Reliable water and a secure entrance. Moving in before the January semester.', 'open',      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')),
  ('req_02', 'usr_tn_dennis',  'bagik',       'single_room', 4500,  'Token meter and a short walk to the Main Gate.',                              'open',      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('req_03', 'usr_tn_sharon',  'njukiri',     'one_bedroom', 13000, 'Quiet place for final-year project work; Wi-Fi needed.',                     'open',      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
  ('req_04', 'usr_tn_collins', 'blue-valley', 'two_bedroom', 22000, 'Sharing with a friend; parking for a motorbike.',                             'open',      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('req_05', 'usr_tn_purity',  'embu-town',   'bedsitter',   7500,  'Close to a matatu stage.',                                                    'fulfilled', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-45 days')),
  ('req_06', 'usr_tn_purity',  'kamiu',       'single_room', 4500,  'Near the stage; county water is fine.',                                       'open',      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'));

INSERT INTO request_responses (id, request_id, landlord_id, property_id, message, created_at) VALUES
  ('rsp_01', 'req_01', 'usr_ll_mercy', 'prp_kg_01', 'Our Kangaru bedsitter has daily borehole water and a caretaker on site. Book a tour any weekday.', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('rsp_02', 'req_01', 'usr_ll_lucy',  'prp_km_01', 'Slightly above budget but nine minutes from Kangaru Gate, with Wi-Fi ready.',                     strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('rsp_03', 'req_02', 'usr_ll_peter', 'prp_bg_01', 'Sunny room with its own token meter, twelve minutes from the Main Gate.',                          strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
  ('rsp_04', 'req_03', 'usr_ll_anne',  'prp_nj_01', 'Very quiet compound, Wi-Fi ready. Happy to do a live video tour first.',                          strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'));

-- ---------------------------------------------------------------------------
-- Crib Tours and viewing-fee escrow (10% platform fee). Covers every escrow status.
-- ---------------------------------------------------------------------------
INSERT INTO crib_tours (id, property_id, tenant_id, landlord_id, caretaker_id, tour_type, scheduled_at, status, meeting_url, completed_at, created_at, updated_at) VALUES
  ('tour_01', 'prp_kg_01', 'usr_tn_joyline', 'usr_ll_mercy', 'usr_ct_kevin',  'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '+2 days', '+7 hours', '+30 minutes'), 'confirmed', NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-20 hours')),
  ('tour_02', 'prp_nj_01', 'usr_tn_joyline', 'usr_ll_anne',  NULL,            'video',    strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '+3 days', '+12 hours'), 'pending', NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 hours'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 hours')),
  ('tour_03', 'prp_bg_02', 'usr_tn_dennis',  'usr_ll_peter', 'usr_ct_faith',  'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-6 days', '+8 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-6 days', '+9 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('tour_04', 'prp_km_01', 'usr_tn_sharon',  'usr_ll_lucy',  'usr_ct_esther', 'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-26 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 hours')),
  ('tour_05', 'prp_bv_01', 'usr_tn_collins', 'usr_ll_lucy',  'usr_ct_esther', 'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-4 days', '+13 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-4 days', '+14 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('tour_06', 'prp_kg_03', 'usr_tn_purity',  'usr_ll_lucy',  'usr_ct_esther', 'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '+1 days', '+9 hours'), 'cancelled', NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('tour_07', 'prp_et_03', 'usr_tn_dennis',  'usr_ll_peter', NULL,            'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '+4 days', '+7 hours'), 'pending', NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes')),
  ('tour_08', 'prp_bv_02', 'usr_tn_sharon',  'usr_ll_mercy', NULL,            'video',    strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '+2 days', '+15 hours'), 'cancelled', NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('tour_09', 'prp_km_01', 'usr_tn_collins', 'usr_ll_lucy',  'usr_ct_esther', 'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-5 days', '+7 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-5 days', '+8 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('tour_10', 'prp_bg_02', 'usr_tn_purity',  'usr_ll_peter', 'usr_ct_faith',  'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-40 days', '+8 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-40 days', '+9 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-42 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-38 days')),
  ('tour_11', 'prp_bv_03', 'usr_tn_joyline', 'usr_ll_mercy', 'usr_ct_kevin',  'physical', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-20 days', '+10 hours'), 'completed', NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', 'start of day', '-20 days', '+11 hours'),
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-22 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-19 days'));

INSERT INTO escrow_transactions (id, tour_id, tenant_id, landlord_id, amount_kes, platform_fee_kes, net_payout_kes, status, mpesa_phone, checkout_request_id, merchant_request_id, mpesa_receipt, result_desc, dispute_reason, created_at, updated_at) VALUES
  ('esc_01', 'tour_01', 'usr_tn_joyline', 'usr_ll_mercy', 200, 20, 180, 'held',     '254700000301', 'ws_CO_SEED_0001', 'seed-0001', 'SLA1B2C3D4', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-23 hours')),
  ('esc_03', 'tour_03', 'usr_tn_dennis',  'usr_ll_peter', 150, 15, 135, 'released', '254700000302', 'ws_CO_SEED_0003', 'seed-0003', 'SLB2C3D4E5', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('esc_04', 'tour_04', 'usr_tn_sharon',  'usr_ll_lucy',  200, 20, 180, 'held',     '254700000303', 'ws_CO_SEED_0004', 'seed-0004', 'SLC3D4E5F6', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('esc_05', 'tour_05', 'usr_tn_collins', 'usr_ll_lucy',  300, 30, 270, 'disputed', '254700000304', 'ws_CO_SEED_0005', 'seed-0005', 'SLD4E5F6G7', 'The service request is processed successfully.',
   'The caretaker was not at the gate at the agreed time and did not pick up calls.',
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('esc_06', 'tour_06', 'usr_tn_purity',  'usr_ll_lucy',  300, 30, 270, 'refunded', '254700000305', 'ws_CO_SEED_0006', 'seed-0006', 'SLE5F6G7H8', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('esc_07', 'tour_07', 'usr_tn_dennis',  'usr_ll_peter', 200, 20, 180, 'pending',  '254700000302', 'ws_CO_SEED_0007', 'seed-0007', NULL, NULL, NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes')),
  ('esc_08', 'tour_08', 'usr_tn_sharon',  'usr_ll_mercy', 300, 30, 270, 'failed',   '254700000303', 'ws_CO_SEED_0008', 'seed-0008', NULL, 'Request cancelled by user', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('esc_09', 'tour_09', 'usr_tn_collins', 'usr_ll_lucy',  200, 20, 180, 'held',     '254700000304', 'ws_CO_SEED_0009', 'seed-0009', 'SLF6G7H8J9', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')),
  ('esc_10', 'tour_10', 'usr_tn_purity',  'usr_ll_peter', 150, 15, 135, 'released', '254700000305', 'ws_CO_SEED_0010', 'seed-0010', 'SLG7H8J9K1', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-42 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-38 days')),
  ('esc_11', 'tour_11', 'usr_tn_joyline', 'usr_ll_mercy', 150, 15, 135, 'released', '254700000301', 'ws_CO_SEED_0011', 'seed-0011', 'SLH8J9K1L2', 'The service request is processed successfully.', NULL,
   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-22 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-19 days'));

-- Ledger history for each escrow (NULL actor = M-Pesa callback or the release job).
INSERT INTO escrow_events (id, escrow_id, from_status, to_status, actor_user_id, note, created_at) VALUES
  ('evt_01a', 'esc_01', NULL,      'pending',  'usr_tn_joyline', 'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days')),
  ('evt_01b', 'esc_01', 'pending', 'held',     NULL,             'M-Pesa receipt SLA1B2C3D4', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-23 hours')),
  ('evt_03a', 'esc_03', NULL,      'pending',  'usr_tn_dennis',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days')),
  ('evt_03b', 'esc_03', 'pending', 'held',     NULL,             'M-Pesa receipt SLB2C3D4E5', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days', '+2 minutes')),
  ('evt_03c', 'esc_03', 'held',    'released', 'usr_tn_dennis',  'Tenant confirmed the tour happened', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 days')),
  ('evt_04a', 'esc_04', NULL,      'pending',  'usr_tn_sharon',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('evt_04b', 'esc_04', 'pending', 'held',     NULL,             'M-Pesa receipt SLC3D4E5F6', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days', '+1 minutes')),
  ('evt_05a', 'esc_05', NULL,      'pending',  'usr_tn_collins', 'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('evt_05b', 'esc_05', 'pending', 'held',     NULL,             'M-Pesa receipt SLD4E5F6G7', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days', '+3 minutes')),
  ('evt_05c', 'esc_05', 'held',    'disputed', 'usr_tn_collins', 'The caretaker was not at the gate at the agreed time and did not pick up calls.', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('evt_06a', 'esc_06', NULL,      'pending',  'usr_tn_purity',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
  ('evt_06b', 'esc_06', 'pending', 'held',     NULL,             'M-Pesa receipt SLE5F6G7H8', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days', '+1 minutes')),
  ('evt_06c', 'esc_06', 'held',    'refunded', 'usr_ct_esther',  'Tour cancelled by host: plumbing repairs', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('evt_07a', 'esc_07', NULL,      'pending',  'usr_tn_dennis',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes')),
  ('evt_08a', 'esc_08', NULL,      'pending',  'usr_tn_sharon',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('evt_08b', 'esc_08', 'pending', 'failed',   NULL,             'Request cancelled by user', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days', '+1 minutes')),
  ('evt_09a', 'esc_09', NULL,      'pending',  'usr_tn_collins', 'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')),
  ('evt_09b', 'esc_09', 'pending', 'held',     NULL,             'M-Pesa receipt SLF6G7H8J9', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days', '+2 minutes')),
  ('evt_10a', 'esc_10', NULL,      'pending',  'usr_tn_purity',  'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-42 days')),
  ('evt_10b', 'esc_10', 'pending', 'held',     NULL,             'M-Pesa receipt SLG7H8J9K1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-42 days', '+1 minutes')),
  ('evt_10c', 'esc_10', 'held',    'released', NULL,             'Released automatically 48 hours after the tour', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-38 days')),
  ('evt_11a', 'esc_11', NULL,      'pending',  'usr_tn_joyline', 'STK Push sent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-22 days')),
  ('evt_11b', 'esc_11', 'pending', 'held',     NULL,             'M-Pesa receipt SLH8J9K1L2', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-22 days', '+2 minutes')),
  ('evt_11c', 'esc_11', 'held',    'released', 'usr_tn_joyline', 'Tenant confirmed the tour happened', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-19 days'));

-- ---------------------------------------------------------------------------
-- Move-in services (fictional local businesses).
-- ---------------------------------------------------------------------------
INSERT INTO move_in_services (id, business_name, category, phone, neighborhood, description, rating, is_verified) VALUES
  ('svc_01', 'Embu Move Crew',             'movers',    '254700000401', 'kangaru',     'Small moves, campus pickups and room-to-room help. Same-week bookings.', 4.6, 1),
  ('svc_02', 'Kangaru Handcart Movers',    'movers',    '254700000402', 'kangaru',     'Budget handcart and pickup moves within Kangaru and Kamiu.',            4.1, 0),
  ('svc_03', 'Fresh Start Mama Fua',       'cleaners',  '254700000403', 'bagik',       'Move-in cleans, laundry and weekly room care.',                         4.8, 1),
  ('svc_04', 'Njukiri Sparkle Cleaners',   'cleaners',  '254700000404', 'njukiri',     'Deep cleaning before you move in, including windows and kitchens.',     4.3, 1),
  ('svc_05', 'Town Gas & Water',           'gas_water', '254700000405', 'embu-town',   'Cooking gas refills and drinking-water delivery around Embu.',          4.5, 1),
  ('svc_06', 'Kamiu Water Bowser Refills', 'gas_water', '254700000406', 'kamiu',       'Tank refills when county water is off.',                                3.9, 0),
  ('svc_07', 'Embu Wi-Fi Setup',           'wifi',      '254700000407', 'embu-town',   'Compare home internet options and get set up the same week.',           4.4, 1),
  ('svc_08', 'Blue Valley Fibre Connect',  'wifi',      '254700000408', 'blue-valley', 'Fibre and wireless installs for compounds in Blue Valley and Kangaru.', 4.2, 0);

-- ---------------------------------------------------------------------------
-- Leads and moderation reports.
-- ---------------------------------------------------------------------------
INSERT INTO inquiries (id, property_id, tenant_id, name, phone, message, channel, created_at) VALUES
  ('inq_01', 'prp_kg_01', 'usr_tn_joyline', 'Joyline Kendi',   '254700000301', 'Is the borehole water available every day?', 'whatsapp', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-6 days')),
  ('inq_02', 'prp_kg_01', NULL,             'Brian M.',        '254700000501', 'Can I view on Saturday morning?',            'in_app',   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')),
  ('inq_03', 'prp_km_01', 'usr_tn_sharon',  'Sharon Wanja',    '254700000303', 'Is the deposit refundable?',                 'in_app',   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-4 days')),
  ('inq_04', 'prp_bv_01', 'usr_tn_collins', 'Collins Muriuki', '254700000304', '',                                           'whatsapp', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')),
  ('inq_05', 'prp_bg_01', 'usr_tn_dennis',  'Dennis Mwenda',   '254700000302', 'Is the room still available?',               'whatsapp', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 days')),
  ('inq_06', 'prp_nj_02', NULL,             'Mary W.',         '254700000502', 'Can two students share the 2-bedroom?',      'in_app',   strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days'));

INSERT INTO listing_reports (id, property_id, reporter_id, reason, details, status, resolved_by, resolved_at, created_at) VALUES
  ('rpt_01', 'prp_et_04', 'usr_tn_joyline', 'scam',  'Asked me to send the deposit on M-Pesa before any viewing.', 'resolved', 'usr_admin', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-13 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-14 days')),
  ('rpt_02', 'prp_et_02', NULL,             'fake',  'The photos look like they come from a hotel website.',      'open',     NULL, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 days')),
  ('rpt_03', 'prp_kg_02', 'usr_tn_dennis',  'taken', 'The caretaker says it was taken last week.',                'open',     NULL, NULL, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-9 days'));

-- ---------------------------------------------------------------------------
-- 30 days of search demand (150 searches), weighted toward Kangaru and Bagik.
-- ---------------------------------------------------------------------------
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 150)
INSERT INTO search_events (neighborhood, house_type, max_rent_kes, created_at)
SELECT
  CASE
    WHEN i % 20 < 6 THEN 'kangaru'
    WHEN i % 20 < 10 THEN 'bagik'
    WHEN i % 20 < 13 THEN 'kamiu'
    WHEN i % 20 < 15 THEN 'njukiri'
    WHEN i % 20 < 17 THEN 'blue-valley'
    WHEN i % 20 < 18 THEN 'embu-town'
    ELSE NULL
  END,
  CASE
    WHEN i % 7 < 3 THEN 'bedsitter'
    WHEN i % 7 < 5 THEN 'single_room'
    WHEN i % 7 < 6 THEN 'one_bedroom'
    ELSE NULL
  END,
  CASE i % 4 WHEN 0 THEN 5000 WHEN 1 THEN 7000 WHEN 2 THEN 10000 ELSE NULL END,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (i % 30) || ' days', '-' || (i % 24) || ' hours')
FROM n;
