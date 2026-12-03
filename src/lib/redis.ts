type RedisEnvelope<T> = { result?: T; error?: string };

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Automation storage is not configured. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
  return { url: url.replace(/\/$/, ""), token };
}

export async function redisCommand<T>(...command: string[]): Promise<T> {
  const config = redisConfig();
  const response = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + config.token, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store"
  });
  const payload = await response.json() as RedisEnvelope<T>;
  if (!response.ok || payload.error) throw new Error(payload.error || "Automation storage request failed.");
  return payload.result as T;
}

export type StoryJob = {
  id: string;
  status: "draft" | "rendering" | "queued" | "failed";
  createdAt: string;
  updatedAt: string;
  story: {
    title: string;
    hook: string;
    body: string;
    outroQuestion: string;
    voiceover: string;
    description: string;
    hashtags: string[];
    keywords: string[];
    seoScore: number;
    narrator: { id: string; name: string; handle: string; voice: string; style: string };
    category: string;
    tone: string;
  };
  renderId?: string;
  videoUrl?: string;
  bufferPostId?: string;
  error?: string;
  source: "manual" | "automation";
};

const jobKey = (id: string) => "storyforge:job:" + id;

export async function saveJob(job: StoryJob) {
  await redisCommand("SET", jobKey(job.id), JSON.stringify(job));
  await redisCommand("LPUSH", "storyforge:recent-jobs", job.id);
  await redisCommand("LTRIM", "storyforge:recent-jobs", "0", "49");
  return job;
}

export async function getJob(id: string): Promise<StoryJob | null> {
  const raw = await redisCommand<string | null>("GET", jobKey(id));
  return raw ? JSON.parse(raw) as StoryJob : null;
}

export async function updateJob(id: string, changes: Partial<StoryJob>): Promise<StoryJob> {
  const existing = await getJob(id);
  if (!existing) throw new Error("The story job could not be found.");
  const updated = { ...existing, ...changes, updatedAt: new Date().toISOString() };
  await redisCommand("SET", jobKey(id), JSON.stringify(updated));
  return updated;
}

export async function listRecentJobs(limit = 25): Promise<StoryJob[]> {
  const ids = await redisCommand<string[]>("LRANGE", "storyforge:recent-jobs", "0", String(Math.max(0, limit - 1)));
  const jobs = await Promise.all((ids || []).map((id) => getJob(id)));
  const seen = new Set<string>();
  return jobs.filter((job): job is StoryJob => Boolean(job) && !seen.has(job!.id) && Boolean(seen.add(job!.id)));
}

export async function acquireLock(key: string, seconds: number) {
  const result = await redisCommand<string | null>("SET", key, crypto.randomUUID(), "NX", "EX", String(seconds));
  return result === "OK";
}

export async function releaseLock(key: string) {
  await redisCommand("DEL", key);
}

export async function incrementDailyPublishedCount() {
  const day = new Date().toISOString().slice(0, 10);
  const key = "storyforge:published:" + day;
  const count = await redisCommand<number>("INCR", key);
  if (count === 1) await redisCommand("EXPIRE", key, "172800");
  return count;
}
