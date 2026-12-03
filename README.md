# STORYFORGE AI

STORYFORGE AI creates original fictional Reddit-style stories, turns them into narrated vertical Shorts, stores the MP4 in Cloudflare R2, and schedules the finished video through Buffer for a connected YouTube channel.

## Release 0.5.0 — Buffer + Cloudflare R2 publishing

The Python production engine from the supplied `reddit-shorts-bot` ZIP is integrated into this Next.js app.

- OpenAI writes original short fictional stories in formats such as AITA, TIFU, confession, friendship, family, workplace and everyday mystery.
- Four fictional narrator personas have different voice profiles and handles.
- OpenAI text-to-speech generates narration; word timestamps are used for captions.
- FFmpeg renders a 9:16 MP4 with a story card, captions, narration and optional licensed music.
- If no user-owned or licensed gameplay clip is present, the renderer creates an original procedural arcade-style background.
- The finished MP4 is uploaded to the configured Cloudflare R2 bucket.
- Buffer receives the public HTTPS media URL and creates a YouTube Short post in the selected channel's queue.
- Only after Buffer accepts the post does the workflow save its Buffer post ID and story information to `public/data/stories.json`.
- The Story Feed shows a Buffer queue status. Older records that have a direct YouTube video ID still show a Watch Short link.

The system does **not** claim a queued post is already published. Buffer chooses the next available posting slot according to that channel's own queue settings.

## Why Cloudflare R2 is part of the pipeline

Buffer's current API accepts a publicly accessible media URL in the post's `assets` array. It does not accept a local file path or provide a media-file upload endpoint. The file must remain reachable until Buffer fetches it for publishing. STORYFORGE therefore stores each generated MP4 in your R2 bucket and sends that public URL to Buffer.

