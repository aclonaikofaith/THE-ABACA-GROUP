-- =============================================================================
-- TAG Sales Intelligence — 04 Reference data
--
-- Reference rows only: units, event types, dayparts. No brands, stores or
-- items — those are Aiko's to enter (or import) on the Master Data pages.
--
-- The first admin is NOT seeded here: an email address does not belong in
-- version control. See "Bootstrapping the first admin" in the README.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Units of measure. Base units first (they reference themselves).
-- -----------------------------------------------------------------------------
insert into uoms (code, name, base_code, factor) values
  ('g',   'Gram',       'g',   1),
  ('ml',  'Millilitre', 'ml',  1),
  ('pc',  'Piece',      'pc',  1)
on conflict (code) do nothing;

insert into uoms (code, name, base_code, factor) values
  ('kg',   'Kilogram',   'g',  1000),
  ('mg',   'Milligram',  'g',  0.001),
  ('l',    'Litre',      'ml', 1000),
  ('tbsp', 'Tablespoon', 'ml', 15),
  ('tsp',  'Teaspoon',   'ml', 5),
  ('cup',  'Cup',        'ml', 240),
  ('dozen','Dozen',      'pc', 12)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Event types (§5). Colours are muted on purpose — they sit on top of charts
-- as markers, not as the chart's own palette.
-- -----------------------------------------------------------------------------
insert into event_types (code, label, color, sort) values
  ('holiday',            'Holiday',            '#4c6fa5', 10),
  ('seasonal',           'Seasonal',           '#1f6f5c', 20),
  ('promo',              'Promotion',          '#a8761f', 30),
  ('company_initiative', 'Company Initiative', '#6b5ca5', 40),
  ('store_opening',      'Store Opening',      '#2f8f6f', 50),
  ('store_closure',      'Store Closure',      '#b3452f', 60),
  ('weather',            'Weather',            '#5c8ca5', 70),
  ('other',              'Other',              '#5c5c5a', 80)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Dayparts. end_hour is EXCLUSIVE — Breakfast 6–10 covers 06:00 to 09:59.
--
-- ⚠ These are placeholder ranges. TAG's real service periods are an open
-- question (§11); an admin can edit them on Master Data > Dayparts and every
-- daypart filter picks the change up immediately.
-- -----------------------------------------------------------------------------
insert into dayparts (name, start_hour, end_hour, sort) values
  ('Breakfast', 6,  10, 10),
  ('Lunch',     10, 14, 20),
  ('Merienda',  14, 17, 30),
  ('Dinner',    17, 22, 40),
  ('Late',      22, 24, 50)
on conflict (name) do nothing;
