<div align="center">

<img src="public/brand/mascot.png" alt="Dukaan Saathi mascot" width="140" />

# Dukaan Saathi

**Speak the bill. The shop’s books update themselves.**

A voice-first purchase, stock and supplier-dues assistant for Indian small shopkeepers, in Hindi, Hinglish and English.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)

</div>

---

**Live app:** https://dukaansaathiproject-nine.vercel.app

## Contents

[Problem](#the-problem) · [Features](#features) · [Architecture](#architecture) · [Workflows](#core-workflows) · [Security](#security) · [Data model](#data-model) · [API](#api-reference) · [Setup](#getting-started) · [Deployment](#deployment) · [Testing](#testing) · [Limitations](#known-limitations)

## The problem

Kirana and hardware shop owners often track supplier bills, stock and udhaar in notebooks or from memory. Dukaan Saathi turns a spoken or typed sentence into a draft entry. The owner reviews it, and once confirmed, stock, dues, payments and the movement log update together.

## Features

### Daily entry
- **Voice and text input** in Hindi, Hinglish or English.
- **Draft, then confirm.** AI proposes an entry, and missing values become questions.
- **Purchases, supplier payments and new suppliers** can all be captured by sentence.
- **Shop memory** learns each shop’s own names for products and suppliers.

### Stock and money
- Live quantities, opening stock, manual adjustments and a movement history.
- Low-stock and payment-due alerts that can be done, ignored or snoozed.
- Cash, UPI and bank payments, including partial payments.
- Purchase reversal that keeps the original record.
- Ledger calendar of purchases, payments and due dates.

### Suppliers hub
- Contacts with payment terms, lead time, rating and favourites.
- Per-supplier ledger and analytics.
- Quote requests, competing bids, substitute products and awarding.

### Accounts and app
- Email sign-up, login, password reset and account deletion.
- Installable mobile-first web app, help center, privacy and terms pages.
- Pilot insights screen showing how often AI drafts are accepted or rejected.

## Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / installed web app"]
        UI[React screens]
        REC[WAV recorder]
    end
    subgraph Server["Next.js server"]
        PX[proxy.ts<br/>session refresh]
        API[Route handlers]
        SEC[Security layer]
        AI[AI and parsing]
        ERP[erpService]
    end
    UI --> PX
    REC --> PX
    PX --> API
    API --> SEC
    API --> AI
    API --> ERP
    SEC --> SB[(Supabase Auth)]
    SEC --> TS[Cloudflare Turnstile]
    AI --> GM[Google Gemini]
    AI --> GQ[Groq]
    ERP -->|DATABASE_URL set| PG[(PostgreSQL via Prisma)]
    ERP -->|otherwise| DEMO[(Demo store)]
```

The home page is rendered on the server: it reads the session, shows the login screen to visitors, and loads the shop snapshot for signed-in users.

## Core workflows

### Voice bill to saved purchase

```mermaid
sequenceDiagram
    actor O as Shop owner
    participant A as App
    participant T as /api/ai/transcribe
    participant P as /api/ai/parse
    participant C as /api/purchases
    participant D as Database
    O->>A: Speaks the bill
    A->>T: Audio clip
    T-->>A: Transcript
    A->>P: Text
    P->>D: Load suppliers, products, aliases
    P-->>A: Draft and open questions
    O->>A: Reviews, edits, confirms
    A->>C: Confirmed purchase
    C->>D: One transaction: stock, dues, payment, log
    D-->>A: Updated records
```

### AI failover

```mermaid
flowchart LR
    subgraph Voice
        V1[gemini-3.5-transcribe] -->|fails| V2[gemini-3.5-flash-lite] -->|fails| V3[Groq whisper-large-v3-turbo]
    end
    subgraph Text
        P1[gemini-3.5-flash-lite] -->|fails| P2[Groq llama-3.3-70b] -->|fails| P3[Local Hinglish parser]
    end
```

Providers without an API key are skipped. Text parsing works with no AI key. Server transcription needs at least one.

### Purchase lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: parsed or typed
    Draft --> Discarded: rejected
    Draft --> CONFIRMED: owner confirms
    CONFIRMED --> REVERSED: owner reverses
    Discarded --> [*]
    REVERSED --> [*]
```

## Security

### Sign-up and login

```mermaid
sequenceDiagram
    actor U as User
    participant A as App
    participant S as Auth API
    participant SB as Supabase
    U->>A: Email, password, human check
    A->>S: POST /api/auth/signup
    S->>S: Origin, validation, rate limit
    S->>SB: signUp with captcha token
    alt Email confirmation required
        SB-->>U: Confirmation email
        U->>S: GET /auth/callback
        S->>SB: Verify link
    end
    S->>S: Create the user's first shop
    S-->>A: HttpOnly session cookie
```

### How a data-changing request is checked

```mermaid
flowchart LR
    R[Request] --> O{Allowed origin?}
    O -->|No| X1[403]
    O -->|Yes| U{Signed in?}
    U -->|No| X2[401]
    U -->|Yes| L{Within rate limit?}
    L -->|No| X3[429]
    L -->|Yes| V{Valid input?}
    V -->|No| X4[400]
    V -->|Yes| T{Owns the shop?}
    T -->|No| X5[Refused]
    T -->|Yes| OK[Run action]
```

This is the general pattern; the order of checks varies slightly by route, and ownership is enforced in the database path.

Other protections:

- Sessions live in HttpOnly, SameSite cookies, marked Secure in production.
- Row Level Security policies in `prisma/supabase_rls.sql` guard direct Supabase access.
- Audio uploads are limited to 10 MB and checked by file signature.
- Card and Aadhaar-like numbers, PINs and emails are redacted from text before AI parsing.
- Security events are written to an audit log.
- Errors return safe messages, and standard security headers are set. The Content Security Policy is report-only for now.

## Data model

```mermaid
erDiagram
    Business ||--o{ Product : stocks
    Business ||--o{ Supplier : buys_from
    Business ||--o{ Purchase : records
    Business ||--o{ Alert : raises
    Business ||--o{ ShopAlias : remembers
    Business ||--o{ QuoteRequest : opens
    Business ||--o{ PilotMetricEvent : measures
    Supplier ||--o{ Purchase : supplies
    Supplier ||--o{ SupplierPayment : receives
    Supplier ||--o{ QuoteBid : submits
    Purchase ||--|{ PurchaseItem : contains
    Purchase ||--o{ SupplierPayment : settled_by
    Purchase ||--o{ InventoryMovement : causes
    Product ||--o{ PurchaseItem : listed_in
    Product ||--o{ InventoryMovement : tracks
    Product ||--o{ QuoteRequest : requested_in
    QuoteRequest ||--o{ QuoteBid : collects
```

`RateLimitBucket` and `SecurityAuditLog` are standalone tables. See `prisma/schema.prisma` for all fields.

## API reference

All routes below except the auth routes require a signed-in user.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/signup`, `/login`, `/logout` | Account access |
| POST | `/api/auth/forgot-password`, `/reset-password` | Password recovery |
| GET | `/api/auth/session` | Current session |
| GET, POST | `/api/snapshot` | Load shop data, switch shop |
| POST | `/api/onboarding` | Set up a shop |
| GET, POST | `/api/ai/transcribe` | Check voice availability, transcribe |
| POST | `/api/ai/parse` | Turn text into a draft |
| POST | `/api/purchases` | Confirm a purchase |
| POST | `/api/purchases/[id]/reverse` | Reverse a purchase |
| POST | `/api/payments` | Record a supplier payment |
| POST | `/api/inventory` | Adjust stock |
| POST, PATCH | `/api/suppliers`, `/api/suppliers/[id]` | Add and edit suppliers |
| POST | `/api/rfqs` | Create quotes, add bids, award |
| POST | `/api/alerts/[id]` | Act on an alert |
| POST, DELETE | `/api/aliases`, `/api/aliases/[id]` | Manage shop memory |
| POST | `/api/pilot/reject` | Log a rejected draft |
| DELETE | `/api/account` | Delete the account and its shops |

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, Motion, Lucide |
| Backend | Next.js Route Handlers, Zod 4 |
| Data | Prisma 7, PostgreSQL (Supabase) |
| Auth and abuse protection | Supabase Auth, Cloudflare Turnstile |
| AI | Google Gemini, Groq |
| Testing | Vitest |

## Project structure

```text
src/
├── proxy.ts            # Refreshes the auth session
├── app/
│   ├── api/            # Route handlers
│   ├── auth/callback/  # Email link verification
│   └── ...             # Home, auth and legal pages
├── components/         # Screens; suppliers/ holds the hub
└── lib/
    ├── ai/             # Parsing, fallback, redaction
    ├── auth/           # Client and server auth helpers
    ├── db/             # Prisma client
    ├── erp/            # Transactions, calculations, memory
    ├── security/       # Guards, limits, schemas, audit log
    ├── store/          # Demo data store
    └── supabase/       # Server clients
prisma/                 # Schema, seed, RLS policies
tests/                  # ERP and security tests
```

## Getting started

You need Node.js 22 or newer, npm, and a Supabase project. Login now requires Supabase, including for local development.

```bash
git clone https://github.com/Harsh-Tripathi-SGN/Dukaan_Saathi_Project.git
cd Dukaan_Saathi_Project
npm install
```

Create `.env.local`. This is the smallest setup, with shop data kept in the local demo store:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
DUKAAN_DEMO_MODE=true
```

Then run `npm run dev` and open http://localhost:3000.

### Environment variables

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Login (required) |
| `SUPABASE_SERVICE_ROLE_KEY` | Account deletion. Server only |
| `DATABASE_URL` | Saving data to PostgreSQL |
| `DIRECT_URL` | Prisma commands |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | AI transcription and parsing |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Human verification |
| `NEXT_PUBLIC_APP_URL` | Your deployed address, used for origin checks and email links |
| `DUKAAN_DEMO_MODE` | `true` uses demo data outside production |

### Database setup

Remove `DUKAAN_DEMO_MODE` and set `DATABASE_URL`. The Prisma CLI and seed script do not read `.env.local`, so export the value in your shell:

```bash
export DIRECT_URL="postgresql://..."
npx prisma db push
npx tsx prisma/seed.ts   # optional; seeds a demo-owned shop
```

Then run `prisma/supabase_rls.sql` in the Supabase SQL editor. Seeded data belongs to a demo user, so your own account will not see it.

## Deployment

1. Import the repository into Vercel.
2. Add the environment variables, including `DATABASE_URL` and `NEXT_PUBLIC_APP_URL`.
3. Push the schema and run the RLS script.
4. In Supabase, add `https://your-domain/auth/callback` to the allowed redirect URLs.
5. If you use Turnstile, enable captcha protection in Supabase Auth with the same secret.

## Testing

| Command | Action |
|---|---|
| `npx vitest run` | Run all tests |
| `npm run lint` | Lint |
| `npm run build` | Production build |
| `npm start` | Serve the build |

Tests cover purchase and reversal, partial payments, shop memory, redaction, suppliers and quotes, origin blocking, input validation, audio checks and rate limiting.

## Known limitations

- Voice recordings reach the AI provider before any redaction. Don’t speak sensitive details.
- Without `DATABASE_URL`, data goes to a shared demo store. Don’t use that for real shops.
- The database connection encrypts traffic but does not verify the server certificate.
- No end-to-end or API route integration tests, and no CI yet.

## Author

**[Harsh Tripathi](https://github.com/Harsh-Tripathi-SGN)**
