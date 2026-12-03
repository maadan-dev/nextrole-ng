# NextRole <span style="color: #14B8A6">NG</span>

**Turn one CV into multiple job-ready applications.**  
Engineered for Nigerian Excellence. Built for graduates, professionals, and ambitious job seekers across Nigeria.

![NextRole NG Logo](client/public/logo-transparent.png)

## 🚀 Overview
NextRole NG is an AI-powered CV optimization platform designed to solve the "generic CV" problem. It tailors your existing experience to specific job descriptions—especially across Banking, Tech, and FMCG roles—ensuring you pass ATS filters and stand out to human recruiters in the Nigerian corporate market.

## ✨ Core Features
- **Multi-Format CV Extraction**: Upload a **PDF**, **DOCX**, or paste plain text. Native Go extractors validate document readability and recover embedded LinkedIn/GitHub hyperlinks (including standard OOXML `word/_rels/document.xml.rels` relationships).
- **Groq-Powered AI Pipeline**: Deterministic (`temperature: 0.0`), context-aware two-stage analysis and rewriting powered by **Groq** (`openai/gpt-oss-120b` by default), with context-aware retry backoff and graceful Phase 2 degradation.
- **Nigerian HR Standards**: Tailored logic for NYSC positioning, local institution mapping, role-specific modules, and corporate certification alignment (ICAN, ACCA, etc.).
- **Modern Results Dashboard**: Sidebar-driven analysis view covering **Overview**, **APR Bullet Rewrites** (**Action + Project + Result**), **Risk Audit**, and **Apply** (live CV preview and downloadable ATS-friendly PDF via `@react-pdf/renderer`).
- **Saved Results & Email Delivery**: Persist analysis reports to shareable links (`/results/:token`) with optional email delivery via Resend.
- **Shareable Score Cards**: Generate shareable result links (`/share/:id`) with dynamic Open Graph preview images for WhatsApp, LinkedIn, X/Twitter, and more.
- **Usage Credits, Referrals & Waitlist**: Browser-UUID credit tracking, referral bonuses, and built-in waitlist capture backed by Supabase.
- **Admin Dashboard**: Protected `/admin` console for managing users, granting credits, inspecting live server logs, and viewing analytics.

## 🛠️ Tech Stack
- **Frontend**: React 19, Vite 8, TypeScript, Tailwind CSS, React Router 7, `@react-pdf/renderer`, Sentry.
- **Backend**: Go (`net/http` standard library), modularized across `process.go`, `analyzer.go`, `groq.go`, `extract.go`, `role_modules.go`, `results.go`, `share.go`, `usage.go`, and `admin.go`.
- **AI Engine**: Groq API (`openai/gpt-oss-120b`, configurable via `GROQ_MODEL`).
- **Database & Integrations**: Supabase (usage limits, caching, saved results, shares, waitlist), Resend (optional transactional email).
- **Icons & Typography**: Lucide React (`lucide-react`) & Plus Jakarta Sans.

## 📁 Project Structure
```text
nextrole-ng/
├── .github/workflows/
│   └── go-ci.yml           # GitHub Actions CI (gofmt, tests, race detector, vet, coverage)
├── client/                 # React 19 + Vite + TypeScript frontend
│   ├── public/             # Static assets, fonts, favicons, OG image
│   ├── src/
│   │   ├── components/     # Dashboard tabs, CV preview/PDF renderer, modals
│   │   ├── hooks/          # Usage limit hook
│   │   ├── pages/          # Landing, Tool, Results, Share, Admin, FAQ, Privacy, Terms
│   │   └── utils/          # Referral utilities
│   └── vercel.json         # SPA & social crawler rewrites for Vercel
└── server/                 # Modular Go net/http backend
    ├── main.go             # Entrypoint, HTTP routes, graceful shutdown
    ├── process.go          # CV upload/processing orchestration & caching
    ├── analyzer.go         # AI analysis, scoring & executive summary logic
    ├── groq.go             # Groq API client & retry logic
    ├── extract.go          # Native PDF & DOCX text/link extraction
    ├── role_modules.go     # Industry & role-specific evaluation modules
    ├── results.go          # Saved results persistence & Resend email delivery
    ├── share.go            # Shareable score links & dynamic OG image generator
    ├── usage.go            # Credit tracking, referrals & waitlist endpoints
    ├── admin.go            # Authenticated admin API & analytics
    ├── models.go           # Shared request/response structs
    ├── utils.go            # CORS, Supabase helpers & logging utilities
    ├── *_test.go           # Offline Go unit, handler, rendering & concurrency tests (~88% coverage)
    └── render.yaml         # Render deployment blueprint
```

