import { bufferGraphQL, getBufferChannels } from "@/lib/buffer";
import { getJob, updateJob, type StoryJob } from "@/lib/redis";

const shotstackVersion = () => process.env.SHOTSTACK_ENV === "stage" ? "stage" : "v1";
const shotstackBase = () => "https://api.shotstack.io/edit/" + shotstackVersion();

function shotstackKey() {
  const key = process.env.SHOTSTACK_API_KEY;
  if (!key) throw new Error("Video rendering is not configured. Add SHOTSTACK_API_KEY in Vercel.");
  return key;
}

async function shotstackRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(shotstackBase() + path, {
    ...init,
    headers: {
      "x-api-key": shotstackKey(),
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers || {})
    },
    cache: "no-store"
  });
  const payload = await response.json() as { success?: boolean; message?: string; response?: T; error?: string };
  if (!response.ok || payload.success === false) throw new Error(payload.message || payload.error || "Shotstack video service failed with HTTP " + response.status + ".");
  return (payload.response ?? payload) as T;
}

export async function startShortRender(jobId: string) {
  const job = await getJob(jobId);
  if (!job) throw new Error("The story was not found.");
  if (job.status !== "draft" && job.status !== "failed") throw new Error("This story has already entered production.");

  const publicUrl = process.env.STORYFORGE_PUBLIC_URL;
  const webhookSecret = process.env.SHOTSTACK_WEBHOOK_SECRET;
  if (!publicUrl || !webhookSecret || webhookSecret.length < 32) {
    throw new Error("Add STORYFORGE_PUBLIC_URL and a SHOTSTACK_WEBHOOK_SECRET of at least 32 characters in Vercel.");
  }

  const base = new URL(publicUrl);
  if (base.protocol !== "https:") throw new Error("STORYFORGE_PUBLIC_URL must use HTTPS.");
  const callback = new URL("/api/production/callback", base);
  callback.searchParams.set("jobId", job.id);
  callback.searchParams.set("token", webhookSecret);

  const gameplayUrl = process.env.STORYFORGE_GAMEPLAY_VIDEO_URL;
  const musicUrl = process.env.STORYFORGE_MUSIC_URL;
  const videoPrompt = "A seamless vertical screen recording of an original fictional mobile endless-runner arcade game. A small abstract geometric avatar runs forward through a colorful neon obstacle course with floating platforms, glowing gates, gentle ramps and collectible light orbs. Smooth satisfying gameplay motion, polished original indie-game art direction, camera follows from behind, continuous forward movement, no words, no logos, no brands, no recognizable commercial-game characters, no weapons, no real people. Designed as reusable background gameplay for a story video.";
  const videoModel = process.env.SHOTSTACK_VIDEO_MODEL || "seedance-2.0-text-to-video";

  const videoClips = [0, 15, 30].map((start) => ({
    asset: gameplayUrl
      ? { type: "video", src: gameplayUrl, transcode: true, volume: 0 }
      : {
          type: "video",
          prompt: videoPrompt,
          model: videoModel,
          options: { aspectRatio: "9:16", resolution: "480p", generateAudio: false }
        },
    start,
    length: 15,
    fit: "crop",
    volume: 0
  }));

  const tracks: Record<string, unknown>[] = [
    { clips: videoClips },
    {
      clips: [{
        asset: {
          type: "audio",
          prompt: job.story.voiceover,
          model: "polly-neural",
          options: { voice: job.story.narrator.voice, language: "en-US" }
        },
        start: 0,
        length: "end",
        alias: "narration",
        volume: 1
      }]
    },
    {
      clips: [{
        asset: {
          type: "rich-caption",
          src: "alias://narration",
          font: { family: "Roboto", size: 58, weight: "800", color: "#ffffff" },
          stroke: { width: 3, color: "#101010", opacity: 0.95 },
          shadow: { offsetX: 1, offsetY: 3, blur: 6, color: "#000000", opacity: 0.7 },
          background: { color: "#101010", opacity: 0.35, borderRadius: 10, wrap: true, padding: 12 },
          align: { horizontal: "center", vertical: "middle" },
          animation: { style: "highlight", direction: "up" }
        },
        start: 0,
        length: "end"
      }]
    },
    {
      clips: [
        {
          asset: {
            type: "rich-text",
            text: job.story.title,
            font: { family: "Roboto", size: 52, weight: "800", color: "#ffffff" },
            stroke: { width: 3, color: "#111111", opacity: 0.9 },
            shadow: { offsetY: 3, blur: 8, color: "#000000", opacity: 0.75 },
            background: { color: "#111111", opacity: 0.55, borderRadius: 18, wrap: true, padding: 18 },
            align: { horizontal: "center", vertical: "middle" }
          },
          start: 0,
          length: 3,
          position: "top"
        },
        {
          asset: {
            type: "rich-text",
            text: job.story.narrator.handle + "  ·  AI fictional story",
            font: { family: "Roboto", size: 28, weight: "700", color: "#ffffff" },
            shadow: { offsetY: 2, blur: 5, color: "#000000", opacity: 0.8 },
            align: { horizontal: "center", vertical: "middle" }
          },
          start: 3,
          length: "end",
          position: "top"
        }
      ]
    }
  ];

  if (musicUrl) {
    const parsedMusicUrl = new URL(musicUrl);
    if (parsedMusicUrl.protocol !== "https:" || !/\.(mp3|wav|m4a|aac)$/i.test(parsedMusicUrl.pathname)) {
      throw new Error("STORYFORGE_MUSIC_URL must be a public HTTPS audio file. Only use music you own or have permission to use.");
    }
    tracks.push({
      clips: [{
        asset: {
          type: "audio",
          src: parsedMusicUrl.toString(),
          effect: "fadeInFadeOut",
          volume: 0.16,
          duck: { under: "alias://narration", volume: 0.08 }
        },
        start: 0,
        length: "end"
      }]
    });
  }

  const render = await shotstackRequest<{ id?: string }>(
    "/render",
    {
      method: "POST",
      body: JSON.stringify({
        timeline: { background: "#070b16", tracks },
        output: { format: "mp4", size: { width: 1080, height: 1920 }, fps: 30, quality: "high" },
        callback: callback.toString()
      })
    }
  );
  const renderId = render.id;
  if (!renderId) throw new Error("Shotstack did not return a render ID.");
  await updateJob(job.id, { status: "rendering", renderId, error: undefined });
  return renderId;
}

