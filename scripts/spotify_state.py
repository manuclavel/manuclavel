"""Compress and authenticate the private Spotify aggregation state."""
import gzip
import json
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

FORMAT = b"spotify-state-v1\0"


def encrypt_state(state, key):
    plaintext = json.dumps(state, ensure_ascii=False, separators=(",", ":")).encode()
    compressed = gzip.compress(plaintext, mtime=0)
    nonce = os.urandom(12)
    return FORMAT + nonce + AESGCM(key).encrypt(nonce, compressed, FORMAT)


def decrypt_state(data, key):
    if not data.startswith(FORMAT):
        raise ValueError("Unknown Spotify state format")
    offset = len(FORMAT)
    plaintext = AESGCM(key).decrypt(data[offset:offset + 12], data[offset + 12:], FORMAT)
    return json.loads(gzip.decompress(plaintext))
