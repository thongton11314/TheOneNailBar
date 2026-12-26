-- What visitors do, as daily totals, counted by cloudflare/worker.js.
-- `day` is the salon's local date.

-- Taps by page. `kind` is 'book', 'call', 'map' and so on (TAPS in worker.js).
CREATE TABLE IF NOT EXISTS taps (
  day TEXT NOT NULL,
  page TEXT NOT NULL,
  kind TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, page, kind)
) WITHOUT ROWID;

-- Everything else: visits by what brought them ('from'), hour, device and
-- estimated city, page views, the services, photos and questions people open
-- (COUNTS in worker.js), how soon pages show ('fast', 'fair', 'slow'), pages that
-- didn't open ('failed'), and whether visits stay or leave quickly ('visit').
CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, kind, item)
) WITHOUT ROWID;