export async function getShotstackRender(renderId: string) {
  return shotstackRequest<{
    id?: string;
    status?: string;
    url?: string;
    error?: string;
    response?: { url?: string; status?: string; error?: string };
  }>("/render/" + encodeURIComponent(renderId), { method: "GET", headers: {} });
}

export async function queueShortInBuffer(job: StoryJob, videoUrl: string) {
  const channels = await getBufferChannels();
  const configuredChannelId = process.env.BUFFER_YOUTUBE_CHANNEL_ID;
  const youtubeChannels = channels.filter((channel) => channel.service.toLowerCase() === "youtube" && !channel.isDisconnected);
  const channel = configuredChannelId
    ? youtubeChannels.find((item) => item.id === configuredChannelId)
    : youtubeChannels[0];
  if (!channel) throw new Error("No available YouTube channel was found in Buffer. Set BUFFER_YOUTUBE_CHANNEL_ID if your account has multiple channels.");
  if (channel.isQueuePaused) throw new Error("The selected Buffer YouTube channel has its queue paused.");

  const data = await bufferGraphQL<{
    createPost: {
      __typename: string;
      post?: { id: string; dueAt?: string; status?: string };
      message?: string;
    };
  }>(`
    mutation StoryforgeAutoQueue($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id dueAt status } }
        ... on MutationError { message }
      }
    }
  `, {
    input: {
      aiAssisted: true,
      text: job.story.description,
      channelId: channel.id,
      schedulingType: "automatic",
      mode: "customScheduled",
      dueAt: new Date(Date.now() + 3 * 60 * 1000).toISOString(),
      assets: [{ video: { url: videoUrl } }],
      metadata: {
        youtube: {
          title: job.story.title,
          type: "short",
          categoryId: "24",
          privacy: "public",
          madeForKids: false,
          isAiGenerated: true,
          notifySubscribers: true
        }
      }
    }
  });

  if (data.createPost.__typename !== "PostActionSuccess" || !data.createPost.post) {
    throw new Error(data.createPost.message || "Buffer rejected the generated Short.");
  }
  return { post: data.createPost.post, channel: channel.name };
}

export async function handleRenderCallback(jobId: string, renderId: string) {
  const job = await getJob(jobId);
  if (!job) throw new Error("The render callback refers to an unknown story.");
  if (job.status === "queued" && job.bufferPostId) return { alreadyQueued: true };
  if (!job.renderId || job.renderId !== renderId) throw new Error("The render ID does not match this story job.");

  const render = await getShotstackRender(renderId);
  const status = render.status || render.response?.status || "";
  if (status === "failed" || status === "error") {
    const reason = render.error || render.response?.error || "Shotstack could not render this Short.";
    await updateJob(job.id, { status: "failed", error: reason });
    throw new Error(reason);
  }
  if (status !== "done" && status !== "completed") return { stillRendering: true, status };

  const videoUrl = render.url || render.response?.url;
  if (!videoUrl || !videoUrl.startsWith("https://")) throw new Error("Shotstack finished without a public HTTPS video URL.");
  const result = await queueShortInBuffer(job, videoUrl);
  await updateJob(job.id, {
    status: "queued",
    videoUrl,
    bufferPostId: result.post.id,
    error: undefined
  });
  return { queued: true, postId: result.post.id, channel: result.channel, videoUrl };
}
