-- One row per analytics beacon (worker/index.ts). No IP and no cookies: visitor is a hash that changes every day.
CREATE TABLE events (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,     -- unix ms
  kind TEXT NOT NULL,      -- view | time | event
  path TEXT NOT NULL,
  name TEXT,               -- event: persona, note, resume, email, linkedin, github, blog, out, hire, cta
  value TEXT,              -- event detail (persona id, link path or host)
  ref TEXT,                -- view: referring host, '' for direct or internal
  src TEXT,                -- view: ?utm_source= or ?ref=
  country TEXT,
  device TEXT,             -- phone | tablet | desktop, from the viewport width
  visitor TEXT,            -- daily-rotating hash, '' when the VISITOR_SALT secret is not set
  session TEXT,            -- per tab, from sessionStorage
  pv TEXT,                 -- one page view: ties its time slices and clicks together
  ms INTEGER,              -- time: engaged milliseconds in this slice
  scroll INTEGER           -- time: deepest scroll so far, % of the page
);
CREATE INDEX events_ts ON events (ts);
