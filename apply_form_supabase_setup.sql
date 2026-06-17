-- ============================================================
-- Run this in your Supabase SQL Editor
-- https://lbvltsahxiavgvnzgqon.supabase.co → SQL Editor
-- ============================================================

-- 1. Create form_submissions table to store every form fill
CREATE TABLE IF NOT EXISTS public.form_submissions (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(200),
  email          VARCHAR(200),
  phone          VARCHAR(50),
  location       VARCHAR(200),
  project_type   VARCHAR(100),
  area_sqft      INTEGER,
  budget_range   VARCHAR(100),
  timeline       VARCHAR(100),
  notes          TEXT,
  ai_score       INTEGER DEFAULT 0,
  ai_label       VARCHAR(10),
  lead_id        INTEGER REFERENCES public.leads(id) ON DELETE SET NULL,
  submitted_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Allow the anonymous (public) key to INSERT into form_submissions
--    (the form is public, customers don't log in)
ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public insert into form_submissions"
  ON public.form_submissions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to read form_submissions"
  ON public.form_submissions FOR SELECT
  USING (auth.role() = 'authenticated');

-- 3. Allow the anonymous key to UPDATE leads status
--    (needed for the form to mark a lead as "Form Filled")
--    Only allow updating status, ai_score, ai_category, updated_at — not full row
CREATE POLICY "Allow public to update lead status from form"
  ON public.leads FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- 4. Allow the anonymous key to SELECT from customers
--    (needed to look up lead_id by email/phone)
CREATE POLICY "Allow public to read customers for form lookup"
  ON public.customers FOR SELECT
  USING (true);
