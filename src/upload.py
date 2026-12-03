import os
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]

def yt():
    required = ["YT_REFRESH_TOKEN", "YT_CLIENT_ID", "YT_CLIENT_SECRET"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise RuntimeError("Missing GitHub Actions secrets: " + ", ".join(missing))

    credentials = Credentials(
        token=None,
        refresh_token=os.environ["YT_REFRESH_TOKEN"],
        client_id=os.environ["YT_CLIENT_ID"],
        client_secret=os.environ["YT_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token",
        scopes=YOUTUBE_SCOPES,
    )
    return build("youtube", "v3", credentials=credentials, cache_discovery=False)

def upload(path, post):
    privacy = os.getenv("YT_PRIVACY", "unlisted").lower()
    if privacy not in {"public", "unlisted", "private"}:
        raise RuntimeError("YT_PRIVACY must be public, unlisted, or private.")

    description = (
        post["description"].strip()
        + "\n\nThis is an original fictional Reddit-style story. "
          "The narrator and account name are fictional. The narration and story were AI-assisted. "
          "What would you do? Share your perspective respectfully in the comments."
    )
    tags = [str(tag)[:40] for tag in post.get("tags", [])[:15]]
    body = {
        "snippet": {
            "title": post["yt_title"][:100],
            "description": description[:5000],
            "tags": tags,
            "categoryId": "24",
        },
        "status": {
            "privacyStatus": privacy,
            "containsSyntheticMedia": True,
        },
    }
    made_for_kids = os.getenv("YT_MADE_FOR_KIDS", "").strip().lower()
    if made_for_kids in {"true", "false"}:
        body["status"]["selfDeclaredMadeForKids"] = made_for_kids == "true"

    service = yt()
    request = service.videos().insert(
        part="snippet,status",
        body=body,
        media_body=MediaFileUpload(path, mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True),
    )
    response = None
    while response is None:
        _, response = request.next_chunk(num_retries=5)
    video_id = response.get("id")
    if not video_id:
        raise RuntimeError("YouTube accepted the upload request but did not return a video ID.")
    return video_id
