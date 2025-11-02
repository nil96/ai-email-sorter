-- Clear All Data Script
-- Run this in Supabase SQL Editor to delete all data from tables
-- This will keep the table structure but remove all data

-- Disable foreign key checks temporarily (if needed)
SET session_replication_role = replica;

-- Clear all data from tables (order matters due to foreign keys)
TRUNCATE TABLE public.emails CASCADE;
TRUNCATE TABLE public.categories CASCADE;
TRUNCATE TABLE public.connected_accounts CASCADE;

-- Re-enable foreign key checks
SET session_replication_role = DEFAULT;

-- Verify tables are empty
SELECT 'emails' as table_name, COUNT(*) as row_count FROM public.emails
UNION ALL
SELECT 'categories' as table_name, COUNT(*) as row_count FROM public.categories  
UNION ALL
SELECT 'connected_accounts' as table_name, COUNT(*) as row_count FROM public.connected_accounts;

-- Success message
SELECT 'All tables cleared successfully!' as status;