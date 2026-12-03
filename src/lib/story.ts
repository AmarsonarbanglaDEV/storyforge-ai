import { randomUUID } from "node:crypto";
import { getNarrator } from "@/lib/narrators";
import type { StoryJob } from "@/lib/redis";

type StoryInput = { category: string; tone: string; narratorId: string; source?: "manual" | "automation" };

type GeneratedStory = {
  title: string;
  hook: string;
  body: string;
  outroQuestion: string;
  description: string;
  hashtags: string[];
  keywords: string[];
};

const storySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    hook: { type: "string" },
    body: { type: "string" },
    outroQuestion: { type: "string" },
    description: { type: "string" },
    hashtags: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 5 },
    keywords: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 8 }
  },
  required: ["title", "hook", "body", "outroQuestion", "description", "hashtags", "keywords"]
};

function seoScore(story: GeneratedStory) {
  let score = 0;
  const titleLength = story.title.trim().length;
  if (titleLength >= 35 && titleLength <= 70) score += 25;
  else if (titleLength >= 25 && titleLength <= 90) score += 17;
  if (story.title.includes("?") || story.title.includes(":")) score += 10;
  if (story.description.trim().length >= 100) score += 20;
  if (story.hashtags.length >= 3 && story.hashtags.length <= 5) score += 15;
  if (story.keywords.length >= 4) score += 15;
  if (story.outroQuestion.trim().endsWith("?")) score += 15;
  return Math.min(100, score);
}

export async function createStory(input: StoryInput): Promise<StoryJob> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("AI story generation is not configured. Add OPENAI_API_KEY to Vercel environment variables.");
  const narrator = getNarrator(input.narratorId);
  const category = input.category || "Unexpected kindness";
  const tone = input.tone || "Heartwarming";
  const systemPrompt = [
    "You are STORYFORGE, an original short-form storyteller and YouTube SEO editor.",
    "Create a completely original fictional story in a Reddit-style first-person format. Never copy, adapt, paraphrase, or claim to quote a real Reddit post or real person's experience.",
    "The fictional narrator is " + narrator.name + " (" + narrator.handle + "). The narrator is a fictional recurring character, not a real Reddit account.",
    "Keep the story suitable for a general teen audience: no graphic violence, sexual content, self-harm, dangerous instructions, hate, harassment, or humiliating real people.",
    "Use an immediate hook, natural first-person voice, clear sequence, one satisfying twist or emotional beat, and an ending question that invites respectful comments.",
    "Keep the spoken package around 85 to 105 words total. Use short spoken sentences. Do not include markdown, scene directions, or stage directions.",
    "SEO must be accurate and natural. Do not use misleading claims, irrelevant trending tags, keyword stuffing, or promise facts that are not in the fictional story.",
    "Return only the requested JSON object."
  ].join(" ");
  const userPrompt = "Create a " + category + " story in a " + tone + " tone for narrator " + narrator.name + ". Produce a compelling title, hook, 65–80 word story body, a comment-inviting ending question, a short search-friendly description, 3–5 relevant hashtags and 4–8 keywords. The story must be clearly fictional and original. Do not mention Reddit as the source.";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_STORY_MODEL || "gpt-4.1-mini",
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
      response_format: { type: "json_schema", json_schema: { name: "storyforge_story", strict: true, schema: storySchema } },
      max_tokens: 900
    }),
    cache: "no-store"
  });
  const payload = await response.json() as { error?: { message?: string }; choices?: { message?: { content?: string } }[] };
  if (!response.ok) throw new Error(payload.error?.message || "The AI story service returned an error.");
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("The AI story service returned an empty story.");
  let generated: GeneratedStory;
  try { generated = JSON.parse(content) as GeneratedStory; }
  catch { throw new Error("The generated story was not valid JSON. Please try again."); }

  const hashtags = generated.hashtags.map((tag) => "#" + tag.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter((tag) => tag.length > 1).slice(0, 5);
  const voiceover = [generated.hook, generated.body, generated.outroQuestion, "Share your take in the comments, and follow for another original story."].filter(Boolean).join(" ");
  const description = generated.description.trim() + "\n\nA fictional, AI-generated story narrated by " + narrator.handle + ".\nWhat would you do? Share your take respectfully in the comments.\n\n" + hashtags.join(" ") + " #Shorts";
  const story = {
    title: generated.title.slice(0, 95),
    hook: generated.hook,
    body: generated.body,
    outroQuestion: generated.outroQuestion,
    voiceover,
    description,
    hashtags,
    keywords: generated.keywords.slice(0, 8),
    seoScore: seoScore({ ...generated, hashtags })
  };
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    status: "draft",
    createdAt: now,
    updatedAt: now,
    source: input.source || "manual",
    story: {
      ...story,
      narrator: { id: narrator.id, name: narrator.name, handle: narrator.handle, voice: narrator.voice, style: narrator.style },
      category,
      tone
    }
  };
}
