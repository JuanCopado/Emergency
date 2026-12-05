"""Tokens for the isolated three-language audit of guide drafts."""

from collections import Counter
import re


# Alternatives sharing a prefix must match the full known unit first.
patterns = {
    "numbers": r"\d+(?:[.,]\d+)?",
    "bounds": r"<=|>=|<|>|±|%",
    "units": (
        r"(?<![^\W\d_])"
        r"(?:mL/h|mg/dL|mg/kg|mmol/L|J/kg|mg|mcg|g|kg|mL|mmol|mEq|mmHg|J)"
        r"(?![^\W\d_])"
    ),
}


def tokens(text, pattern):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("e.g.", " ").replace("mgBASE", "mg BASE")
    text = text.replace("->", "→").replace("=>", "⇒")
    text = text.replace("≤", "<=").replace("≥", ">=")
    text = text.replace("μg", "mcg").replace("µg", "mcg")
    if pattern == patterns["units"]:
        text = re.sub(r"[^\S\r\n]*/[^\S\r\n]*", "/", text)
    return Counter(
        match.lower().replace(",", ".")
        for match in re.findall(pattern, text, re.IGNORECASE)
    )
