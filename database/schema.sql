-- EventVerse database design (MySQL 8)
-- Normalised to 3NF. The app currently keeps this data in browser localStorage;
-- this schema is the planned backend database for the same data.
--
-- Run:  mysql -u root -p < database/schema.sql

DROP DATABASE IF EXISTS eventverse;
CREATE DATABASE eventverse;
USE eventverse;

-- ---------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------

CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,              -- only a salted hash, never the password
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE events (
  event_id     INT AUTO_INCREMENT PRIMARY KEY,
  organizer_id INT          NOT NULL,
  title        VARCHAR(150) NOT NULL,
  category     VARCHAR(50)  NOT NULL,
  city         VARCHAR(50)  NOT NULL,
  venue        VARCHAR(150) NOT NULL,
  event_date   DATETIME     NOT NULL,
  price        DECIMAL(8,2) NOT NULL CHECK (price >= 0),
  total_seats  INT          NOT NULL CHECK (total_seats > 0),
  FOREIGN KEY (organizer_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE bookings (
  booking_id INT AUTO_INCREMENT PRIMARY KEY,
  pass_code  CHAR(14)     NOT NULL UNIQUE,          -- e.g. EV-7K3M-9QX2-T
  user_id    INT          NOT NULL,
  event_id   INT          NOT NULL,
  amount     DECIMAL(8,2) NOT NULL CHECK (amount >= 0),
  booked_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)  REFERENCES users(user_id),
  FOREIGN KEY (event_id) REFERENCES events(event_id)
);

CREATE TABLE booking_seats (
  event_id   INT        NOT NULL,
  seat_no    VARCHAR(5) NOT NULL,                   -- e.g. A1, B4
  booking_id INT        NOT NULL,
  PRIMARY KEY (event_id, seat_no),                  -- a seat can be sold only once
  FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
  FOREIGN KEY (event_id)   REFERENCES events(event_id)
);

CREATE TABLE check_ins (
  booking_id    INT PRIMARY KEY,                    -- one check-in per pass
  checked_in_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
);

CREATE TABLE wishlist (
  user_id  INT NOT NULL,
  event_id INT NOT NULL,
  PRIMARY KEY (user_id, event_id),
  FOREIGN KEY (user_id)  REFERENCES users(user_id)  ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
);

CREATE INDEX idx_events_city_date ON events (city, event_date);
CREATE INDEX idx_bookings_user    ON bookings (user_id);

-- ---------------------------------------------------------------
-- 2. Sample data: 10 users, 27 events, 12 bookings
--    Events 1-22 are the demo events of the app; 23-27 are hosted by the demo account.
-- ---------------------------------------------------------------

INSERT INTO users (name, email, password_hash) VALUES
  ('EventVerse Team', 'team@eventverse.in',  'pbkdf2$sample-hash-01'),
  ('Demo User',       'demo@eventverse.in',  'pbkdf2$sample-hash-02'),
  ('Aarav Mehta',     'aarav@example.com',   'pbkdf2$sample-hash-03'),
  ('Simran Kaur',     'simran@example.com',  'pbkdf2$sample-hash-04'),
  ('Riya Sharma',     'riya@example.com',    'pbkdf2$sample-hash-05'),
  ('Kabir Singh',     'kabir@example.com',   'pbkdf2$sample-hash-06'),
  ('Ananya Gupta',    'ananya@example.com',  'pbkdf2$sample-hash-07'),
  ('Rohan Verma',     'rohan@example.com',   'pbkdf2$sample-hash-08'),
  ('Priya Nair',      'priya@example.com',   'pbkdf2$sample-hash-09'),
  ('Arjun Bansal',    'arjun@example.com',   'pbkdf2$sample-hash-10');

INSERT INTO events (organizer_id, title, category, city, venue, event_date, price, total_seats) VALUES
  (1, 'Neon Nights Festival',          'Music',      'Chandigarh', 'City Open Air Arena',            '2026-12-12 18:30:00', 499.00, 48),
  (1, 'Indie Beats Live',              'Music',      'Tricity',    'Riverside Amphitheatre',         '2027-01-10 19:00:00', 299.00, 48),
  (1, 'Comedy Under The Stars',        'Comedy',     'Chandigarh', 'Sector 17 Plaza',                '2026-12-16 20:00:00', 399.00, 48),
  (1, 'Laugh Riot Night',              'Comedy',     'Panchkula',  'Town Hall Panchkula',            '2027-01-14 19:30:00', 349.00, 48),
  (1, 'Tricity Sports Carnival',       'Sports',     'Mohali',     'Mohali Sports Complex',          '2026-12-20 09:00:00', 199.00, 48),
  (1, 'Chandigarh Football Cup',       'Sports',     'Chandigarh', 'Sector 42 Sports Stadium',       '2027-01-18 16:00:00', 249.00, 48),
  (1, 'Chandigarh Food Festival',      'Food',       'Chandigarh', 'Sector 35 Grounds',              '2026-12-24 17:00:00', 299.00, 48),
  (1, 'Street Food Fiesta',            'Food',       'Mohali',     'Phase 8 Food Street',            '2027-01-22 16:30:00', 199.00, 48),
  (1, 'FutureTech Hackathon',          'Technology', 'Panchkula',  'IT Park Panchkula',              '2026-12-28 09:00:00', 299.00, 48),
  (1, 'AI & Innovation Summit',        'Technology', 'Tricity',    'Chitkara Innovation Campus',     '2027-01-26 10:00:00',   0.00, 48),
  (1, 'Tricity Campus Connect',        'College',    'Tricity',    'Panjab University Campus',       '2027-01-02 10:00:00',   0.00, 48),
  (1, 'College Fest Carnival',         'College',    'Panchkula',  'Government College Panchkula',   '2027-02-01 11:00:00', 149.00, 48),
  (1, 'Creative Design Workshop',      'Workshops',  'Mohali',     'Mohali Innovation Hub',          '2027-01-06 11:00:00', 349.00, 48),
  (1, 'Public Speaking Masterclass',   'Workshops',  'Chandigarh', 'Chandigarh Learning Centre',     '2027-02-06 14:00:00', 199.00, 48),
  (1, 'Tricity Gaming Arena',          'Gaming',     'Panchkula',  'Panchkula Indoor Arena',         '2027-01-10 12:00:00', 599.00, 48),
  (1, 'Campus Esports Championship',   'Gaming',     'Mohali',     'Mohali Esports Centre',          '2027-02-12 13:00:00', 399.00, 48),
  (1, 'Punjab Heritage Utsav',         'Cultural',   'Panchkula',  'Heritage Ground',                '2026-12-18 17:30:00', 249.00, 48),
  (1, 'Tricity Folk & Arts Festival',  'Cultural',   'Tricity',    'Open Hand Cultural Centre',      '2027-01-16 18:00:00', 199.00, 48),
  (1, 'Festival of Indian Traditions', 'Cultural',   'Chandigarh', 'Sector 17 Cultural Plaza',       '2027-02-20 17:00:00', 299.00, 48),
  (1, 'FutureTech Summit',             'Education',  'Tricity',    'Chitkara University Auditorium', '2027-01-03 10:00:00',   0.00, 48),
  (1, 'AI Career & Skills Conference', 'Education',  'Mohali',     'Mohali Knowledge Centre',        '2027-01-30 10:30:00', 199.00, 48),
  (1, 'Youth Leadership Workshop',     'Education',  'Chandigarh', 'Chitkara Seminar Hall',          '2027-02-15 11:00:00',   0.00, 48),
  (2, 'EventVerse Demo Night',         'Music',      'Chandigarh', 'Sector 17 Plaza',                '2027-01-16 19:00:00', 499.00, 48),
  (2, 'Tricity Startup Meetup',        'Technology', 'Mohali',     'IT City Hub',                    '2027-01-23 11:00:00',   0.00, 40),
  (2, 'Sukhna Sunrise Run',            'Sports',     'Chandigarh', 'Sukhna Lake',                    '2027-02-07 06:00:00', 299.00, 100),
  (2, 'Panchkula Food Carnival',       'Food',       'Panchkula',  'Cactus Garden Grounds',          '2027-02-14 17:00:00', 149.00, 80),
  (2, 'Rock Garden Photo Walk',        'Workshops',  'Chandigarh', 'Rock Garden',                    '2027-02-21 08:00:00', 249.00, 30);

INSERT INTO bookings (pass_code, user_id, event_id, amount) VALUES
  ('EV-DM0D-8HJW-0', 3, 23,  998.00),
  ('EV-DM0E-2NPZ-F', 4, 25,  299.00),
  ('EV-4KP2-7XQM-3', 5, 23,  499.00),
  ('EV-9RT6-2HBN-7', 6,  3, 1197.00),
  ('EV-H3M8-5ZQW-K', 7, 15,  599.00),
  ('EV-2BWX-8NC4-P', 8,  6,  498.00),
  ('EV-7QJD-3MRT-5', 9,  7,  299.00),
  ('EV-K8V2-6PDF-Q', 10, 2,  598.00),
  ('EV-5NHQ-9KTR-2', 3, 12,  149.00),
  ('EV-W4JC-1GXB-8', 4,  4,  698.00),
  ('EV-M6RP-4DVZ-6', 5, 10,    0.00),
  ('EV-3TYK-7QHN-A', 6, 24,    0.00);

INSERT INTO booking_seats (event_id, seat_no, booking_id) VALUES
  (23, 'A1', 1), (23, 'A2', 1),
  (25, 'C5', 2),
  (23, 'A5', 3),
  (3,  'B1', 4), (3,  'B2', 4), (3, 'B3', 4),
  (15, 'D4', 5),
  (6,  'A1', 6), (6,  'A2', 6),
  (7,  'C1', 7),
  (2,  'B6', 8), (2,  'B7', 8),
  (12, 'E1', 9),
  (4,  'A3', 10), (4, 'A4', 10),
  (10, 'F1', 11),
  (24, 'B2', 12);

INSERT INTO check_ins (booking_id) VALUES (3);

INSERT INTO wishlist (user_id, event_id) VALUES (3, 7), (3, 15), (4, 23), (5, 2), (7, 19), (8, 10);

-- ---------------------------------------------------------------
-- 3. Booking inside a transaction
--    The pass and all its seats are saved together, or not at all.
-- ---------------------------------------------------------------

START TRANSACTION;
INSERT INTO bookings (pass_code, user_id, event_id, amount)
VALUES ('EV-7K3M-9QX2-T', 4, 23, 998.00);
SET @bid = LAST_INSERT_ID();                        -- id of the booking just made
INSERT INTO booking_seats (event_id, seat_no, booking_id)
VALUES (23, 'B1', @bid), (23, 'B2', @bid);
COMMIT;
-- If any seat were already sold, the INSERT fails on the primary key
-- and the application runs ROLLBACK, so no half-made booking is left.

-- ---------------------------------------------------------------
-- 4. Useful queries
-- ---------------------------------------------------------------

-- Upcoming events in Chandigarh
SELECT title, venue, event_date, price
FROM events
WHERE city = 'Chandigarh' AND event_date > NOW()
ORDER BY event_date;

-- Seats left for each event
SELECT e.title, e.total_seats - COUNT(s.seat_no) AS seats_left
FROM events e
LEFT JOIN booking_seats s ON s.event_id = e.event_id
GROUP BY e.event_id, e.title, e.total_seats;

-- Organizer analytics: bookings, seats and revenue per event
SELECT e.title,
       COUNT(b.booking_id)         AS bookings,
       (SELECT COUNT(*) FROM booking_seats s
         WHERE s.event_id = e.event_id) AS seats_sold,
       COALESCE(SUM(b.amount), 0)  AS revenue
FROM events e
LEFT JOIN bookings b ON b.event_id = e.event_id
WHERE e.organizer_id = 2
GROUP BY e.event_id, e.title;

-- Guest list with check-in status
SELECT u.name, b.pass_code,
       CASE WHEN c.booking_id IS NULL THEN 'Not arrived' ELSE 'Checked in' END AS status
FROM bookings b
JOIN users u          ON u.user_id = b.user_id
LEFT JOIN check_ins c ON c.booking_id = b.booking_id
WHERE b.event_id = 23;

-- Most popular category by seats sold
SELECT e.category, COUNT(*) AS seats_sold
FROM booking_seats s
JOIN events e ON e.event_id = s.event_id
GROUP BY e.category
ORDER BY seats_sold DESC
LIMIT 1;

-- A user's wishlist
SELECT e.title, e.city, e.event_date
FROM wishlist w
JOIN events e ON e.event_id = w.event_id
WHERE w.user_id = 3;

-- Gate check-in (scanning the same pass again fails on the primary key)
INSERT INTO check_ins (booking_id)
SELECT booking_id FROM bookings WHERE pass_code = 'EV-7K3M-9QX2-T';
