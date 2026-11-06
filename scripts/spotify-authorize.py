"""Authorize read-only Spotify access and save the token locally."""
import argparse
import base64
import hashlib
import json
import os
import secrets
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("client_id")
args = parser.parse_args()
redirect = "http://127.0.0.1:8765/callback"
verifier = secrets.token_urlsafe(64)
challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
state = secrets.token_urlsafe(32)
result = {}


class Callback(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        params = urllib.parse.parse_qs(url.query)
        if url.path != "/callback" or params.get("state") != [state]:
            self.send_error(400, "Invalid callback")
            return
        result.update(params)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Spotify responded. Return to your terminal.")


query = urllib.parse.urlencode({
    "client_id": args.client_id,
    "response_type": "code",
    "redirect_uri": redirect,
    "scope": "user-read-recently-played",
    "state": state,
    "code_challenge_method": "S256",
    "code_challenge": challenge,
})
with HTTPServer(("127.0.0.1", 8765), Callback) as server:
    webbrowser.open("https://accounts.spotify.com/authorize?" + query)
    print("Approve Spotify access in your browser.", flush=True)
    while not result:
        server.handle_request()

if "code" not in result:
    raise SystemExit("Spotify access was not granted.")
payload = urllib.parse.urlencode({
    "grant_type": "authorization_code",
    "client_id": args.client_id,
    "code": result["code"][0],
    "redirect_uri": redirect,
    "code_verifier": verifier,
}).encode()
with urllib.request.urlopen("https://accounts.spotify.com/api/token", payload, timeout=30) as response:
    token = json.load(response)

directory = Path.home() / ".config" / "manuclavel"
directory.mkdir(mode=0o700, parents=True, exist_ok=True)
path = directory / "spotify.json"
with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as output:
    json.dump({"client_id": args.client_id, "refresh_token": token["refresh_token"]}, output)
print("Saved the refresh token to", path)
