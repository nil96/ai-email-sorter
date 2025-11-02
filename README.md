# AI Email Sorter

An intelligent email management application that uses AI to automatically categorize and summarize your Gmail emails.

## Features

- 🔐 Google OAuth authentication with Gmail access
- 🤖 AI-powered email categorization using OpenAI
- 📧 Automatic email summarization
- 🗂️ Custom category management
- 📦 Bulk email operations (delete, unsubscribe)
- 🔄 Real-time email processing
- 🗃️ Archive processed emails in Gmail

## Tech Stack

- **Frontend**: Next.js 14 + TypeScript + Tailwind CSS
- **Database**: Supabase PostgreSQL + pgvector
- **Authentication**: Supabase Auth with Google OAuth
- **AI**: OpenAI GPT-4 + Embeddings
- **Email**: Gmail API
- **Deployment**: Vercel

## Quick Start

1. Follow setup instructions in `SETUP.md`
2. Install dependencies: `npm install`
3. Update environment variables in `.env.local`
4. Run development server: `npm run dev`
5. Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   └── emails/          # Email API endpoints
│   ├── auth/                # Authentication pages
│   ├── dashboard/           # Main dashboard
│   └── login/               # Login page
├── lib/
│   ├── gmail.ts             # Gmail API client
│   ├── supabase.ts          # Supabase client
│   └── supabase-server.ts   # Server-side Supabase
└── components/              # React components (to be built)
```

## Development Status

✅ **Step 1 Complete**: Foundation + OAuth + Supabase + Gmail API
- Next.js project with TypeScript
- Supabase database with vector support
- Google OAuth with Gmail scopes
- Gmail API integration
- Basic dashboard and email fetching

🔄 **Next Steps**:
- Step 2: AI Integration + Complete UI
- Step 3: Email Processing Pipeline + Bulk Actions  
- Step 4: Deployment + Final Testing

## License

MIT
