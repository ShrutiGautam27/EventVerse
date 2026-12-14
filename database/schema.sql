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
-- 2. Sample data
-- ---------------------------------------------------------------

INSERT INTO users (name, email, password_hash) VALUES
  ('Demo Organizer', 'organizer@eventverse.in', 'pbkdf2$sample-hash-1'),
  ('Aarav Mehta',    'aarav@example.com',       'pbkdf2$sample-hash-2'),
  ('Simran Kaur',    'simran@example.com',      'pbkdf2$sample-hash-3');

INSERT INTO events (organizer_id, title, category, city, venue, event_date, price, total_seats) VALUES
  (1, 'EventVerse Demo Night',    'Music',      'Chandigarh', 'Sector 17 Plaza',      '2027-01-16 19:00:00', 499.00, 60),
  (1, 'Tricity Startup Meetup',   'Business',   'Mohali',     'IT City Hub',          '2027-01-23 11:00:00',   0.00, 40),
  (1, 'Sukhna Sunrise Run',       'Sports',     'Chandigarh', 'Sukhna Lake',          '2027-02-07 06:00:00', 299.00, 100),
  (1, 'Panchkula Food Carnival',  'Food',       'Panchkula',  'Cactus Garden Grounds','2027-02-14 17:00:00', 149.00, 80);

INSERT INTO bookings (pass_code, user_id, event_id, amount) VALUES
  ('EV-DM0D-8HJW-0', 2, 1, 998.00),
  ('EV-DM0E-2NPZ-F', 3, 3, 299.00);

INSERT INTO booking_seats (event_id, seat_no, booking_id) VALUES
  (1, 'A1', 1), (1, 'A2', 1),
  (3, 'C5', 2);

INSERT INTO check_ins (booking_id) VALUES (2);

INSERT INTO wishlist (user_id, event_id) VALUES (2, 2), (2, 4), (3, 1);

-- ---------------------------------------------------------------
-- 3. Booking inside a transaction
--    The pass and all its seats are saved together, or not at all.
-- ---------------------------------------------------------------

START TRANSACTION;
INSERT INTO bookings (pass_code, user_id, event_id, amount)
VALUES ('EV-7K3M-9QX2-T', 3, 1, 998.00);
SET @bid = LAST_INSERT_ID();                        -- id of the booking just made
INSERT INTO booking_seats (event_id, seat_no, booking_id)
VALUES (1, 'B1', @bid), (1, 'B2', @bid);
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
WHERE e.organizer_id = 1
GROUP BY e.event_id, e.title;

-- Guest list with check-in status
SELECT u.name, b.pass_code,
       CASE WHEN c.booking_id IS NULL THEN 'Not arrived' ELSE 'Checked in' END AS status
FROM bookings b
JOIN users u          ON u.user_id = b.user_id
LEFT JOIN check_ins c ON c.booking_id = b.booking_id
WHERE b.event_id = 1;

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
WHERE w.user_id = 2;

-- Gate check-in (scanning the same pass again fails on the primary key)
INSERT INTO check_ins (booking_id)
SELECT booking_id FROM bookings WHERE pass_code = 'EV-7K3M-9QX2-T';