See the official [Buffer media hosting guide](https://developers.buffer.com/guides/hosting-media.html) and [Create Video Post example](https://developers.buffer.com/examples/create-video-post.html).

## Production flow

1. At 08:00 and 20:00 Bangladesh time, GitHub Actions starts the workflow when `STORYFORGE_AUTOMATION_ENABLED=true`.
2. The workflow checks recent story history and selects a format, tone and fictional narrator.
3. OpenAI generates the script, narration and word-timed captions.
4. FFmpeg produces the vertical MP4.
5. Python uploads the file to Cloudflare R2 using its S3-compatible API.
6. STORYFORGE checks that the R2 public URL is reachable, then calls Buffer's GraphQL `createPost` mutation with the video URL and YouTube metadata.
7. Buffer adds the post to the selected YouTube channel queue. GitHub Actions then commits the Buffer post ID and story details.
8. The website reads story and queue history from the protected repository API.

You can also start a manual production run from Story Studio or Scheduler. Keep the scheduled automation disabled until a manual test has completed successfully.

## Set up the website

Configure these in **Vercel → Project → Settings → Environment Variables**:

| Variable | Purpose |
|---|---|
| `STORYFORGE_ACCESS_PASSWORD` | Password that unlocks the publishing settings. |
| `STORYFORGE_SESSION_SECRET` | Random signing secret, at least 32 characters. |
| `GITHUB_WORKFLOW_TOKEN` | Fine-grained token for the STORYFORGE repository. |

The GitHub token is used by the website to trigger the workflow and save credentials securely. Give it access only to this repository with:
- **Actions: Read and write**
- **Contents: Read-only**
- **Variables: Read-only**
- **Secrets: Read and write**

The Secrets permission is needed because the Buffer and R2 settings page encrypts credentials with the repository's public key and saves them as GitHub Actions secrets. Do not place this token in source code or send it in chat.

Redeploy Vercel after changing its environment variables.

## Connect Buffer in STORYFORGE

1. Sign in to the website and open **Buffer** in the left navigation.
2. In Buffer, open **Settings → API** and create a personal API key. See [Buffer authentication](https://developers.buffer.com/guides/authentication.html).
3. Paste the key into the password field in STORYFORGE and select **Find my YouTube channels**.
4. Choose the YouTube channel, then click **Save Buffer connection**.

The app validates the API key by reading the Buffer account and its channels. It then encrypts and saves:
- `BUFFER_API_KEY`
- `BUFFER_ORGANIZATION_ID`
- `BUFFER_CHANNEL_ID`

The key is sent to the authenticated server for validation and is not stored in browser local storage or committed to the repository. The server does not display the saved key again.

## Set up Cloudflare R2 media storage

Create an R2 bucket in Cloudflare and create an R2 API token restricted to that bucket with **Object Read & Write** permissions. Cloudflare's official [R2 S3 guide](https://developers.cloudflare.com/r2/get-started/s3/) shows where to get the Account ID, Access Key ID, Secret Access Key and S3 endpoint.

R2 buckets are private by default. Enable public access for this bucket and use either a custom domain or the Cloudflare-managed `r2.dev` URL. The `r2.dev` URL is intended for development and is rate-limited; use a custom domain for production. See [R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/).

In **STORYFORGE → Buffer → Media storage**, enter:
- Cloudflare Account ID
- R2 bucket name
- R2 S3 Access Key ID
- R2 S3 Secret Access Key
- Public base URL for that bucket (no trailing slash required)

Click **Save media storage**. The app encrypts and stores these GitHub Actions secrets:
- `R2_ACCOUNT_ID`
- `R2_BUCKET_NAME`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_PUBLIC_BASE_URL`

The generated video is publicly reachable while it remains in this bucket, because Buffer must be able to retrieve it later. Do not store private footage there. You can configure an R2 lifecycle rule to remove generated media after Buffer has published it and no longer needs the file.

## GitHub Actions secrets and variables

In **GitHub → Repository → Settings → Secrets and variables → Actions**, add this secret manually:

| Secret | Purpose |
|---|---|
| `OPENAI_API_KEY` | Story generation, text-to-speech and transcription. |

Buffer and Cloudflare R2 credentials are added through the authenticated STORYFORGE settings page. The app checks that the required secret names exist, but GitHub does not let the website read the secret values back.

Create these repository variables:

| Variable | Initial value | Purpose |
|---|---|---|
| `STORYFORGE_AUTOMATION_ENABLED` | `false` | Keeps the scheduled runs off during setup. |
| `BUFFER_YOUTUBE_PRIVACY` | `unlisted` | Use for the first test; change only after reviewing it. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Optional story and analysis model. |
| `OPENAI_TTS_MODEL` | `gpt-4o-mini-tts` | Optional narration model. |

Optional variable `BUFFER_YOUTUBE_MADE_FOR_KIDS` can be `true` or `false` only after deciding the intended audience correctly. If omitted, the field is left to Buffer/YouTube's defaults.

Legacy YouTube OAuth secrets (`YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`) are no longer required for the new Buffer-first pipeline. They are only used if you still have older direct-upload records with YouTube IDs and want to refresh those historical statistics.

## First test and activation

1. Deploy the latest `main` branch to Vercel.
2. Set the three Vercel environment variables above. Make sure the fine-grained GitHub token has the listed Secrets permission, then redeploy.
3. Add `OPENAI_API_KEY` to GitHub Actions secrets.
4. Connect Buffer and a YouTube channel in the website.
5. Create the Cloudflare R2 bucket, enable public access, and save the R2 details in the website.
6. Keep `STORYFORGE_AUTOMATION_ENABLED=false` and `BUFFER_YOUTUBE_PRIVACY=unlisted`.
7. Open Story Studio and select **Create Short & send to Buffer**. Watch the GitHub Actions run. When it succeeds, review the queued post in Buffer and inspect the unlisted YouTube Short after Buffer publishes it.
8. Once you have verified the video, captions, story, metadata and queue timing, change `BUFFER_YOUTUBE_PRIVACY=public` and set `STORYFORGE_AUTOMATION_ENABLED=true`.

The scheduled workflow runs at 08:00 and 20:00 Asia/Dhaka. Buffer uses the actual queue slots configured for the selected channel. GitHub Actions can delay scheduled starts during busy periods.

## Copyright, originality and audience safety

- Do not add popular commercial music just because it is trending. Use only music you own or are licensed to use. Without an allowed music file, the Short uses narration-only audio.
- Gameplay must be your own capture or an asset whose license allows this use. The supplied ZIP had empty gameplay/music folders, not usable clips or songs; the fallback background is generated by the project.
- Stories and usernames are fictional. The system does not scrape or republish real Reddit posts.
- Story prompts avoid graphic violence, sexual content, self-harm, dangerous instructions, hate and harassment.
- Give each video meaningfully different premises, characters, pacing and visual choices. Repetitive mass-produced videos may not qualify for monetization. Review YouTube's [channel monetization policies](https://support.google.com/youtube/answer/1311392).
- YouTube metadata marks the content as AI-generated when the Buffer API supports that metadata field.

## Analytics notes and limits

New records represent posts accepted into Buffer's queue. They do not contain a YouTube video ID until the post has actually been published and that ID is collected separately. The existing public video statistics refresh continues to support older records with `yt_id`; it is not yet a full Buffer-to-YouTube analytics sync for new posts.

The current analytics do not provide average view duration, audience retention or click-through rate. Those require a separate YouTube Analytics integration and authorization. AI recommendations are experiments based on available data, not promises of reach.

OpenAI usage, Cloudflare R2 storage/egress, Buffer plan limits, GitHub Actions and Vercel usage may incur limits or charges. Monitor each provider's dashboard. Two automated Shorts per day is not guaranteed to be unlimited or free.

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

Open http://localhost:3000. Never commit API keys, OAuth tokens, session secrets, GitHub tokens or R2 credentials.
