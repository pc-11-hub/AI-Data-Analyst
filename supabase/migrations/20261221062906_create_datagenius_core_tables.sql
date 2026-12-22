/*
# DataGenius AI - core tables

1. New Tables
- `datasets` — one uploaded file per row.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to authenticated user, FK to auth.users)
  - `name` (text, display name of the dataset)
  - `filename` (text, original file name)
  - `row_count` (integer, number of data rows)
  - `column_count` (integer, number of columns)
  - `columns` (jsonb, array of { name, type })
  - `data` (jsonb, array of row objects, capped client-side)
  - `created_at` (timestamptz)
- `analyses` — a computed statistical analysis snapshot for a dataset.
  - `id` (uuid), `dataset_id` (uuid FK), `user_id` (uuid), `summary` (jsonb), `created_at`
- `chat_messages` — AI chatbot conversation per dataset.
  - `id` (uuid), `dataset_id` (uuid FK), `user_id` (uuid), `role` (text: user|assistant), `content` (text), `created_at`
- `insights` — AI-generated insight cards per dataset.
  - `id` (uuid), `dataset_id` (uuid FK), `user_id` (uuid), `items` (jsonb array), `created_at`
- `reports` — generated analytical reports per dataset.
  - `id` (uuid), `dataset_id` (uuid FK), `user_id` (uuid), `title` (text), `content` (jsonb), `created_at`

2. Security
- RLS enabled on all five tables.
- Grants: SELECT/INSERT/UPDATE/DELETE to `authenticated` only (app requires sign-in).
- Owner-scoped policies: every operation checks `auth.uid() = user_id`, scoped `TO authenticated`.
- Owner column defaults to `auth.uid()` so client inserts that omit it still satisfy the WITH CHECK.

3. Notes
- Deleting a dataset cascades to its analyses, chat messages, insights and reports.
- Indexes on `user_id` / `dataset_id` for fast per-user queries.
*/

CREATE TABLE IF NOT EXISTS datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  filename text NOT NULL,
  row_count integer NOT NULL DEFAULT 0,
  column_count integer NOT NULL DEFAULT 0,
  columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  data jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id uuid NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL DEFAULT 'Analysis Report',
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_datasets_user ON datasets(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_dataset ON analyses(dataset_id);
CREATE INDEX IF NOT EXISTS idx_chat_dataset ON chat_messages(dataset_id);
CREATE INDEX IF NOT EXISTS idx_insights_dataset ON insights(dataset_id);
CREATE INDEX IF NOT EXISTS idx_reports_dataset ON reports(dataset_id);

ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON datasets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON analyses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON chat_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON insights TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON reports TO authenticated;

DROP POLICY IF EXISTS "select_own_datasets" ON datasets;
DROP POLICY IF EXISTS "insert_own_datasets" ON datasets;
DROP POLICY IF EXISTS "update_own_datasets" ON datasets;
DROP POLICY IF EXISTS "delete_own_datasets" ON datasets;
DROP POLICY IF EXISTS "select_own_analyses" ON analyses;
DROP POLICY IF EXISTS "insert_own_analyses" ON analyses;
DROP POLICY IF EXISTS "delete_own_analyses" ON analyses;
DROP POLICY IF EXISTS "select_own_chat" ON chat_messages;
DROP POLICY IF EXISTS "insert_own_chat" ON chat_messages;
DROP POLICY IF EXISTS "delete_own_chat" ON chat_messages;
DROP POLICY IF EXISTS "select_own_insights" ON insights;
DROP POLICY IF EXISTS "insert_own_insights" ON insights;
DROP POLICY IF EXISTS "delete_own_insights" ON insights;
DROP POLICY IF EXISTS "select_own_reports" ON reports;
DROP POLICY IF EXISTS "insert_own_reports" ON reports;
DROP POLICY IF EXISTS "delete_own_reports" ON reports;

CREATE POLICY "select_own_datasets" ON datasets FOR SELECT
TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_datasets" ON datasets FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update_own_datasets" ON datasets FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_datasets" ON datasets FOR DELETE
TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "select_own_analyses" ON analyses FOR SELECT
TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_analyses" ON analyses FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_analyses" ON analyses FOR DELETE
TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "select_own_chat" ON chat_messages FOR SELECT
TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_chat" ON chat_messages FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_chat" ON chat_messages FOR DELETE
TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "select_own_insights" ON insights FOR SELECT
TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_insights" ON insights FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_insights" ON insights FOR DELETE
TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "select_own_reports" ON reports FOR SELECT
TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_reports" ON reports FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_reports" ON reports FOR DELETE
TO authenticated USING (auth.uid() = user_id);
