# NextRole <span style="color: #14B8A6">NG</span>

**Turn one CV into multiple job-ready applications.**  
Engineered for Nigerian Excellence. Built for graduates, professionals, and ambitious job seekers across Nigeria.

![NextRole NG Logo](client/public/favicon.svg)

## 🚀 Overview
NextRole NG is a high-precision career tool designed to solve the "generic CV" problem. It uses advanced AI to tailor your existing experience to specific job descriptions, ensuring you hit the right keywords and satisfy both ATS filters and human recruiters in the Nigerian corporate sector.

## ✨ Core Features
- **Precise AI Extraction**: No more manual data entry. Upload your PDF or paste your text, and our dual-phase AI pipeline (Gemini 2.0 Flash) extracts your core achievements and skills.
- **Nigerian HR Standards**: Tailored logic for NYSC positioning, corporate certification alignment (ICAN, ACCA, etc.), and local institution mapping.
- **APR Framework Optimization**: Rewrites your bullet points using the **Action + Project + Result** framework for maximum professional impact.
- **Premium Dark Mode UI**: A sleek, centered multi-step experience designed for focus and modern aesthetics.
- **Waitlist & Growth**: Integrated Tally.so waitlist for early access to premium features.

## 🛠️ Tech Stack
- **Frontend**: React 18, Vite, TypeScript, Vanilla CSS (with premium dark-mode tokens).
- **Backend**: Go (Golang), Fiber/Net-Http, context-aware AI pipeline.
- **AI Engine**: Groq (Llama 3.3 Versatile / SpecDec ultra-fast dual-phase extraction & rewriting architecture).
- **Icons**: Material Symbols (Sharp/Outlined).
- **Fonts**: Public Sans & Inter.

## 🔧 Local Development

### Prerequisites
- Node.js 18+
- Go 1.21+
- [Groq API Key](https://console.groq.com/)

### 1. Setup Backend
```bash
cd server
cp .env.example .env
# Edit .env and add your GROQ_API_KEY
go run main.go
```

### 2. Setup Frontend
```bash
cd client
npm install
cp .env.example .env
# Edit .env if your backend port is different
npm run dev
```

## 🌐 Deployment
- **Frontend**: Optimized for Vercel (includes `vercel.json` for SPA routing).
- **Backend**: Can be deployed to Railway, Render, or any Go-supported platform.

## 🔒 Security & Privacy
- **CORS Whitelisting**: Restricted to trusted origins in production.
- **Privacy-First**: CV data is processed in-memory and is never stored on our servers or used for model training.

---
© 2026 NextRole NG. Built with ❤️ for the Nigerian workforce.