## 🔧 Local Development

### Prerequisites
- Node.js 18+
- Go 1.26+ (see `server/go.mod`)
- [Groq API Key](https://console.groq.com/)
- [Supabase](https://supabase.com/) project (for usage tracking, caching, saved results, and share links)

### 1. Setup Backend
```bash
cd server
cp .env.example .env
# Edit .env with your GROQ_API_KEY, SUPABASE_*, and ADMIN_KEY
go run .
```

#### Backend Environment Variables
| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes | API key from Groq Console |
| `GROQ_MODEL` | No | Groq model ID (defaults to `openai/gpt-oss-120b`) |
| `SUPABASE_URL` | Recommended | Supabase project URL |
| `SUPABASE_KEY` | Recommended | Supabase anon key |
| `SUPABASE_SERVICE_KEY` | Recommended | Supabase service role key (preferred for server writes) |
| `ADMIN_KEY` | No | Password for `/admin` dashboard endpoints |
| `RESEND_API_KEY` | No | Resend API key for emailing saved result links |
| `RESEND_FROM_EMAIL` | No | Sender address for Resend emails |
| `PORT` | No | Server port (defaults to `8080`) |
| `ALLOWED_ORIGIN` | No | Production CORS origin (localhost ports are allowed in dev) |
| `FRONTEND_URL` | No | Base frontend URL used for generated links |
| `API_BASE_URL` | No | Public backend URL used for dynamic share images |

### 2. Setup Frontend
```bash
cd client
npm install
cp .env.example .env
# Edit .env if your backend URL/port differs from http://localhost:8080
npm run dev
```

## 🧪 Testing & CI
The Go backend includes an offline automated test suite built purely with Go's standard `testing` and `net/http/httptest` packages (~88% package statement coverage across extraction, Groq client/retry, two-stage `analyzeCV`, `/process` SSE & caching, usage/waitlist, saved results, share/OG rendering, and admin auth/endpoints). No external API calls or credentials are required.

```bash
cd server
gofmt -l .
go vet ./...
go test -count=1 ./...
```

- **GitHub Actions CI** (`.github/workflows/go-ci.yml`): Automatically runs `gofmt`, `go test -count=1 ./...`, `CGO_ENABLED=1 go test -race -count=1 ./...`, `go vet ./...`, and coverage reporting on every push and pull request.

## 🌐 Deployment
- **Frontend**: Deployed on **Vercel** (`client/vercel.json` handles SPA routing and forwards social crawler requests for `/share/:id` to the backend OG handler).
- **Backend**: Configured for **Render** via `server/render.yaml` (or deployable to Railway, Fly.io, or any Go-compatible host).

## 🔒 Security & Privacy
- **CORS Whitelisting**: Restricted to trusted origins in production, with automatic dynamic `localhost` support during local development.
- **Admin & Rate-Limit Protection**: Constant-time password verification, 24h session tokens, and mutex-protected atomic rate limiting for both admin login lockouts (5 attempts/hr/IP) and saved-results throttling (3 saves/hr/user).
- **Privacy-First**: No user accounts required. Uploaded CV files are parsed in memory and are not permanently stored; only anonymized usage records, optional user-saved results, and temporary share links are persisted.

---
© 2026 NextRole NG. Built with ❤️ for the Nigerian workforce.
