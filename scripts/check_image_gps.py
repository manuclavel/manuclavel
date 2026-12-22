"""Block publication of images containing EXIF or XMP GPS metadata."""
from pathlib import Path
import re
import sys

from PIL import Image

FORMATS = {".jpg", ".jpeg", ".jfif", ".png", ".webp", ".avif", ".gif",
           ".tif", ".tiff", ".heic", ".heif", ".ico"}


def has_gps(path):
    with Image.open(path) as image:
        if 34853 in image.getexif():  # EXIF GPSInfo IFD
            return True
        xmp = image.info.get("xmp") or image.info.get("XML:com.adobe.xmp", "")
        return bool(re.search(r"GPS(?:Latitude|Longitude|Altitude|Dest)", str(xmp), re.I))


def main(root):
    if not root.is_dir():
        sys.exit(f"Missing image scan directory: {root}")
    failed = False
    for path in root.rglob("*"):
        if path.suffix.lower() not in FORMATS or not path.is_file():
            continue
        try:
            if not has_gps(path):
                continue
            print(f"Remove GPS metadata before publishing: {path}", file=sys.stderr)
        except (OSError, ValueError, SyntaxError):
            print(f"Cannot verify image metadata: {path}", file=sys.stderr)
        failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
