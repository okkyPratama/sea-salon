-- Sample data: more services, branches, and the services each branch offers.
-- Runs after schema.sql. Safe to run more than once: existing rows are skipped.
--
--   psql -U postgres -d sea_salon -f backend/src/db/seed.sql
--   docker compose exec -T db psql -U postgres -d sea_salon < backend/src/db/seed.sql

-- ---------- Services ----------
-- Default duration per session; a branch can override it in branch_services.
INSERT INTO services (name, duration_per_session)
SELECT v.name, v.duration::time
FROM (VALUES
	('Haircuts and styling',  '01:00'),
	('Manicure and pedicure', '01:00'),
	('Facial treatment',      '01:00'),
	('Hair Coloring',         '02:00'),
	('Hair Spa',              '01:00'),
	('Keratin Treatment',     '02:30'),
	('Smoothing',             '02:00'),
	('Make Up',               '01:30'),
	('Body Treatment',        '01:30')
) AS v(name, duration)
WHERE NOT EXISTS (SELECT 1 FROM services s WHERE LOWER(s.name) = LOWER(v.name));

-- ---------- Branches ----------
INSERT INTO branch (branch_name, branch_location, opening_time, closing_time)
SELECT v.branch_name, v.branch_location, v.opening_time::time, v.closing_time::time
FROM (VALUES
	('SEA Salon Pusat',         'Jl. Sudirman No. 1, Jakarta Pusat',             '09:00', '21:00'),
	('SEA Salon Bandung',       'Jl. Braga No. 10, Bandung',                     '10:00', '20:00'),
	('SEA Salon Kemang',        'Jl. Kemang Raya No. 25, Jakarta Selatan',       '10:00', '21:00'),
	('SEA Salon Kelapa Gading', 'Jl. Boulevard Raya Blok M No. 8, Jakarta Utara', '10:00', '22:00'),
	('SEA Salon BSD',           'Jl. Pahlawan Seribu No. 3, Tangerang Selatan',  '10:00', '21:00'),
	('SEA Salon Bekasi',        'Jl. Ahmad Yani No. 12, Bekasi',                 '09:00', '20:00'),
	('SEA Salon Bogor',         'Jl. Pajajaran No. 45, Bogor',                   '09:00', '20:00'),
	('SEA Salon Surabaya',      'Jl. Raya Darmo No. 88, Surabaya',               '09:00', '21:00'),
	('SEA Salon Semarang',      'Jl. Pandanaran No. 30, Semarang',               '09:00', '20:00'),
	('SEA Salon Yogyakarta',    'Jl. Kaliurang Km 5 No. 7, Yogyakarta',          '09:00', '20:00'),
	('SEA Salon Medan',         'Jl. Gatot Subroto No. 50, Medan',               '10:00', '21:00'),
	('SEA Salon Denpasar',      'Jl. Teuku Umar No. 18, Denpasar',               '09:00', '21:00'),
	('SEA Salon Makassar',      'Jl. Pengayoman No. 10, Makassar',               '10:00', '21:00')
) AS v(branch_name, branch_location, opening_time, closing_time)
WHERE NOT EXISTS (SELECT 1 FROM branch b WHERE b.branch_name = v.branch_name);

