import json
import os
import random
import re
from openai import OpenAI

client = OpenAI()
MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

NARRATORS = [
    {"id": "cora", "name": "Calm Cora", "handle": "@calmcora_stories", "voice": "coral",
     "style": "calm, dry humor, like telling a friend a secret"},
    {"id": "dave", "name": "Deep Dave", "handle": "@deepdave_tales", "voice": "onyx",
     "style": "steady, low-key, thoughtful suspense without sounding frightening"},
    {"id": "hana", "name": "Hyper Hana", "handle": "@hyperhana_here", "voice": "nova",
     "style": "energetic, expressive, friendly and quick-paced"},
    {"id": "sam", "name": "Sage Sam", "handle": "@sagesam_notes", "voice": "sage",
     "style": "thoughtful, reflective, curious and fond of a clever twist"},
]

TYPES = {
    "AITA": "AITA-style dilemma",
    "Revenge": "Petty disagreement with a clever, harmless resolution",
    "TIFU": "A funny everyday mistake",
    "Relationships": "A relationship misunderstanding",
    "Confession": "A personal fictional confession",
    "Friendship": "A friendship dilemma",
    "Family": "A family misunderstanding",
    "Workplace": "A workplace communication mix-up",
    "School": "A school or student-life moment",
    "Mystery": "A gentle everyday mystery",
    "Kindness": "An unexpected act of kindness",
}

TONES = [
    "Funny",
    "Heartwarming",
    "Reflective",
    "Light suspense with a non-graphic twist",
    "Unexpected but believable",
]

def pick(insights, requested_type="Auto", requested_narrator="Auto", requested_tone="Auto"):
    best = [item for item in insights.get("best_types", []) if item in TYPES]
    if requested_type in TYPES:
        post_type = requested_type
    elif best and random.random() < 0.7:
        post_type = random.choice(best)
    else:
        post_type = random.choice(list(TYPES))

    narrator = next((item for item in NARRATORS if item["id"] == requested_narrator), None)
    if narrator is None:
        narrator = random.choice(NARRATORS)

    tone = requested_tone if requested_tone in TONES else random.choice(TONES)
    return post_type, narrator, tone

def _clean_username(value):
    value = re.sub(r"[^a-zA-Z0-9_]", "", str(value or ""))[:18].strip("_")
    if len(value) < 4:
        value = "story_" + str(random.randint(1000, 9999))
    return value

def generate(post_type, narrator, tone, insights, recent_titles, recent_usernames=None):
    recent_usernames = recent_usernames or []
    prompt = f"""Create one original fictional Reddit-style story for a vertical YouTube Short.

FORMAT: {post_type} — {TYPES[post_type]}
NARRATOR PERSONA: {narrator["name"]}; voice personality: {narrator["style"]}.
TONE: {tone}.

Requirements:
- Write a fully original fictional first-person story. Do not scrape, quote, adapt, or claim to reproduce a real Reddit post.
- Story body should be 120–145 words, easy to understand when spoken aloud.
- First sentence must be an immediate curiosity hook. Include a clear sequence and a satisfying reveal or emotional turn.
- Make it meaningfully different from these previous titles: {recent_titles[-20:]}.
- Invent a fresh fictional username. Do not use a real person's name, a celebrity name, or a real Reddit account. Avoid these recent fictional usernames: {recent_usernames[-20:]}.
- Keep the content appropriate for a general teen audience. No graphic violence, sexual content, self-harm, dangerous instructions, hate, harassment, or humiliating real people.
- Do not invent factual allegations about real people, brands, schools or organizations.
- End with a short, respectful question that invites viewers to share their perspective.
- The story is fiction. It must not imply that it happened to a real user.
- Create a truthful YouTube title under 90 characters, a concise description, and 8–12 relevant tags. Avoid unrelated trending terms, keyword stuffing, and misleading promises.
- Description must disclose that this is an original fictional AI-assisted story.

Return a JSON object with exactly these string/array fields:
username, title, story, question, yt_title, description, tags.
Do not include markdown or any explanation."""

    response = client.chat.completions.create(
        model=MODEL,
        response_format={"type": "json_object"},
        temperature=0.9,
        messages=[
            {"role": "system", "content": "You are STORYFORGE, an imaginative but responsible short-form fiction writer and careful YouTube metadata editor."},
            {"role": "user", "content": prompt},
        ],
    )
    content = response.choices[0].message.content
    if not content:
        raise RuntimeError("OpenAI returned an empty story.")
    post = json.loads(content)

    required = ["username", "title", "story", "question", "yt_title", "description", "tags"]
    if any(key not in post for key in required):
        raise RuntimeError("The generated story is missing a required field.")

    post["username"] = _clean_username(post["username"])
    post["title"] = str(post["title"]).strip()[:100]
    post["story"] = str(post["story"]).strip()
    post["question"] = str(post["question"]).strip()[:220]
    post["yt_title"] = str(post["yt_title"]).strip()[:95]
    post["description"] = str(post["description"]).strip()
    post["tags"] = [str(tag).strip()[:40] for tag in post["tags"] if str(tag).strip()][:15]

    if not post["title"] or not post["story"] or not post["question"]:
        raise RuntimeError("The generated story has empty essential fields.")
    if not post["description"].lower().count("fiction"):
        post["description"] += "\n\nThis is an original fictional story created with AI assistance."
    return post
