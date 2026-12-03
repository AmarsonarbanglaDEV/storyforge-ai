# STORYFORGE AI

An online workspace for creating original Reddit-style stories and producing YouTube Shorts.

**Release:** 0.2.0 — Stage 1 foundation + Buffer publishing integration  
**Current state:** The dashboard and secure Buffer connection/scheduling endpoints are implemented. Story generation, voice production, video rendering, permanent media storage, and automatic content creation are still future stages.

## Current capabilities
- Responsive dashboard for any modern browser.
- Secure server-side Buffer API connection.
- Lists YouTube channels connected to your Buffer account.
- Sends an existing, finished video file to Buffer as a YouTube Short.
- Adds a Short to the Buffer queue or schedules it for a chosen time.
- Supports title, description, privacy, category, and made-for-kids selection.
- Uses a private app password and signed HTTP-only session cookie to protect publishing actions.
- Buffer API key is read only by server routes and is never sent to the browser.

## Online deployment

This is a Next.js server application, not a GitHub Pages static site. Deploy the repository to a host that supports Next.js server routes (for example, Vercel):

1. Import `AmarsonarbanglaDEV/storyforge-ai` from GitHub into your hosting provider.
2. Keep the detected framework as **Next.js** and deploy the `main` branch.
3. Add the environment variables below in the hosting provider's project settings.
4. Redeploy after saving the variables.
5. Open the deployed URL, choose **YouTube**, and unlock the Buffer controls with your STORYFORGE access password.

### Required production environment variables

| Variable | Purpose |
|---|---|
| `BUFFER_API_KEY` | Personal Buffer API key. Create it in Buffer → Settings → API. |
| `STORYFORGE_ACCESS_PASSWORD` | A strong private password for the STORYFORGE publishing dashboard. |
| `STORYFORGE_SESSION_SECRET` | A random secret of at least 32 characters used to sign the secure session cookie. |

Generate a session secret with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Do not paste these values into source files, GitHub commits, screenshots, or chat messages. Add them only to the hosting provider's encrypted environment-variable settings. The `.env.example` file contains blank placeholders only.

## Connect Buffer

1. In Buffer, open **Settings → API** and create a personal API key.
2. Add it to the deployment as `BUFFER_API_KEY`.
3. Ensure your YouTube channel is connected in Buffer.
4. Open STORYFORGE AI → **YouTube** → sign in with your STORYFORGE access password.
5. Refresh the connection panel and select your YouTube channel.

Buffer's API accepts video media by public HTTPS file URL, not by uploading the file bytes to Buffer. The URL must point directly to an accessible video file and remain available until the scheduled post publishes. STORYFORGE currently accepts direct HTTPS links ending in `.mp4`, `.mov`, or `.webm`.

## Important current limitation

The Buffer integration can schedule an already-rendered video; it does **not** generate a story, create narration, render a video, or host the video file yet. Those are separate upcoming stages. Do not expect automatic video creation or hands-free posting every 12 hours until the generation, rendering, storage, and background scheduling stages are implemented and tested.

Buffer and YouTube account limits and publishing eligibility still apply. Check Buffer's queue after scheduling. The integration uses automatic publishing for YouTube and sends AI-generated disclosure metadata.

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

## Planned stages
1. Website foundation — complete.
2. Buffer API connection and YouTube Shorts scheduling — implemented; requires hosting secrets and a publicly reachable video URL.
3. Story generation, narrator profiles, and dialogue scripts.
4. Text-to-speech and audio assembly.
5. Licensed background footage, captions, and cloud video rendering.
6. Persistent job database, storage, scheduled worker, and quality gates.
7. Analytics, SEO experiments, and performance feedback.

## Safety and publishing gate

Before automatic publishing is enabled, every generated video must pass originality, platform-policy, narration/caption alignment, encoding, licensed-asset, metadata, and channel-eligibility checks. Failed jobs must be held for review and must never be silently auto-published.

Never commit API keys, OAuth secrets, session secrets, or database service-role keys.