-- ---------- Services offered per branch ----------
-- duration NULL = use the service's default duration.
INSERT INTO branch_services (branch_id, service_id, duration_per_session)
SELECT b.id, s.id, COALESCE(v.duration::time, s.duration_per_session)
FROM (VALUES
	-- Flagship: full menu
	('SEA Salon Pusat', 'Haircuts and styling', NULL),
	('SEA Salon Pusat', 'Manicure and pedicure', NULL),
	('SEA Salon Pusat', 'Facial treatment', NULL),
	('SEA Salon Pusat', 'Hair Coloring', NULL),
	('SEA Salon Pusat', 'Hair Spa', NULL),
	('SEA Salon Pusat', 'Keratin Treatment', NULL),
	('SEA Salon Pusat', 'Smoothing', NULL),
	('SEA Salon Pusat', 'Make Up', NULL),
	('SEA Salon Pusat', 'Body Treatment', NULL),

	('SEA Salon Bandung', 'Haircuts and styling', NULL),
	('SEA Salon Bandung', 'Manicure and pedicure', NULL),
	('SEA Salon Bandung', 'Hair Coloring', NULL),
	('SEA Salon Bandung', 'Hair Spa', NULL),
	('SEA Salon Bandung', 'Smoothing', NULL),

	-- Premium hair & bridal
	('SEA Salon Kemang', 'Haircuts and styling', '01:15'),
	('SEA Salon Kemang', 'Hair Coloring', '02:30'),
	('SEA Salon Kemang', 'Keratin Treatment', '03:00'),
	('SEA Salon Kemang', 'Hair Spa', NULL),
	('SEA Salon Kemang', 'Make Up', '02:00'),
	('SEA Salon Kemang', 'Facial treatment', NULL),

	('SEA Salon Kelapa Gading', 'Haircuts and styling', NULL),
	('SEA Salon Kelapa Gading', 'Manicure and pedicure', NULL),
	('SEA Salon Kelapa Gading', 'Facial treatment', NULL),
	('SEA Salon Kelapa Gading', 'Hair Coloring', NULL),
	('SEA Salon Kelapa Gading', 'Smoothing', NULL),
	('SEA Salon Kelapa Gading', 'Body Treatment', NULL),

	('SEA Salon BSD', 'Haircuts and styling', NULL),
	('SEA Salon BSD', 'Manicure and pedicure', NULL),
	('SEA Salon BSD', 'Hair Spa', NULL),
	('SEA Salon BSD', 'Keratin Treatment', NULL),
	('SEA Salon BSD', 'Make Up', NULL),

	-- Express branches: shorter sessions
	('SEA Salon Bekasi', 'Haircuts and styling', '00:45'),
	('SEA Salon Bekasi', 'Manicure and pedicure', '00:45'),
	('SEA Salon Bekasi', 'Hair Spa', '00:45'),
	('SEA Salon Bekasi', 'Smoothing', NULL),

	('SEA Salon Bogor', 'Haircuts and styling', NULL),
	('SEA Salon Bogor', 'Facial treatment', NULL),
	('SEA Salon Bogor', 'Hair Spa', NULL),
	('SEA Salon Bogor', 'Body Treatment', '02:00'),

	('SEA Salon Surabaya', 'Haircuts and styling', NULL),
	('SEA Salon Surabaya', 'Manicure and pedicure', NULL),
	('SEA Salon Surabaya', 'Facial treatment', NULL),
	('SEA Salon Surabaya', 'Hair Coloring', NULL),
	('SEA Salon Surabaya', 'Keratin Treatment', NULL),
	('SEA Salon Surabaya', 'Make Up', NULL),
	('SEA Salon Surabaya', 'Body Treatment', NULL),

	('SEA Salon Semarang', 'Haircuts and styling', NULL),
	('SEA Salon Semarang', 'Manicure and pedicure', NULL),
	('SEA Salon Semarang', 'Hair Coloring', NULL),
	('SEA Salon Semarang', 'Smoothing', NULL),

	('SEA Salon Yogyakarta', 'Haircuts and styling', NULL),
	('SEA Salon Yogyakarta', 'Facial treatment', NULL),
	('SEA Salon Yogyakarta', 'Hair Spa', NULL),
	('SEA Salon Yogyakarta', 'Make Up', NULL),
	('SEA Salon Yogyakarta', 'Body Treatment', NULL),

	('SEA Salon Medan', 'Haircuts and styling', NULL),
	('SEA Salon Medan', 'Manicure and pedicure', NULL),
	('SEA Salon Medan', 'Hair Coloring', NULL),
	('SEA Salon Medan', 'Keratin Treatment', NULL),
	('SEA Salon Medan', 'Smoothing', NULL),

	-- Spa-focused
	('SEA Salon Denpasar', 'Facial treatment', '01:30'),
	('SEA Salon Denpasar', 'Body Treatment', '02:00'),
	('SEA Salon Denpasar', 'Hair Spa', NULL),
	('SEA Salon Denpasar', 'Manicure and pedicure', NULL),
	('SEA Salon Denpasar', 'Haircuts and styling', NULL),

	('SEA Salon Makassar', 'Haircuts and styling', NULL),
	('SEA Salon Makassar', 'Manicure and pedicure', NULL),
	('SEA Salon Makassar', 'Facial treatment', NULL),
	('SEA Salon Makassar', 'Hair Coloring', NULL),
	('SEA Salon Makassar', 'Make Up', NULL)
) AS v(branch_name, service_name, duration)
JOIN branch b ON b.branch_name = v.branch_name
JOIN services s ON LOWER(s.name) = LOWER(v.service_name)
ON CONFLICT (branch_id, service_id) DO NOTHING;
