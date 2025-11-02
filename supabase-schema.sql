-- AI Email Sorter - Simple Schema Setup
-- Run this entire script at once in Supabase SQL Editor

-- SECTION 1: DROP ALL (Clean slate)
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;

-- SECTION 2: ENABLE EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- SECTION 3: CREATE TABLES

-- Connected Gmail Accounts Table (Multi-account support)
CREATE TABLE public.connected_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  display_name VARCHAR(255),
  provider_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMP,
  is_primary BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  -- Allow multiple email accounts per user and same email across different users
  CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- Email Categories Table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  color VARCHAR(7) DEFAULT '#3B82F6',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(user_id, name),
  CHECK (length(name) >= 1 AND length(name) <= 100),
  CHECK (color ~ '^#[0-9A-Fa-f]{6}$')
);

-- Emails Table (references connected_accounts)
CREATE TABLE public.emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.connected_accounts(id) ON DELETE CASCADE,
  
  gmail_id VARCHAR(255) UNIQUE NOT NULL,
  message_id VARCHAR(255),
  thread_id VARCHAR(255),
  
  subject TEXT,
  sender VARCHAR(255),
  recipient VARCHAR(255),
  content TEXT,
  html_content TEXT,
  
  ai_summary JSONB,
  ai_categorization JSONB,
  embedding VECTOR(1536),
  
  processed_at TIMESTAMP,
  archived_at TIMESTAMP,
  is_archived BOOLEAN DEFAULT FALSE,
  
  email_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  CHECK (length(subject) <= 2000),
  CHECK (length(sender) <= 500),
  CHECK (length(content) <= 50000)
);

-- Email Categories Junction Table (Many-to-Many)
CREATE TABLE public.email_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id UUID REFERENCES public.emails(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(email_id, category_id)
);

-- SECTION 4: CREATE INDEXES
CREATE UNIQUE INDEX idx_one_primary_account ON public.connected_accounts (user_id) WHERE is_primary = true;
CREATE INDEX idx_connected_accounts_user_id ON public.connected_accounts(user_id);
CREATE INDEX idx_connected_accounts_email ON public.connected_accounts(email);
CREATE INDEX idx_categories_user_id ON public.categories(user_id);
CREATE INDEX idx_emails_user_id ON public.emails(user_id);
CREATE INDEX idx_emails_account_id ON public.emails(account_id);
CREATE INDEX idx_emails_gmail_id ON public.emails(gmail_id);
CREATE INDEX idx_email_categories_email_id ON public.email_categories(email_id);
CREATE INDEX idx_email_categories_category_id ON public.email_categories(category_id);

-- SECTION 7: CREATE FUNCTIONS
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- SECTION 8: CREATE TRIGGERS
CREATE TRIGGER update_connected_accounts_updated_at 
  BEFORE UPDATE ON public.connected_accounts 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_categories_updated_at 
  BEFORE UPDATE ON public.categories 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_emails_updated_at 
  BEFORE UPDATE ON public.emails 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();