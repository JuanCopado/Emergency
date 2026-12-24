"""F2 (decisión del propietario 10/12/2026): referencias canónicas resueltas por el servidor.

The client sends only identifiers ({"catalog", "id"}) in the structured ``evidence_refs`` field; title, URL and
section are never accepted from the client. Each identifier is resolved against the existing canonical catalogs
(the evidence files of the adult plans, unchanged) and rendered by the exporter after the privacy scan. An identifier
that does not resolve to a complete https entry is reported as "not verifiable", never filled in.

The privacy detector is not involved and not modified: it still scans the whole note, including these identifiers.
"""
from datetime import datetime, timedelta, timezone
from functools import lru_cache
import hashlib
import json
from pathlib import Path
import re

from evidence_extensions import load_extensions, owner_extension_until

ROOT = Path(__file__).resolve().parents[2]
CATALOG_FILES = {
    "frequent": ROOT / "app/src/treatment-plans/frequentEvidence.json",
    "acute": ROOT / "app/src/treatment-plans/acuteEvidence.json",
    "fourPlan": ROOT / "app/src/treatment-plans/fourPlanEvidence.json",
    "guide": ROOT / "app/src/clinical-guides/decisionPaths.json",
}
GUIDE_LINKS = ROOT / "app/src/clinical-guides/evidenceLinks.json"
EXTENSION_NOTICES = ROOT / "clinical/qa/evidence-extension-notice.json"
# Server-side admission is explicit and independent of route parameters.
GUIDE_TITLES = {
    "potassium-emergencies": "UK Kidney Association · hiperpotasemia en adultos",
    "hypertensive-emergencies": "AHA/ACC · hipertensión arterial 2025",
    "cns-infection": "OMS · meningitis 2025",
    "upper-gi-bleeding": "ESGE · hemorragia por úlcera péptica 2026",
    "cardiac-tamponade-pericardial-emergency": "ESC · enfermedades pericárdicas 2025",
    "tension-pneumothorax": "ERC · circunstancias especiales 2025",
    "undifferentiated-shock": "ERC · reanimación 2025 y vías específicas por causa",
    "cardiogenic-shock": "ACC · consenso de expertos sobre shock cardiogénico 2025",
}


