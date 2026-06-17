-- ==============================================================================
-- Supabase Setup Script for Arkoo CRM
-- ==============================================================================
-- INSTRUCTIONS:
-- 1. Open your Supabase project: https://lbvltsahxiavgvnzgqon.supabase.co
-- 2. Go to the SQL Editor and run this script.
-- 3. To restrict access to arkooprebuildai@gmail.com only, go to:
--    Authentication -> Configuration -> Disable "Allow new users to sign up"
--    (You will need to manually create the user in Auth -> Users via the dashboard first,
--     or allow signup temporarily, sign up, then disable it.)
-- ==============================================================================

-- 1. Enable Row Level Security (RLS) on all tables
ALTER TABLE IF EXISTS "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "leads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "quotations" ENABLE ROW LEVEL SECURITY;

-- 2. Create a function to automatically create a profile in our public "users" table
-- when a new user is created in Supabase's built-in auth.users table.
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, role, status)
  VALUES (new.id, new.email, 'admin', 'active');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Create a trigger to call the function on new user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 4. Create RLS Policies
-- Since we are starting with a single admin system, we will allow any authenticated user
-- to perform all operations. In the future, we can add "owner_id" checks or role checks here.

-- Users Table Policies
CREATE POLICY "Allow authenticated users to read users" 
ON "users" FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to update users" 
ON "users" FOR UPDATE USING (auth.role() = 'authenticated');

-- Leads Table Policies
CREATE POLICY "Allow authenticated users to read leads" 
ON "leads" FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to insert leads" 
ON "leads" FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to update leads" 
ON "leads" FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to delete leads" 
ON "leads" FOR DELETE USING (auth.role() = 'authenticated');

-- Customers Table Policies
CREATE POLICY "Allow authenticated users to read customers" 
ON "customers" FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to insert customers" 
ON "customers" FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to update customers" 
ON "customers" FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to delete customers" 
ON "customers" FOR DELETE USING (auth.role() = 'authenticated');

-- Projects Table Policies
CREATE POLICY "Allow authenticated users to read projects" 
ON "projects" FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to insert projects" 
ON "projects" FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to update projects" 
ON "projects" FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to delete projects" 
ON "projects" FOR DELETE USING (auth.role() = 'authenticated');

-- Quotations Table Policies
CREATE POLICY "Allow authenticated users to read quotations" 
ON "quotations" FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to insert quotations" 
ON "quotations" FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to update quotations" 
ON "quotations" FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow authenticated users to delete quotations" 
ON "quotations" FOR DELETE USING (auth.role() = 'authenticated');
