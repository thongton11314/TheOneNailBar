-- Taps on the booking and phone links, counted by cloudflare/worker.js.
-- `day` is the salon's local date, `kind` is 'book' or 'call'.
CREATE TABLE IF NOT EXISTS taps (
  day TEXT NOT NULL,
  page TEXT NOT NULL,
  kind TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, page, kind)
) WITHOUT ROWID;
