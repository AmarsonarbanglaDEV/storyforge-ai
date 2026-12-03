# STORYFORGE AI

STORYFORGE AI is a web-based studio for creating original Reddit-style fictional stories and publishing narrated YouTube Shorts. The existing Next.js website stays online through Vercel. GitHub Actions runs the Python media pipeline on a 12-hour schedule and commits the successful story/performance history back to this repository.

## Release 0.4.0 — ZIP-based production engine integrated

The Python production engine is based on the supplied `reddit-shorts-bot` project and has been integrated into this repository alongside the existing Next.js website.

- OpenAI writes original first-person fictional stories in formats such as AITA, TIFU, confession, friendship, family and everyday mystery.
- Four recurring fictional narrator personas have separate names, handles, voice personalities and OpenAI TTS voices.
- OpenAI text-to-speech creates the narration; word timestamps are used to produce readable timed captions.
- FFmpeg assembles a 9:16 MP4 with a title card, captions, narration and optional licensed music.
- If no gameplay file is supplied, the renderer creates an original procedural arcade-runner-style animated background. This is a generated visual, not footage from a commercial game.
- If you add your own gameplay capture or licensed clip to `assets/gameplay/`, the renderer uses one of those clips instead.
- The uploader sends the finished MP4 directly to the connected YouTube channel through the YouTube Data API.
- Successful uploads are stored in `public/data/stories.json`. The next runs refresh view/like/comment counts and ask OpenAI to summarize which formats and story patterns are performing better.
- The website's Story Feed displays the fictional stories, links to their YouTube Shorts and offers a local "pick a side" interaction. Those local votes are not represented as public YouTube votes.

The older Buffer panel remains available for manually scheduling an already-rendered video. The new automatic Python workflow uses direct YouTube OAuth upload; it does not require Buffer.

## Production flow

1. At 08:00 and 20:00 Bangladesh time, GitHub Actions starts the Python pipeline when the repository variable `STORYFORGE_AUTOMATION_ENABLED` is set to `true`.
2. The pipeline reads past story history and YouTube statistics, then selects a story format, narrator and tone.
3. OpenAI writes the original story and metadata, creates the voice track, and Whisper returns word timestamps.
4. FFmpeg renders the story card, animated game-style background, narration and timed captions into a vertical MP4.
5. The YouTube Data API uploads the MP4 with title, description, tags and synthetic-media disclosure metadata.
6. Only after a successful upload, the pipeline saves the story/video record and updated analytics to the repository.
7. The STORYFORGE website reads that private repository history through a protected server route.

The website can also start a manual workflow run from Story Studio or Scheduler. This is useful for testing before enabling the unattended schedule.

## Important: copyright and AI originality

- Do not automatically add popular commercial songs just because they are trending. A track's popularity does not give permission to reuse it. STORYFORGE uses narration-only audio unless you add a music file that you own or are licensed to use in `assets/music/`.
- Gameplay clips must be your own captures or assets whose license allows this use. No gameplay video is included in the supplied ZIP. The default procedural arcade background is made by the render script and does not copy an existing game.
- The post card is labelled as a fictional story thread. Narrator names and usernames are fictional. The system does not scrape, copy or present real Reddit posts as real submissions.
- The story prompt avoids graphic violence, sexual content, self-harm, dangerous instructions, hate and harassment. Review each public upload, especially while tuning the story format.
- Vary the premise, story structure, character motivations, narrator delivery and visual presentation. Reusing a nearly identical template for every Short can make the channel repetitive or inauthentic. YouTube's monetization rules require meaningful originality and viewer value; AI use alone does not guarantee monetization. See [YouTube channel monetization policies](https://support.google.com/youtube/answer/1311392).
- YouTube's `status.containsSyntheticMedia` property is set on uploads to disclose AI-generated/synthetic elements. See the [video resource documentation](https://developers.google.com/youtube/data/reference/rest/v3/videos).

## Required services and credentials

### 1. Vercel environment variables

Set these in **Vercel → Project → Settings → Environment Variables**:

| Variable | Purpose |
|---|---|
| `STORYFORGE_ACCESS_PASSWORD` | Private password for the STORYFORGE website. |
| `STORYFORGE_SESSION_SECRET` | Random signing secret of at least 32 characters. |
| `GITHUB_WORKFLOW_TOKEN` | Fine-grained GitHub token used by the signed-in site to trigger workflows and read story history. |

For `GITHUB_WORKFLOW_TOKEN`, restrict the token to this repository only and grant:
- **Actions: Read and write** (dispatch the production workflow and read workflow status)
- **Contents: Read-only** (read `public/data/stories.json` and `public/data/insights.json`)
- **Variables: Read-only** (read whether the automatic schedule is enabled)

Do not paste this token into chat, website source code, or a Git commit. Store it only as a Vercel environment variable.

### 2. GitHub Actions secrets

In **GitHub → Repository → Settings → Secrets and variables → Actions → Secrets**, add:

