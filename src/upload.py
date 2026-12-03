import base64
import os
from pathlib import Path

import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build


YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]
BUFFER_GRAPHQL_URL = "https://api.buffer.com"
BUFFER_UPLOAD_URL = "https://uploads.buffer.com/uploads"
MAX_SINGLE_UPLOAD = 100 * 1024 * 1024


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


def _upload_video_to_buffer(path, organization_id):
    video_path = Path(path)
    size = video_path.stat().st_size
    if size <= 0:
        raise RuntimeError("The rendered Short is empty.")
    if size > MAX_SINGLE_UPLOAD:
        raise RuntimeError(
            "This Short is larger than the 100 MB single-request Buffer upload limit. "
            "Reduce the render bitrate or duration and try again."
        )

    filename = video_path.name
    encoded_name = base64.b64encode(filename.encode("utf-8")).decode("ascii")
    encoded_org = base64.b64encode(organization_id.encode("utf-8")).decode("ascii")
    headers = {
        **_buffer_headers(),
        "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream",
        "Upload-Length": str(size),
        "Upload-Metadata": f"filename {encoded_name},organizationId {encoded_org}",
    }

    with video_path.open("rb") as media:
        response = requests.post(
            BUFFER_UPLOAD_URL,
            headers=headers,
            data=media,
            timeout=(30, 600),
        )

    if response.status_code not in (200, 201):
        detail = ""
        try:
            detail = response.json().get("message", "")
        except (ValueError, AttributeError):
            detail = response.text[:300]
        raise RuntimeError(
            f"Buffer media upload failed with HTTP {response.status_code}. "
            + (detail if detail else "Check the API key's assets:write permission.")
        )

    try:
        asset = response.json()
    except ValueError as error:
        raise RuntimeError("Buffer completed the media upload but returned invalid asset data.") from error

    if not asset.get("id"):
        raise RuntimeError("Buffer did not return a media asset ID.")
    if asset.get("status") not in (None, "ready"):
        raise RuntimeError(
            "Buffer received the video but it is not ready yet "
            f"(asset status: {asset.get('status')}). Try the run again."
        )
    return asset


def upload(path, post):
    """Upload the finished MP4 to Buffer, then queue it on the selected YouTube channel."""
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

    asset = _upload_video_to_buffer(path, organization_id)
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
        "assets": [{"video": {"id": asset["id"]}}],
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
        "assetId": asset["id"],
        "privacy": privacy,
    }
