# Run once on your own computer:
# python src/get_token.py CLIENT_ID CLIENT_SECRET
#
# Copy the printed refresh token directly into the GitHub Actions secret YT_REFRESH_TOKEN.
# Never paste it into a chat, source file, or public commit.

import sys
from google_auth_oauthlib.flow import InstalledAppFlow
from upload import YOUTUBE_SCOPES

if len(sys.argv) != 3:
    raise SystemExit("Usage: python src/get_token.py CLIENT_ID CLIENT_SECRET")

config = {
    "installed": {
        "client_id": sys.argv[1],
        "client_secret": sys.argv[2],
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
        "redirect_uris": ["http://localhost"],
    }
}
credentials = InstalledAppFlow.from_client_config(config, YOUTUBE_SCOPES).run_local_server(port=0, prompt="consent", access_type="offline")
print("\nYT_REFRESH_TOKEN =", credentials.refresh_token)
