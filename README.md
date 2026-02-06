# PM Assistant - SaaS Application

Voice-to-BRD-to-PRD workflow for product managers with AI-powered document generation and codebase analysis.

## Features

- **Voice Recording**: Record discovery sessions with clients
- **Auto-Transcription**: Whisper-powered transcription (Groq FREE or OpenAI)
- **BRD Generation**: AI-generated Business Requirement Documents
- **PRD Generation**: Technical PRDs with actual codebase context
- **GitHub Integration**: Analyze repos for existing patterns and features
- **Secure Storage**: Encrypted API keys with AES-256-GCM

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Auth**: Supabase Auth (GitHub OAuth + Email/Password)
- **Database**: Supabase PostgreSQL
- **ORM**: Prisma
- **Styling**: Tailwind CSS
- **Deployment**: Vercel

## Setup

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note your Project URL and API keys from Settings > API

### 2. Run Database Migration

Copy the contents of `supabase/schema.sql` and run it in the Supabase SQL Editor.

### 3. Enable GitHub OAuth (Optional)

1. Go to Authentication > Providers in Supabase Dashboard
2. Enable GitHub and follow the setup instructions

### 4. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Database (from Supabase Dashboard > Settings > Database)
DATABASE_URL=postgresql://...
DIRECT_URL=postgresql://...

# Encryption (generate: openssl rand -hex 32)
ENCRYPTION_KEY=your-64-character-hex-string
```

### 5. Install Dependencies & Run

```bash
npm install
npx prisma generate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 6. Configure API Keys (In-App)

After signing up, go to Settings and configure:
- **Claude API Key**: For BRD/PRD generation
- **Whisper API Key**: For transcription (Groq is FREE)
- **GitHub Token**: For codebase analysis (optional)

## Deployment to Vercel

1. Push to GitHub
2. Import to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

## Project Structure

```
app/
├── src/
│   ├── app/
│   │   ├── (auth)/          # Login/signup pages
│   │   ├── (dashboard)/     # Protected pages
│   │   │   ├── record/      # Voice recording
│   │   │   ├── sessions/    # Past sessions
│   │   │   ├── brds/        # BRD list + generation
│   │   │   ├── prds/        # PRD list + generation
│   │   │   ├── upload/      # Upload BRD workflow
│   │   │   └── settings/    # API key configuration
│   │   ├── api/             # API routes
│   │   └── auth/callback/   # OAuth callback
│   ├── components/          # React components
│   └── lib/                 # Utilities
├── prisma/                  # Database schema
└── supabase/               # SQL migrations
```

## API Routes

| Route | Method | Description |
|-------|--------|-------------|
| `/api/auth/callback` | GET | OAuth callback handler |
| `/api/transcribe` | POST | Whisper transcription |
| `/api/sessions` | GET/POST | Session CRUD |
| `/api/brds` | GET | List BRDs |
| `/api/brds/generate` | POST | Generate BRD from transcript |
| `/api/brds/upload` | POST | Upload existing BRD |
| `/api/prds` | GET | List PRDs |
| `/api/prds/generate` | POST | Generate PRD with code context |
| `/api/github/repos` | GET | List user's repos |
| `/api/github/suggest` | POST | AI-suggest relevant repos |
| `/api/github/analyze-repo` | POST | Fetch code for PRD context |
| `/api/settings/*` | GET/POST | API key management |

## Security

- API keys are encrypted with AES-256-GCM before storage
- Row Level Security (RLS) ensures users only access their own data
- All API calls are authenticated via Supabase JWT

## License

MIT
