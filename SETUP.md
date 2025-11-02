# AI Email Sorter Setup Instructions

## Step 1: Supabase Setup

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Go to Settings > API to get your project URL and anon key
3. Go to SQL Editor and run the contents of `supabase-schema.sql`
4. Go to Authentication > Providers and enable Google OAuth:
   - Add your Google Client ID and Secret (from step 2)
   - Set the redirect URL to: `https://your-project-ref.supabase.co/auth/v1/callback`

## Step 2: Google Cloud Console Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or select existing one
3. Enable Gmail API:
   - Go to APIs & Services > Library
   - Search for "Gmail API" and enable it
4. Create OAuth 2.0 credentials:
   - Go to APIs & Services > Credentials
   - Click "Create Credentials" > "OAuth 2.0 Client IDs"
   - Application type: Web application
   - Authorized origins: `http://localhost:3000`, `https://your-supabase-project.supabase.co`
   - Authorized redirect URIs: `https://your-supabase-project.supabase.co/auth/v1/callback`
5. Copy the Client ID and Client Secret

## Step 3: OpenAI Setup

1. Go to [OpenAI Platform](https://platform.openai.com)
2. Create an API key
3. Copy the API key

## Step 4: Environment Variables

Update `.env.local` with your actual values:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
OPENAI_API_KEY=your-openai-api-key
```

## Step 5: Run the Application

```bash
npm run dev
```

Navigate to `http://localhost:3000`

## Testing Step 1

After setup, you should be able to:
1. ✅ Sign in with Google
2. ✅ See your email in the dashboard
3. ✅ Click "Test Gmail Connection" to fetch emails
4. ✅ See fetched emails stored in Supabase database

## Troubleshooting

### Google OAuth Issues
- Make sure redirect URLs match exactly
- Check that Gmail API is enabled
- Verify scopes include Gmail access

### Supabase Issues  
- Check that schema was created successfully
- Verify RLS policies are active
- Check API keys are correct

### Gmail API Issues
- Check access token is being passed correctly
- Verify Gmail scopes in OAuth flow
- Check rate limits (quota)