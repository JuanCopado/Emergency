"""Owner extensions of a GREEN evidence review window.

One rule for the evidence audit and for the export guard. The app applies the same rule in
``app/src/treatment-plans/evidenceExtension.ts``; ``clinical/tests/evidence-extension-cases.json`` checks both.
"""

import json
import re
from datetime import date
from pathlib import Path

EXTENSIONS_FILE = "references/evidence-review-extensions.json"
_DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
_REQUIRED_TEXT = ("granted_by", "owner_response_literal", "record", "limitations")


def _day(value) -> date | None:
    if not isinstance(value, str) or not _DAY.fullmatch(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def owner_extension_until(extension, checked: date, max_age: int, today: date | None = None) -> date | None:
    """Return the last day of a valid owner extension of a GREEN review window, or None.

    An extension is an explicit, recorded owner decision. It never counts as an
    evidence review (``evidence_reviewed`` must be literally ``False``), it may
    not run longer than one further review window, and it must have been granted
    no later than one window after the original one expired. With ``today``, an
    extension granted in the future is not valid yet.
    """
    if not isinstance(extension, dict) or extension.get("evidence_reviewed") is not False:
        return None
    if not all(isinstance(extension.get(key), str) and extension[key].strip() for key in _REQUIRED_TEXT):
        return None
    granted, until = _day(extension.get("granted_on")), _day(extension.get("until"))
    if granted is None or until is None:
        return None
    if until < granted or (until - granted).days > max_age or (granted - checked).days > 2 * max_age:
        return None
    if today is not None and granted > today:
        return None
    return until


def load_extensions(root: Path) -> dict:
    path = root / EXTENSIONS_FILE
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8")).get("extensions", {})


def scope_errors(extensions: dict, registry: dict) -> list[str]:
    """An extension keeps a GREEN module green; it cannot name an unknown, yellow or red module."""
    return [
        f"{module_id}: owner extension names a module that is not green"
        for module_id in sorted(extensions)
        if registry.get(module_id, {}).get("status") != "green"
    ]