| Secret | Purpose |
|---|---|
| `OPENAI_API_KEY` | Story writing, text-to-speech and Whisper word timestamps. |
| `YT_CLIENT_ID` | Google OAuth Desktop app client ID. |
| `YT_CLIENT_SECRET` | Google OAuth Desktop app client secret. |
| `YT_REFRESH_TOKEN` | Long-lived OAuth refresh token for the YouTube channel. |

Enable **YouTube Data API v3** in the Google Cloud project associated with the OAuth client. Use these OAuth scopes when generating the refresh token:
- `https://www.googleapis.com/auth/youtube.upload`
- `https://www.googleapis.com/auth/youtube.readonly`

The first scope allows uploads; the second allows refreshing statistics for videos that this channel owns. The official [YouTube upload guide](https://developers.google.com/youtube/v3/guides/uploading_a_video) explains the OAuth upload flow.

To generate the refresh token on your own computer:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python src/get_token.py YOUR_CLIENT_ID YOUR_CLIENT_SECRET
```

Complete the Google sign-in/consent flow in the browser opened on your own computer. Copy the printed refresh token directly into the GitHub Actions secret named `YT_REFRESH_TOKEN`. Never send the token to anyone or commit it to GitHub source files.

### 3. GitHub repository variables

In **GitHub → Settings → Secrets and variables → Actions → Variables**, create:

| Variable | Initial value | Purpose |
|---|---|---|
| `STORYFORGE_AUTOMATION_ENABLED` | `false` | Keeps the 12-hour schedule off until the manual test succeeds. |
| `YT_PRIVACY` | `unlisted` | Upload visibility during testing. Change to `public` after review. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Optional story/SEO model override. |
| `OPENAI_TTS_MODEL` | `gpt-4o-mini-tts` | Optional narration model override. |

Optional variable `YT_MADE_FOR_KIDS` may be set to `true` or `false` only after deciding the intended audience correctly. If omitted, the uploader does not send that field.

## Gameplay and music assets

The ZIP contains empty `assets/gameplay/` and `assets/music/` folders; it does not contain actual clips or songs.

- Put one or more MP4, MOV or WebM clips you created or are licensed to use into `assets/gameplay/`. Keep each clip reasonably sized for GitHub storage. If the folder contains no clip, STORYFORGE creates an original procedural arcade-style animated loop.
- Put optional MP3, WAV or M4A music that you own or are licensed to use into `assets/music/`. If there is no file, the Short contains narration only.
- Do not place copyrighted game footage or commercial trending music in these folders without permission.

## Deployment and first test

1. Deploy the latest `main` branch to Vercel as a Next.js project.
2. Add the three Vercel environment variables above and redeploy.
3. Add the four GitHub Actions secrets for OpenAI and YouTube OAuth.
4. Keep `STORYFORGE_AUTOMATION_ENABLED=false` and `YT_PRIVACY=unlisted`.
5. Sign in to the STORYFORGE website. Open **Story Studio** and choose a format/narrator/tone, then click **Create & upload a Short**. Or use **Scheduler → Generate one Short now**.
6. Open GitHub Actions and monitor **STORYFORGE story-to-Short publisher**. After it succeeds, open the unlisted YouTube Short and review the story, voice, captions, video and metadata.
7. Once the manual upload is successful, set the repository variable `YT_PRIVACY=public` and set `STORYFORGE_AUTOMATION_ENABLED=true`. The scheduled workflow then runs at 08:00 and 20:00 Asia/Dhaka.

GitHub scheduled workflow start times can be delayed during busy periods. The workflow also has a manual Run workflow action in GitHub Actions.

## Website and audience engagement

- **Story Studio:** choose the post format, narrator and tone, then dispatch a production run.
- **Story Feed:** read the fictional stories, open the YouTube Short and privately select which side you support. The vote is stored only in that browser/device; it is not a YouTube comment or a shared public tally.
- **Scheduler:** see whether the web trigger and schedule are available, launch a manual test and review recent uploads.
- **Analytics:** see actual YouTube views, likes and comments, plus AI-written notes about older stories' performance.

## Analytics limits and costs

The supplied pipeline tracks public video statistics (views, likes and comments). It does not currently report average view duration, audience retention or click-through rate; those require a separate YouTube Analytics reporting authorization. The AI notes are based on the available sample and should be treated as experiments, not guarantees.

OpenAI story generation, text-to-speech and transcription consume API usage. YouTube uploads use the project's Data API quota. GitHub Actions and Vercel are subject to their respective account limits. Two Shorts every day is not an unlimited or guaranteed-free service. Monitor usage, failures and the public channel. The system cannot guarantee that every scheduled run will succeed if providers are unavailable or quota/credits are exhausted.

## Local development

Requirements: Node.js 20.9+, Python 3.12, FFmpeg and npm.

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

Never commit API keys, OAuth tokens, session secrets, GitHub tokens, refresh tokens or database credentials.