def _sha(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()


def catalog_path(name, key):
    if name == "guide" and key.startswith("link-"):
        return GUIDE_LINKS
    return CATALOG_FILES[name]


def _guide_catalog(paths):
    links = json.loads(GUIDE_LINKS.read_text(encoding="utf-8"))
    entries = {}

    def add(key, title, url, revision):
        if not (isinstance(title, str) and title.strip() and isinstance(url, str) and url.startswith("https://")):
            return
        record = {"title": title, "url": url, "section": None, "revision": revision}
        if key in entries and entries[key]["sha256"] != _sha(record):
            raise ValueError("Conflicting canonical guide identifiers")
        entries[key] = {**record, "sha256": _sha(record)}

    for key, title in GUIDE_TITLES.items():
        path = paths[key]
        add(key, title, path["reference"], path["checked"])
        for link_id, url, label, *_ in links.get(key, []):
            if re.fullmatch(r"[a-f0-9]{14}", link_id):
                add("link-" + link_id, label, url, path["checked"])
    return {"revision": "IMP-12", "entries": entries, "file_sha256": _sha(entries)}


def _guide_window(key, path, now):
    """(due, end, last extended day or None). Limits are midnight UTC, as in the app (guideValidity.ts)."""
    start = datetime.fromisoformat(path["checked"]).replace(tzinfo=timezone.utc)
    due = start + timedelta(days=path["days"])
    until = owner_extension_until(load_extensions(ROOT / "clinical").get(key), start.date(), path["days"], now.date())
    end = due if until is None else start + timedelta(days=(until - start.date()).days + 1)
    return (due, end, until) if end > due else (due, due, None)


def _guide_ids(key, links):
    return {key, *("link-" + row[0] for row in links.get(key, []))}


def _extension_notices(ids, language, now):
    """One line per guide that is current only by an owner extension. The exports must say so."""
    paths = json.loads(CATALOG_FILES["guide"].read_text(encoding="utf-8"))
    links = json.loads(GUIDE_LINKS.read_text(encoding="utf-8"))
    notices = json.loads(EXTENSION_NOTICES.read_text(encoding="utf-8"))["notices"]
    text = notices.get(str(language).split("-")[0], notices["es"])["text"]
    lines = []
    for key in GUIDE_TITLES:
        due, end, until = _guide_window(key, paths[key], now)
        if ids & _guide_ids(key, links) and due <= now < end:
            lines.append(f"[guide/{key}] " + text.replace("{checked}", paths[key]["checked"]).replace("{until}", until.isoformat()))
    return lines


def guide_sources_current(sources):
    """Check signed guide IDs against their parent module, including link-only plans."""
    ids = {ref["module_id"].split("/", 1)[1] for ref in sources if ref["module_id"].startswith("guide/")}
    if not ids:
        return True
    paths = json.loads(CATALOG_FILES["guide"].read_text(encoding="utf-8"))
    links = json.loads(GUIDE_LINKS.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    matched = set()
    for key in GUIDE_TITLES:
        related = ids & _guide_ids(key, links)
        if related:
            if now >= _guide_window(key, paths[key], now)[1]:
                return False
            matched.update(related)
    return matched == ids


@lru_cache(maxsize=1)
def catalog():
    """{catalog: {"revision", "file_sha256", "entries": {id: {title, url, section, sha256}}}} from the canonical files."""
    loaded = {}
    for name, path in CATALOG_FILES.items():
        raw = path.read_bytes()
        data = json.loads(raw.decode("utf-8"))
        if name == "guide":
            loaded[name] = _guide_catalog(data)
            continue
        entries = {}
        for key, entry in (data.get("sources") or {}).items():
            title, url = entry.get("title"), entry.get("url")
            if isinstance(title, str) and title.strip() and isinstance(url, str) and url.startswith("https://"):
                record = {"title": title, "url": url, "section": entry.get("section") if isinstance(entry.get("section"), str) else None}
                entries[key] = {**record, "sha256": _sha(record)}
        loaded[name] = {"revision": data.get("revision"), "file_sha256": hashlib.sha256(raw).hexdigest(), "entries": entries}
    return loaded


# Same format as clinical-note-schema.json `evidence_refs[].id` (C47): a catalog key, never free text or a URL.
ID_PATTERN = re.compile(r"^[A-Za-z][A-Za-z0-9_-]{0,79}$")


def _well_formed(name, key):
    return isinstance(name, str) and name in CATALOG_FILES and isinstance(key, str) and bool(ID_PATTERN.fullmatch(key))


def resolve(refs):
    """Resolve structured identifiers. Duplicates are kept once, in order.

    Status: verified | not_verifiable (well-formed key absent from the catalog) | rejected (malformed: nothing of the
    client value is echoed, C47)."""
    out, seen = [], set()
    for ref in refs or []:
        if not isinstance(ref, dict):
            continue
        name, key = ref.get("catalog"), ref.get("id")
        if not _well_formed(name, key):
            if "rejected" not in seen:
                seen.add("rejected")
                out.append({"catalog": None, "id": None, "status": "rejected"})
            continue
        if (name, key) in seen:
            continue
        seen.add((name, key))
        source = catalog().get(name) if isinstance(name, str) else None
        entry = source["entries"].get(key) if source and isinstance(key, str) else None
        if entry:
            out.append({"catalog": name, "id": key, "status": "verified", "revision": source["revision"],
                        "catalog_sha256": source["file_sha256"], **entry})
        else:
            out.append({"catalog": str(name), "id": str(key), "status": "not_verifiable"})
    return out


_WORDS = {
    "es": ("Referencias canónicas (resueltas por el servicio local)", "no verificable: no figura en el catálogo canónico; no se muestra título ni URL", "versión"),
    "pt": ("Referências canónicas (resolvidas pelo serviço local)", "não verificável: não consta do catálogo canónico; não se mostra título nem URL", "versão"),
    "en": ("Canonical references (resolved by the local service)", "not verifiable: not in the canonical catalog; no title or URL is shown", "revision"),
    "zh": ("规范参考文献（由本地服务解析）", "无法核实：不在规范目录中；不显示标题或网址", "版本"),
}


_REJECTED = {
    "es": "Identificador de referencia rechazado: formato no válido; no se reproduce su contenido",
    "pt": "Identificador de referência rejeitado: formato inválido; o seu conteúdo não é reproduzido",
    "en": "Reference identifier rejected: invalid format; its content is not reproduced",
    "zh": "参考标识符被拒绝：格式无效；不复制其内容",
}


def extension_notices(note, resolved):
    """Notices of the guides cited by a note that are current only by an owner extension (PDF, DOCX and JSON)."""
    guides = {item["id"] for item in resolved if item["status"] == "verified" and item["catalog"] == "guide"}
    return _extension_notices(guides, note.get("language"), datetime.now(timezone.utc)) if guides else []


def reference_section(note):
    """(heading, lines) for the exports, or None when the note carries no identifiers."""
    refs = note.get("evidence_refs")
    if not refs:
        return None
    language = note.get("language")
    key = {"es-ES": "es", "pt-PT": "pt", "en": "en", "zh": "zh"}.get(language, "pt")
    heading, missing, revision = _WORDS[key]
    lines = []
    resolved = resolve(refs)
    for item in resolved:
        if item["status"] == "rejected":
            lines.append(_REJECTED[key])
        elif item["status"] == "verified":
            section = f" · {item['section']}" if item.get("section") else ""
            lines.append(f"[{item['catalog']}/{item['id']}] {item['title']}{section} · {item['url']} · {revision} {item['revision']} · SHA-256 {item['sha256'][:12]}")
        else:
            lines.append(f"[{item['catalog']}/{item['id']}] {missing}")
    return heading, lines + extension_notices(note, resolved)
