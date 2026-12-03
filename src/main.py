import json
import os
import time
import uuid
from pathlib import Path

import story
import voice
import video
import upload
import seo

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data"
STORIES_PATH = DATA / "stories.json"
INSIGHTS_PATH = DATA / "insights.json"
WORK = ROOT / "work"

def read_json(path, default):
    try:
        with path.open("r", encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return default

def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = path.with_suffix(path.suffix + ".tmp")
    with temp_path.open("w", encoding="utf-8") as file:
        json.dump(value, file, ensure_ascii=False, indent=2)
        file.write("\n")
    temp_path.replace(path)

def main():
    WORK.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)

    stories = read_json(STORIES_PATH, [])
    insights = seo.analyze(stories, str(INSIGHTS_PATH))
    requested_type = os.getenv("STORY_TYPE", "Auto")
    requested_narrator = os.getenv("NARRATOR_ID", "Auto")
    requested_tone = os.getenv("STORY_TONE", "Auto")

    post_type, narrator, tone = story.pick(
        insights,
        requested_type=requested_type,
        requested_narrator=requested_narrator,
        requested_tone=requested_tone,
    )
    recent_titles = [item.get("title", "") for item in stories]
    recent_usernames = [item.get("username", "") for item in stories]
    post = story.generate(post_type, narrator, tone, insights, recent_titles, recent_usernames)

    voice_text = " ".join(
        part for part in (
            post["title"],
            post["story"],
            post["question"],
            "Share your perspective respectfully, and follow for another original story.",
        ) if part
    )
    timestamps = voice.narrate(voice_text, narrator, str(WORK / "voice.mp3"))
    video.build(post, post_type, narrator, timestamps, str(WORK / "voice.mp3"), str(WORK / "short.mp4"))

    video_id = upload.upload(str(WORK / "short.mp4"), post)
    now = int(time.time())
    record = {
        "id": uuid.uuid4().hex[:12],
        "ts": now,
        "type": post_type,
        "category": story.TYPES[post_type],
        "tone": tone,
        "narrator": narrator["name"],
        "narrator_handle": narrator["handle"],
        "username": post["username"],
        "title": post["title"],
        "story": post["story"],
        "question": post["question"],
        "yt_title": post["yt_title"],
        "description": post["description"],
        "tags": post["tags"],
        "yt_id": video_id,
        "youtube_url": "https://www.youtube.com/watch?v=" + video_id,
        "youtube_short_url": "https://www.youtube.com/shorts/" + video_id,
        "views": 0,
        "likes": 0,
        "comments": 0,
        "source": "storyforge-ai",
    }
    stories.append(record)

    # Save all public feed data only after a successful upload.
    write_json(STORIES_PATH, stories[-200:])
    write_json(INSIGHTS_PATH, insights)
    print("STORYFORGE uploaded:", record["youtube_short_url"])
    print("Narrator:", narrator["name"], "| Type:", post_type, "| Tone:", tone)
    print("History now contains", len(stories[-200:]), "Shorts.")

if __name__ == "__main__":
    main()
