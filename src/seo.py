import json
import os
import statistics
import time
from openai import OpenAI
from upload import yt

client = OpenAI()

def _read_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return default

def analyze(stories, path):
    # Older releases uploaded directly to YouTube and contain yt_id values.
    # New Buffer-first records only receive a Buffer post ID when queued, so
    # they do not have a YouTube video ID until Buffer publishes the post.
    video_ids = [item.get("yt_id") for item in stories if item.get("yt_id")]
    legacy_stats_configured = all(
        os.getenv(key)
        for key in ("YT_REFRESH_TOKEN", "YT_CLIENT_ID", "YT_CLIENT_SECRET")
    )
    if video_ids and legacy_stats_configured:
        try:
            service = yt()
            for start in range(0, len(video_ids), 50):
                batch = video_ids[start:start + 50]
                response = service.videos().list(part="statistics", id=",".join(batch)).execute()
                for video in response.get("items", []):
                    story = next((item for item in stories if item.get("yt_id") == video["id"]), None)
                    if story is None:
                        continue
                    stats = video.get("statistics", {})
                    story["views"] = int(stats.get("viewCount", 0))
                    story["likes"] = int(stats.get("likeCount", 0))
                    story["comments"] = int(stats.get("commentCount", 0))
                    story["stats_updated"] = int(time.time())
        except Exception as error:
            print("Legacy YouTube statistics refresh skipped:", str(error)[:250])
    elif video_ids:
        print("Legacy YouTube statistics not refreshed: optional YouTube OAuth credentials are not configured.")

    mature = [
        item for item in stories
        if time.time() - int(item.get("ts", 0)) >= 86400 and "views" in item
    ]
    current = _read_json(path, {"best_types": [], "notes": "Performance analysis will begin after videos have at least 24 hours of data.", "tags": []})
    if len(mature) < 3:
        current["updated"] = int(time.time())
        return current

    by_type = {}
    for item in mature:
        by_type.setdefault(item.get("type", "Other"), []).append(int(item.get("views", 0)))
    best = sorted(by_type, key=lambda key: statistics.mean(by_type[key]), reverse=True)[:3]

    table = [
        {
            key: item.get(key)
            for key in ("type", "narrator", "title", "views", "likes", "comments")
        }
        for item in mature[-40:]
    ]
    response = client.chat.completions.create(
        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        response_format={"type": "json_object"},
        temperature=0.3,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a careful YouTube Shorts performance analyst. "
                    "Use only the supplied channel data. Never invent metrics or promise virality. "
                    "Recommend varied, original hooks and titles, not repetitive templates."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Analyze this channel's older Shorts data: {json.dumps(table, ensure_ascii=False)}. "
                    "Return JSON with 'notes' (three concise, evidence-based sentences about which story formats, "
                    "narrators and title patterns performed best and one change to test next) and 'tags' "
                    "(up to 15 relevant keyword ideas based on these actual stories)."
                ),
            },
        ],
    )
    content = response.choices[0].message.content or "{}"
    insights = json.loads(content)
    insights["best_types"] = best
    insights["updated"] = int(time.time())
    insights["sample_size"] = len(mature)
    return insights
