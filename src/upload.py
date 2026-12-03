import os
import time
import uuid
from pathlib import Path
from urllib.parse import quote

import boto3
import requests
from botocore.config import Config
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build


YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]
BUFFER_GRAPHQL_URL = "https://api.buffer.com"


def yt():
    """Optional legacy YouTube statistics client for older direct-upload records."""
    required = ["YT_REFRESH_TOKEN", "YT_CLIENT_ID", "YT_CLIENT_SECRET"]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise RuntimeError("Missing optional legacy YouTube statistics secrets: " + ", ".join(missing))

    credentials = Credentials(
        token=None,
        refresh_token=os.environ["YT_REFRESH_TOKEN"],
        client_id=os.environ["YT_CLIENT_ID"],
        client_secret=os.environ["YT_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token",
        scopes=YOUTUBE_SCOPES,
    )
    return build("youtube", "v3", credentials=credentials, cache_discovery=False)


def _buffer_headers():
    api_key = os.getenv("BUFFER_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Buffer is not connected. Add the Buffer API key in STORYFORGE → Buffer.")
    return {
        "Authorization": "Bearer " + api_key,
        "Accept": "application/json",
    }


def _buffer_graphql(query, variables=None):
    response = requests.post(
        BUFFER_GRAPHQL_URL,
        headers={**_buffer_headers(), "Content-Type": "application/json"},
        json={"query": query, "variables": variables or {}},
        timeout=(20, 90),
    )
    if not response.ok:
        raise RuntimeError(f"Buffer GraphQL request failed with HTTP {response.status_code}.")
    payload = response.json()
    if payload.get("errors"):
        messages = [item.get("message", "Buffer API error") for item in payload["errors"]]
        raise RuntimeError("Buffer API: " + "; ".join(messages))
    if not payload.get("data"):
        raise RuntimeError("Buffer returned an empty GraphQL response.")
    return payload["data"]


def _upload_video_to_r2(path):
    required = [
        "R2_ACCOUNT_ID",
        "R2_BUCKET_NAME",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        "R2_PUBLIC_BASE_URL",
    ]
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise RuntimeError(
            "Missing Cloudflare R2 media-storage settings: " + ", ".join(missing)
            + ". Open STORYFORGE → Buffer → Media storage setup."
        )

    video_path = Path(path)
    if not video_path.is_file() or video_path.stat().st_size <= 0:
        raise RuntimeError("The rendered Short is missing or empty.")

    account_id = os.environ["R2_ACCOUNT_ID"].strip()
    bucket = os.environ["R2_BUCKET_NAME"].strip()
    public_base = os.environ["R2_PUBLIC_BASE_URL"].strip().rstrip("/")
    endpoint = f"https://{account_id}.r2.cloudflarestorage.com"

    s3 = boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            retries={"max_attempts": 4, "mode": "standard"},
            connect_timeout=20,
            read_timeout=300,
        ),
    )

    object_key = f"storyforge/shorts/{int(time.time())}-{uuid.uuid4().hex[:12]}.mp4"
    try:
        with video_path.open("rb") as media:
            s3.put_object(
                Bucket=bucket,
                Key=object_key,
                Body=media,
                ContentType="video/mp4",
                CacheControl="public, max-age=86400",
            )
    except Exception as error:
        raise RuntimeError(
            "Cloudflare R2 upload failed. Check the account ID, bucket name and R2 Object Read & Write token."
        ) from error

    public_url = public_base + "/" + quote(object_key, safe="/")
    try:
        check = requests.head(public_url, allow_redirects=True, timeout=(15, 45))
        if check.status_code != 200:
            raise RuntimeError(
                "The video was uploaded to R2, but Buffer cannot fetch its public URL "
                f"(HTTP {check.status_code}). Enable public access on the bucket or use its correct custom domain."
            )
    except requests.RequestException as error:
        raise RuntimeError(
            "The video was uploaded to R2, but its public URL could not be checked. "
            "Verify the bucket's public domain and network access."
        ) from error

    return {"key": object_key, "url": public_url}


def upload(path, post):
    """Upload the rendered MP4 to public Cloudflare R2 storage, then queue it in Buffer."""
    api_key = os.getenv("BUFFER_API_KEY", "").strip()
    organization_id = os.getenv("BUFFER_ORGANIZATION_ID", "").strip()
    channel_id = os.getenv("BUFFER_CHANNEL_ID", "").strip()
    missing = [
        name for name, value in (
            ("BUFFER_API_KEY", api_key),
            ("BUFFER_ORGANIZATION_ID", organization_id),
            ("BUFFER_CHANNEL_ID", channel_id),
        ) if not value
    ]
    if missing:
        raise RuntimeError(
            "Missing Buffer connection secrets: " + ", ".join(missing)
            + ". Open STORYFORGE → Buffer and connect a YouTube channel."
        )

    privacy = os.getenv("BUFFER_YOUTUBE_PRIVACY", "unlisted").strip().lower()
    if privacy not in {"public", "unlisted", "private"}:
        raise RuntimeError("BUFFER_YOUTUBE_PRIVACY must be public, unlisted, or private.")

    media = _upload_video_to_r2(path)
    description = (
        post["description"].strip()
        + "\n\nThis is an original fictional Reddit-style story. "
          "The narrator and account name are fictional. The story and narration were AI-assisted. "
          "Share your perspective respectfully."
    )
    youtube_metadata = {
        "title": post["yt_title"][:100],
        "type": "short",
        "categoryId": "24",
        "privacy": privacy,
        "isAiGenerated": True,
        "notifySubscribers": True,
    }
    made_for_kids = os.getenv("BUFFER_YOUTUBE_MADE_FOR_KIDS", "").strip().lower()
    if made_for_kids in {"true", "false"}:
        youtube_metadata["madeForKids"] = made_for_kids == "true"

    create_post_query = """
    mutation StoryforgeScheduleShort($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess {
          __typename
          post { id dueAt status }
        }
        ... on MutationError {
          __typename
          message
        }
      }
    }
    """
    input_data = {
        "text": description[:5000],
        "channelId": channel_id,
        "schedulingType": "automatic",
        "mode": "addToQueue",
        "aiAssisted": True,
        "assets": [{"video": {"url": media["url"]}}],
        "metadata": {"youtube": youtube_metadata},
    }
    result = _buffer_graphql(create_post_query, {"input": input_data}).get("createPost", {})
    if result.get("__typename") != "PostActionSuccess" or not result.get("post"):
        raise RuntimeError(result.get("message") or "Buffer could not add this Short to the YouTube channel queue.")

    queued_post = result["post"]
    return {
        "id": queued_post["id"],
        "dueAt": queued_post.get("dueAt"),
        "status": queued_post.get("status") or "queued",
        "mediaKey": media["key"],
        "mediaUrl": media["url"],
        "privacy": privacy,
    }
