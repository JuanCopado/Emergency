"""Local defaults for the blood-gas tests; CI sets the same variables explicitly and always wins.

Nothing is relaxed: the verified OCR model (SHA-256 pinned in tools/blood-gas-ocr/MODEL.json) must exist, and the product code still
fails closed without BG_OCR_MODEL. This only points an unconfigured local run at the files the repository already ships.
"""
import hashlib
import json
import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
TOOL = REPO / "tools/blood-gas-ocr"
MODEL = TOOL / "models/eng.traineddata"
FONTS = ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
         "C:/Windows/Fonts/arial.ttf", "/Library/Fonts/Arial.ttf")


def configure():
    if "BG_OCR_MODEL" not in os.environ and MODEL.is_file():
        pinned = json.loads((TOOL / "MODEL.json").read_text(encoding="utf-8")).get("sha256")
        if hashlib.sha256(MODEL.read_bytes()).hexdigest() == pinned:  # an unverified file is never used
            os.environ["BG_OCR_MODEL"] = str(MODEL)
    if (TOOL / "node_modules").is_dir():
        os.environ.setdefault("NODE_PATH", str(TOOL / "node_modules"))
    if "BG_TEST_FONT" not in os.environ:
        font = next((f for f in FONTS if Path(f).is_file()), None)
        if font:
            os.environ["BG_TEST_FONT"] = font


configure()
