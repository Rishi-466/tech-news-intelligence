CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS sources (
    id            serial PRIMARY KEY,
    name          text NOT NULL,
    url           text NOT NULL UNIQUE,
    kind          text NOT NULL CHECK (kind IN ('news', 'official')),
    lang          text NOT NULL,
    etag          text,
    last_modified text,
    next_poll_at  timestamptz NOT NULL DEFAULT now(),  -- 'infinity' = left out (403)
    last_ok_at    timestamptz,
    last_status   int,
    last_error    text,
    fail_count    int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stories (
    id            bigserial PRIMARY KEY,
    created_at    timestamptz NOT NULL DEFAULT now(),
    needs_summary boolean NOT NULL DEFAULT true
);

-- Title and a short feed description only. No article body, no images.
CREATE TABLE IF NOT EXISTS articles (
    id            bigserial PRIMARY KEY,
    source_id     int NOT NULL REFERENCES sources(id),
    story_id      bigint NOT NULL REFERENCES stories(id),
    url           text NOT NULL,
    url_hash      text NOT NULL UNIQUE,
    title         text NOT NULL,
    description   text NOT NULL,
    lang          text NOT NULL,
    pub_at        timestamptz,
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    simhash       bigint NOT NULL,
    embedding     vector(384) NOT NULL
);
CREATE INDEX IF NOT EXISTS articles_story ON articles (story_id);
CREATE INDEX IF NOT EXISTS articles_seen ON articles (first_seen_at);

-- Our own words, one row per story and language. headline IS NULL means the model output
-- failed a check: the page then shows "summary pending" (en) or the English text (hi, te).
CREATE TABLE IF NOT EXISTS story_texts (
    story_id     bigint NOT NULL REFERENCES stories(id),
    lang         text NOT NULL,
    headline     text,
    explanation  text,
    model        text NOT NULL,
    fail_reason  text,
    first_published_at timestamptz NOT NULL DEFAULT now(),  -- never updated: used to measure latency
    published_at timestamptz NOT NULL DEFAULT now(),        -- updated when the text changes
    PRIMARY KEY (story_id, lang)
);
