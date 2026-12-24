"""Owner extensions of a GREEN evidence review window.

One rule for the evidence audit and for the export guard. The app applies the same rule in
``app/src/treatment-plans/evidenceExtension.ts``; ``clinical/tests/evidence-extension-cases.json`` checks both.
"""

import json
import re
from datetime import date, timedelta
from pathlib import Path

EXTENSIONS_FILE = "references/evidence-review-extensions.json"
# Owner decisions OP-03 and OP-04 (2026-12-23, issue #209, comment 8018631813).
MAX_EXTENSION_DAYS = 30
_DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
_REQUIRED_TEXT = ("granted_by", "owner_response_literal", "record", "limitations")


def _day(value) -> date | None:
    if not isinstance(value, str) or not _DAY.fullmatch(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def owner_extension_until(extension, checked: date, max_age: int, today: date) -> date | None:
    """Return the last day of a valid owner extension of a GREEN review window, or None.

    An extension is an explicit, recorded owner decision. It never counts as an
    evidence review (``evidence_reviewed`` must be literally ``False``), and its
    text fields need at least one letter or number. It lasts at most
    ``MAX_EXTENSION_DAYS`` from the day it was granted (``until - granted``), and
    never ends later than ``MAX_EXTENSION_DAYS`` after the review fell due
    (``checked + max_age``), so a further extension of the same review cannot add
    to that total. An extension granted after ``today`` is not valid yet.
    """
    if not isinstance(extension, dict) or extension.get("evidence_reviewed") is not False:
        return None
    if not all(isinstance(extension.get(key), str) and any(ch.isalnum() for ch in extension[key])
               for key in _REQUIRED_TEXT):
        return None
    granted, until = _day(extension.get("granted_on")), _day(extension.get("until"))
    if granted is None or until is None:
        return None
    due = checked + timedelta(days=max_age)
    if until < granted or (until - granted).days > MAX_EXTENSION_DAYS or (until - due).days > MAX_EXTENSION_DAYS:
        return None
    return None if granted > today else until


def read_extensions(root: Path) -> tuple[dict, str | None]:
    """Return ``(extensions, problem)``. A missing file is not a problem; a malformed one grants nothing."""
    path = root / EXTENSIONS_FILE
    if not path.is_file():
        return {}, None
    try:
        document = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        return {}, f"{EXTENSIONS_FILE}: unreadable JSON ({error}); no owner extension applied"
    extensions = document.get("extensions") if isinstance(document, dict) else None
    if not isinstance(extensions, dict):
        return {}, f"{EXTENSIONS_FILE}: 'extensions' must be an object keyed by module id; no owner extension applied"
    return extensions, None


def load_extensions(root: Path) -> dict:
    return read_extensions(root)[0]


def file_errors(root: Path) -> list[str]:
    """The explicit audit error for a malformed extensions file."""
    return [problem for problem in (read_extensions(root)[1],) if problem]


def scope_errors(extensions: dict, registry: dict) -> list[str]:
    """An extension keeps a GREEN module green; it cannot name an unknown, yellow or red module."""
    return [
        f"{module_id}: owner extension names a module that is not green"
        for module_id in sorted(extensions)
        if registry.get(module_id, {}).get("status") != "green"
    ]
