# STORYFORGE AI

An original Reddit-style storytelling and YouTube Shorts production workspace.

**Release:** 0.1.0 — Stage 1 foundation  
**Status:** Frontend demo. AI generation, voice, rendering, database, and YouTube publishing are not connected yet.

## Configuration
- All Reddit-style story categories
- English
- Multiple fictional narrators with character dialogue
- Target cadence: every 12 hours
- Publishing only after quality checks
- Original fictional stories; never present invented stories as authentic Reddit posts

## Stack
- Next.js App Router, React, TypeScript
- Responsive dashboard with Lucide icons
- Future integrations: OpenAI, Supabase, FFmpeg, YouTube Data and Analytics APIs

## Run locally
Requirements: Node.js 20.9+ and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Windows PowerShell:
```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000.

## Stage 1 features
- Responsive dashboard and navigation
- Sample metrics clearly marked as demo data
- Recent stories with search and category filtering
- New story brief modal (local-only)
- Production pipeline and 12-hour cadence preview
- Placeholder workspaces for narrators, editor, scheduler, YouTube, analytics and settings

## Planned stages
1. Website foundation
2. Story generation, narrator profiles and dialogue scripts
3. Text-to-speech and audio assembly
4. Licensed background footage, captions and FFmpeg rendering
5. YouTube OAuth, upload queue and scheduled worker
6. Analytics, SEO experiments and feedback loop

## Safety and publishing gate
A future worker must validate originality, policy compliance, narration/caption alignment, encoding, licensed assets and metadata. Failed jobs go to review; they must never auto-publish.

Never commit API keys, OAuth secrets, or database service-role keys. See `.env.example`.
