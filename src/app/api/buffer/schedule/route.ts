import { NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { bufferGraphQL, getBufferChannels } from "@/lib/buffer";

export const runtime = "nodejs";

type ScheduleBody = {
  channelId?: string;
  videoUrl?: string;
  title?: string;
  caption?: string;
  mode?: "queue" | "scheduled";
  dueAt?: string;
  categoryId?: string;
  privacy?: "public" | "unlisted" | "private";
  madeForKids?: boolean;
};

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Sign in to STORYFORGE AI first." }, { status: 401 });
  let body: ScheduleBody;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const channelId = body.channelId?.trim();
  const title = body.title?.trim();
  const caption = body.caption?.trim() || "";
  const videoUrl = body.videoUrl?.trim();
  if (!channelId || !title || !videoUrl) return NextResponse.json({ error: "Choose a YouTube channel and provide a title and video URL." }, { status: 400 });
  if (title.length > 100) return NextResponse.json({ error: "YouTube titles must be 100 characters or fewer." }, { status: 400 });
  if (caption.length > 5000) return NextResponse.json({ error: "The YouTube description must be 5,000 characters or fewer." }, { status: 400 });
  let media: URL;
  try { media = new URL(videoUrl); } catch { return NextResponse.json({ error: "Enter a valid public video URL." }, { status: 400 }); }
  if (media.protocol !== "https:" || media.username || media.password || !/\.(mp4|mov|webm)$/i.test(media.pathname)) {
    return NextResponse.json({ error: "The video must be a direct HTTPS link to an MP4, MOV, or WebM file. It must remain publicly accessible until Buffer publishes it." }, { status: 400 });
  }
  if (body.mode === "scheduled" && (!body.dueAt || !Number.isFinite(Date.parse(body.dueAt)) || Date.parse(body.dueAt) < Date.now() + 60_000)) {
    return NextResponse.json({ error: "Choose a future publishing time at least one minute from now." }, { status: 400 });
  }

  try {
    const channels = await getBufferChannels();
    const channel = channels.find((item) => item.id === channelId);
    if (!channel || channel.service.toLowerCase() !== "youtube") return NextResponse.json({ error: "That channel is not a YouTube channel connected to your Buffer account." }, { status: 400 });
    if (channel.isDisconnected) return NextResponse.json({ error: "Reconnect this YouTube channel in Buffer before scheduling." }, { status: 409 });
    if (channel.isQueuePaused) return NextResponse.json({ error: "This Buffer channel's queue is paused. Resume it in Buffer before scheduling." }, { status: 409 });

    const mode = body.mode === "scheduled" ? "customScheduled" : "addToQueue";
    const input = {
      text: caption,
      channelId,
      schedulingType: "automatic",
      mode,
      ...(mode === "customScheduled" ? { dueAt: new Date(body.dueAt as string).toISOString() } : {}),
      assets: [{ video: { url: media.toString() } }],
      metadata: {
        youtube: {
          title,
          type: "short",
          categoryId: body.categoryId || "24",
          privacy: body.privacy || "public",
          madeForKids: Boolean(body.madeForKids),
          isAiGenerated: true,
          notifySubscribers: true,
        },
      },
    };
    const data = await bufferGraphQL<{ createPost: { __typename: string; post?: { id: string; dueAt?: string; status?: string }; message?: string } }>(`
      mutation StoryforgeScheduleShort($input: CreatePostInput!) {
        createPost(input: $input) {
          ... on PostActionSuccess { post { id dueAt status } }
          ... on MutationError { message }
        }
      }
    `, { input });
    const result = data.createPost;
    if (result.__typename !== "PostActionSuccess" || !result.post) {
      return NextResponse.json({ error: result.message || "Buffer could not schedule this Short." }, { status: 422 });
    }
    return NextResponse.json({ ok: true, post: result.post, channel: channel.name });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not schedule with Buffer." }, { status: 502 });
  }
}
