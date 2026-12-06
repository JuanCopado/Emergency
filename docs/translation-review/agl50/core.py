"""Conciliación documental AG-L50, sin dependencias externas.

Lee los paquetes originales (ZIP o directorios), conserva la valoración de
Antigravity y calcula por separado los controles de la herramienta. No modifica
catálogos clínicos, traducciones ni estados de revisión.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from contextlib import contextmanager
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Iterable
import csv
import hashlib
import io
import json
import re
import unicodedata

SCHEMA = "agl50-reconciliation/1"
BASE_COMMIT = "7897e9a1b7e18f69e16cb7fa2e879e73cf32d2c0"
ASSIGNMENT = "AG-L50-20261205"
CLINICAL_STATUS = "CLINICALLY_PENDING"
RELEASE_STATUS = "NO_GO_CLINICAL_RELEASE"
EXPECTED_PACKAGES = {
    "EMERGENCY_AG_L50_REVISION_IDIOMAS_20261205.zip": {
        "size": 616500,
        "sha256": "77b9cb3ddf3762a8ef88e960b808d1664ebff2d5a1528ec64a5c058c80cf8598",
        "role": "source",
    },
    "ANTIGRAVITY_AG-L50-20261205_ENTREGA_FINAL.zip": {
        "size": 280546,
        "sha256": "ae69911d63b8171ccb457c529b3883958a72441611031d342fad6d1b2d6c4216",
        "role": "return",
    },
}
LANGUAGE_LABELS = {
    "de": "alemán",
    "ar": "árabe",
    "zh": "chino simplificado",
    "ko": "coreano",
    "hi": "hindi",
    "id": "indonesio",
    "ja": "japonés",
    "ru": "ruso",
    "tr": "turco",
    "es": "español",
    "en": "inglés",
    "pt": "portugués",
    "fr": "francés",
}
BLOCK_FIELDS = [
    "id", "modulo", "idioma", "bloque", "senales", "advertencia_fuente",
    "estado", "impacto", "fragmento_original", "fragmento_borrador",
    "traduccion_propuesta", "motivo_o_evidencia",
]
MODULE_FIELDS = [
    "id", "modulo", "idioma", "total_bloques", "bloques_alerta",
    "bloques_con_advertencia", "sha256_origen", "estado_modulo",
    "bloques_cotejados", "observacion_titulo", "dictamen",
]
VALID_STATES = {"CONFORME", "CORREGIR", "DUDA", "PENDIENTE"}
IMPACTS = ("cambia la conducta", "dificulta la comprensión", "estilo")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def json_bytes(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode("utf-8")


def load_json_bytes(data: bytes) -> Any:
    return json.loads(data.decode("utf-8-sig"))


def clean(value: Any) -> str:
    return "" if value is None else str(value)


def strip_bom(text: str) -> str:
    return text[1:] if text.startswith("﻿") else text


@contextmanager
def open_package(path: str | Path, role: str):
    """Abre un ZIP o directorio sin extraer ni ejecutar contenido alguno."""
    root = Path(path).expanduser().resolve()
    if not root.exists():
        raise FileNotFoundError(f"No existe el paquete {role}: {root}")
    package = {"path": root, "role": role, "is_dir": root.is_dir()}
    if root.is_dir():
        package["names"] = {
            p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()
        }
        package["handle"] = None
    else:
        try:
            handle = __import__("zipfile").ZipFile(root)
        except Exception as exc:
            raise ValueError(f"El paquete {role} no es un ZIP legible: {root}: {exc}") from exc
        package["handle"] = handle
        package["names"] = {i.filename for i in handle.infolist() if not i.is_dir()}

    def read(name: str) -> bytes:
        name = name.replace("\\", "/")
        pure = Path(name)
        if pure.is_absolute() or ".." in pure.parts:
            raise ValueError(f"Ruta interna no permitida: {name}")
        if root.is_dir():
            target = (root / pure).resolve()
            if root not in target.parents and target != root:
                raise ValueError(f"Ruta fuera del paquete: {name}")
            if not target.is_file():
                raise FileNotFoundError(f"Falta {name} en {root}")
            return target.read_bytes()
        try:
            return package["handle"].read(name)
        except KeyError as exc:
            raise FileNotFoundError(f"Falta {name} en {root}") from exc

    package["read"] = read
    try:
        yield package
    finally:
        if package["handle"] is not None:
            package["handle"].close()


def package_identity(package: dict) -> dict:
    path: Path = package["path"]
    result = {
        "role": package["role"],
        "path": str(path),
        "name": path.name,
        "kind": "directory" if package["is_dir"] else "zip",
    }
    if not package["is_dir"]:
        actual = {"size": path.stat().st_size, "sha256": sha256_file(path)}
        result.update(actual)
        expected = EXPECTED_PACKAGES.get(path.name)
        if expected:
            result["expected_sha256"] = expected["sha256"]
            result["expected_size"] = expected["size"]
            result["declared_hash_matches"] = (
                actual["sha256"] == expected["sha256"] and actual["size"] == expected["size"]
            )
        else:
            result["declared_hash_matches"] = None
    else:
        result["declared_hash_matches"] = None
    return result


def read_csv_package(package: dict, name: str, required_fields: list[str]) -> tuple[list[dict], list[str]]:
    text = strip_bom(package["read"](name).decode("utf-8-sig"))
    reader = csv.DictReader(io.StringIO(text, newline=""))
    fields = reader.fieldnames or []
    missing = [field for field in required_fields if field not in fields]
    if missing:
        raise ValueError(f"{name}: faltan columnas obligatorias: {', '.join(missing)}")
    rows = []
    for record_number, row in enumerate(reader, start=1):
        row = dict(row)
        row["_csv_record"] = record_number
        row["_csv_line_end"] = reader.line_num
        if None in row:
            row["_extra_cells"] = row.pop(None)
        rows.append(row)
    return rows, fields


_MANIFEST_LINE = re.compile(r"^([0-9a-fA-F]{64})[ \t]+(.+?)(?: \((\d+) bytes\))?$")


def verify_manifest(package: dict, manifest_name: str) -> dict:
    if manifest_name not in package["names"]:
        raise FileNotFoundError(f"Falta {manifest_name} en {package['path']}")
    text = package["read"](manifest_name).decode("utf-8-sig")
    entries = []
    malformed = []
    for line_number, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        match = _MANIFEST_LINE.match(line.strip())
        if not match:
            malformed.append({"line": line_number, "text": line})
            continue
        digest, name, size = match.groups()
        entries.append({
            "name": name,
            "sha256": digest.lower(),
            "size": int(size) if size is not None else None,
        })
    checks = []
    all_ok = not malformed
    for entry in entries:
        check = dict(entry)
        name = entry["name"]
        if name not in package["names"]:
            check.update(ok=False, error="ausente")
            all_ok = False
        else:
            data = package["read"](name)
            actual_size = len(data)
            actual_hash = sha256_bytes(data)
            size_ok = entry["size"] is None or entry["size"] == actual_size
            hash_ok = entry["sha256"] == actual_hash
            check.update(
                ok=size_ok and hash_ok,
                actual_size=actual_size,
                actual_sha256=actual_hash,
                size_ok=size_ok,
            )
            if not check["ok"]:
                all_ok = False
        checks.append(check)
    listed = {entry["name"] for entry in entries}
    extras = sorted(package["names"] - listed - {manifest_name})
    return {
        "file": manifest_name,
        "entries": len(entries),
        "ok": all_ok,
        "malformed": malformed,
        "unlisted_files": extras,
        "checks": checks,
    }


def _text_from_html(fragment: str) -> str:
    class Parser(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.parts: list[str] = []

        def handle_data(self, data):
            self.parts.append(data)

        def handle_starttag(self, tag, attrs):
            if tag in {"br", "p", "div", "tr"}:
                self.parts.append("\n")

    parser = Parser()
    parser.feed(fragment)
    parser.close()
    return "".join(parser.parts).strip()


def parse_ficha_warnings(html_text: str) -> dict[int, dict]:
    """Extrae las precauciones ya vinculadas a un bloque en las fichas offline."""
    warnings: dict[int, dict] = {}
    article_pattern = re.compile(r'<article\b[^>]*\bid="b(\d+)"[^>]*>(.*?)</article>', re.I | re.S)
    for article in article_pattern.finditer(html_text):
        block = int(article.group(1))
        body = article.group(2)
        aside = re.search(
            r'<aside\b[^>]*class="[^"]*\bcaution\b[^"]*"[^>]*>(.*?)</aside>',
            body,
            re.I | re.S,
        )
        if not aside:
            continue
        caution = aside.group(1)
        pairs = re.findall(r"<h4\b[^>]*>(.*?)</h4>\s*<p\b[^>]*>(.*?)</p>", caution, re.I | re.S)
        note_en = ""
        note_target = ""
        for heading, paragraph in pairs:
            heading_text = _text_from_html(heading)
            paragraph_text = _text_from_html(paragraph)
            if "Nota de revisión" in heading_text or not note_en:
                if not note_en:
                    note_en = paragraph_text
                else:
                    note_target = paragraph_text
            else:
                note_target = paragraph_text
        link = re.search(r'<a\b[^>]*\bhref="([^"]+)"', caution, re.I | re.S)
        warnings[block] = {
            "note_en": note_en,
            "note_target": note_target,
            "url": __import__("html").unescape(link.group(1)) if link else "",
        }
    return warnings


def verify_dictamen_counts(text: str, summary: dict) -> dict:
    """Contrasta las cifras declaradas en el dictamen con las tablas devueltas."""
    if not text.strip():
        return {"present": False, "observed": {}, "matches": {}, "all_match": None}
    patterns = {
        "modules": r"Módulos cotejados:\*\*\s*\*\*(\d+)\s*/\s*\d+",
        "blocks": r"Bloques cotejados:\*\*\s*\*\*(\d+)\s*/\s*\d+",
        "conforme": r"`CONFORME`:\*\*\s*(\d+)",
        "corregir": r"`CORREGIR`:\*\*\s*(\d+)",
        "cambia la conducta": r"`cambia la conducta`:\s*\*\*(\d+)\*\*",
        "dificulta la comprensión": r"`dificulta la comprensión`:\s*\*\*(\d+)\*\*",
        "estilo": r"`estilo`:\s*\*\*(\d+)\*\*",
        "duda": r"`DUDA`:\*\*\s*(\d+)",
    }
    observed = {}
    for key, pattern in patterns.items():
        match = re.search(pattern, text, re.I)
        observed[key] = int(match.group(1)) if match else None
    expected = {
        "modules": summary["modules"],
        "blocks": summary["blocks"],
        "conforme": summary["conforme"],
        "corregir": summary["corregir"],
        "cambia la conducta": summary["impacts"]["cambia la conducta"],
        "dificulta la comprensión": summary["impacts"]["dificulta la comprensión"],
        "estilo": summary["impacts"]["estilo"],
        "duda": summary["duda"],
    }
    matches = {key: observed[key] is not None and observed[key] == value for key, value in expected.items()}
    return {
        "present": True,
        "observed": observed,
        "expected": expected,
        "matches": matches,
        "all_match": all(matches.values()),
        "parsed_all": all(value is not None for value in observed.values()),
    }


def digits(text: str) -> list[str]:
    return re.findall(r"\d+", text)


def signs(text: str) -> list[str]:
    normalized = text.replace("≥", ">=").replace("≤", "<=").replace("->", "→")
    return re.findall(r">=|<=|[<>±%]", normalized)


def _sign_tokens_with_spans(text: str) -> list[tuple[str, int, int]]:
    chars: list[str] = []
    positions: list[int] = []
    i = 0
    while i < len(text):
        if text.startswith("->", i):
            chars.append("→")
            positions.append(i)
            i += 2
        elif text[i] == "≥":
            chars.extend(">=")
            positions.extend([i, i])
            i += 1
        elif text[i] == "≤":
            chars.extend("<=")
            positions.extend([i, i])
            i += 1
        else:
            chars.append(text[i])
            positions.append(i)
            i += 1
    normalized = "".join(chars)
    result = []
    for match in re.finditer(r">=|<=|[<>±%]", normalized):
        start = positions[match.start()]
        end = positions[match.end() - 1] + 1
        result.append((match.group(), start, end))
    return result


def _digit_tokens_with_spans(text: str) -> list[tuple[str, int, int]]:
    return [(m.group(), m.start(), m.end()) for m in re.finditer(r"\d+", text)]


def _clause_spans(text: str) -> list[tuple[int, int]]:
    spans = []
    start = 0
    boundary = re.compile(r"\n+|(?<=[.!?。！？؛।])\s+")
    for match in boundary.finditer(text):
        end = match.start()
        if end > start:
            spans.append((start, end))
        start = match.end()
    if start < len(text):
        spans.append((start, len(text)))
    return spans or ([(0, len(text))] if text else [])


def _clause_for_token(spans: list[tuple[int, int]], start: int, end: int) -> int | None:
    for index, (clause_start, clause_end) in enumerate(spans):
        if start >= clause_start and end <= clause_end:
            return index
    for index, (clause_start, clause_end) in enumerate(spans):
        if start < clause_end and end > clause_start:
            return index
    return None


def literal_clause_evidence(source: str, target: str, kind: str) -> list[dict]:
    """Localiza el contexto de origen y destino de las cifras/signos distintos.

    Los opcodes de una reordenación pueden estar muy separados. Se agrupan todas
    las posiciones no iguales y, cuando una lengua no tiene equivalente literal
    (p. ej. «ten-minute» frente a «10-Minuten»), la cláusula ausente se aproxima
    por la posición relativa del cambio en el otro texto. Nunca se presenta esa
    aproximación como una alineación lingüística demostrada.
    """
    if kind == "cifras":
        source_tokens = _digit_tokens_with_spans(source)
        target_tokens = _digit_tokens_with_spans(target)
    else:
        source_tokens = _sign_tokens_with_spans(source)
        target_tokens = _sign_tokens_with_spans(target)
    if [token[0] for token in source_tokens] == [token[0] for token in target_tokens]:
        return []
    source_clauses = _clause_spans(source)
    target_clauses = _clause_spans(target)
    matcher = SequenceMatcher(
        a=[token[0] for token in source_tokens],
        b=[token[0] for token in target_tokens],
        autojunk=False,
    )
    operations = []
    source_changed = []
    target_changed = []
    for operation, i1, i2, j1, j2 in matcher.get_opcodes():
        if operation == "equal":
            continue
        operations.append(operation)
        source_changed.extend(source_tokens[i1:i2])
        target_changed.extend(target_tokens[j1:j2])
    source_indexes = list(dict.fromkeys(
        index for index in (
            _clause_for_token(source_clauses, token[1], token[2]) for token in source_changed
        ) if index is not None
    ))
    target_indexes = list(dict.fromkeys(
        index for index in (
            _clause_for_token(target_clauses, token[1], token[2]) for token in target_changed
        ) if index is not None
    ))
    alignment = "literal"
    if not source_indexes and source_clauses and target_changed:
        first, last = target_changed[0][1], target_changed[-1][2]
        ratio = ((first + last) / 2) / max(1, len(target))
        source_indexes = [min(len(source_clauses) - 1, int(ratio * len(source_clauses)))]
        alignment = "cláusula de origen aproximada por posición relativa del cambio"
    if not target_indexes and target_clauses and source_changed:
        first, last = source_changed[0][1], source_changed[-1][2]
        ratio = ((first + last) / 2) / max(1, len(source))
        target_indexes = [min(len(target_clauses) - 1, int(ratio * len(target_clauses)))]
        alignment = "cláusula de destino aproximada por posición relativa del cambio"
    source_text = "\n".join(source[source_clauses[index][0]:source_clauses[index][1]] for index in source_indexes)
    target_text = "\n".join(target[target_clauses[index][0]:target_clauses[index][1]] for index in target_indexes)
    if not source_text:
        source_text = source
        alignment = "sin cláusula de origen localizada; se muestra el bloque completo"
    if not target_text:
        target_text = target
        alignment = "sin cláusula de destino localizada; se muestra el bloque completo"
    return [{
        "kind": kind,
        "operation": "+".join(dict.fromkeys(operations)),
        "source_values": [token[0] for token in source_changed],
        "target_values": [token[0] for token in target_changed],
        "source_clause": source_text,
        "target_clause": target_text,
        "alignment": alignment,
    }]


def literal_controls(source: str, target: str) -> dict:
    digit_changed = digits(source) != digits(target)
    sign_changed = signs(source) != signs(target)
    evidence = []
    if digit_changed:
        evidence.extend(literal_clause_evidence(source, target, "cifras"))
    if sign_changed:
        evidence.extend(literal_clause_evidence(source, target, "signos"))
    return {
        "digits": digit_changed,
        "signs": sign_changed,
        "any": digit_changed or sign_changed,
        "category": (
            "ambas" if digit_changed and sign_changed
            else "cifras" if digit_changed
            else "signos" if sign_changed
            else "ninguna"
        ),
        "source_digit_groups": digits(source),
        "target_digit_groups": digits(target),
        "source_signs": signs(source),
        "target_signs": signs(target),
        "clauses": evidence,
    }


def _normal_text(text: str) -> str:
    return " ".join(unicodedata.normalize("NFC", text).split())


def fragment_control(fragment: str, full_text: str) -> dict:
    """Coteja fragmentos literales y abreviaturas sin castigar los puntos suspensivos."""
    if not fragment.strip():
        return {"present": False, "status": "vacio", "requires_review": False, "detail": "Sin fragmento"}
    fragment_normalized = _normal_text(fragment)
    full_normalized = _normal_text(full_text)
    if fragment_normalized in full_normalized:
        return {"present": True, "status": "literal", "requires_review": False, "detail": "Fragmento literal"}
    cleaned = re.sub(
        r"\s*\[(?:nota_canonica_en:[^\]]*|repetido[^\]]*|>\s*\d+\s+comas)\]\s*$",
        "",
        fragment_normalized,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\s*\[(?:nota_canonica_en:[^\]]*|repetido[^\]]*|>\s*\d+\s+comas)\]\s*",
        " ",
        cleaned,
        flags=re.I,
    )
    chunks = [chunk.strip() for chunk in re.split(r"\.{3}|…", cleaned) if chunk.strip()]
    if chunks and all(chunk in full_normalized for chunk in chunks):
        return {
            "present": True,
            "status": "abreviado",
            "requires_review": False,
            "detail": "Fragmento abreviado; todos sus tramos están en el texto de partida",
        }
    matcher = SequenceMatcher(a=cleaned, b=full_normalized, autojunk=False)
    matched = sum(block.size for block in matcher.get_matching_blocks())
    coverage = matched / max(1, len(cleaned))
    status = "abreviado_no_literal" if coverage >= 0.85 else "no_localizado"
    return {
        "present": True,
        "status": status,
        "requires_review": True,
        "literal_coverage": round(coverage, 4),
        "detail": (
            "Fragmento no literal; revisar la abreviatura o su correspondencia"
            if status == "abreviado_no_literal"
            else "El fragmento no se localiza en el texto de partida"
        ),
    }


def _parse_key(row: dict) -> tuple[str, str, str, int] | None:
    try:
        block = int(clean(row.get("bloque")).strip())
    except (TypeError, ValueError):
        return None
    if block < 1:
        return None
    task_id = clean(row.get("id")).strip()
    module = clean(row.get("modulo")).strip()
    language = clean(row.get("idioma")).strip()
    if not task_id or not module or not language:
        return None
    return task_id, module, language, block


def _module_key(row: dict) -> tuple[str, str, str] | None:
    task_id = clean(row.get("id")).strip()
    module = clean(row.get("modulo")).strip()
    language = clean(row.get("idioma")).strip()
    if not task_id or not module or not language:
        return None
    return task_id, module, language


def _task_map(tasks: list[dict]) -> dict[str, dict]:
    return {task["id"]: task for task in tasks}


def _load_repeat_index(path: str | Path) -> tuple[dict[str, list[dict]], dict]:
    source_path = Path(path).expanduser().resolve()
    if source_path.is_dir():
        source_path = source_path / "source.json"
    data = load_json_bytes(source_path.read_bytes())
    if isinstance(data, dict) and "source" in data and isinstance(data["source"], dict):
        data = data["source"]
    if not isinstance(data, dict):
        raise ValueError(f"Índice de repetidos no válido: {source_path}")
    index: dict[str, list[dict]] = defaultdict(list)
    module_shas = {}
    for module, entry in data.items():
        if not isinstance(entry, dict) or not isinstance(entry.get("blocks"), list):
            continue
        module_shas[module] = entry.get("sha")
        for block_number, text in enumerate(entry["blocks"], start=1):
            index[str(text)].append({
                "module": module,
                "block": block_number,
                "title": entry.get("title", ""),
                "path": entry.get("path", ""),
                "sha256": entry.get("sha"),
            })
    return index, {
        "path": str(source_path),
        "sha256": sha256_file(source_path),
        "modules": len(module_shas),
        "blocks": sum(len(v) for v in index.values()),
        "module_shas": module_shas,
    }


def _load_catalog(path: str | Path, languages: Iterable[str]) -> dict:
    """Carga un catálogo posterior de tipo workbench, PARES o reconciliation.json."""
    catalog_path = Path(path).expanduser().resolve()
    if catalog_path.is_dir() and (catalog_path / "PARES.json").is_file():
        data = load_json_bytes((catalog_path / "PARES.json").read_bytes())
        return {"kind": "PARES", "path": str(catalog_path), "data": data}
    if catalog_path.is_dir():
        source_file = catalog_path / "source.json"
        if not source_file.is_file():
            raise FileNotFoundError(f"El catálogo {catalog_path} no contiene source.json ni PARES.json")
        source = load_json_bytes(source_file.read_bytes())
        drafts = {}
        for language in languages:
            language_file = catalog_path / f"{language}.json"
            if language_file.is_file():
                drafts[language] = load_json_bytes(language_file.read_bytes())
        return {
            "kind": "workbench",
            "path": str(catalog_path),
            "source": source,
            "drafts": drafts,
            "source_sha256": sha256_file(source_file),
        }
    data = load_json_bytes(catalog_path.read_bytes())
    if isinstance(data, dict) and "records" in data:
        return {"kind": "reconciliation", "path": str(catalog_path), "data": data}
    if isinstance(data, dict) and "source" in data:
        data = data["source"]
    return {"kind": "source", "path": str(catalog_path), "source": data, "drafts": {}, "source_sha256": sha256_file(catalog_path)}


def _catalog_entry(catalog: dict, task: dict, language: str) -> dict:
    kind = catalog["kind"]
    if kind == "PARES":
        current_task = _task_map(catalog["data"]["tareas"]).get(task["id"])
        if not current_task:
            return {"source_available": False, "draft_available": False}
        return {
            "source_available": True,
            "source_title": current_task["origen"].get("title", ""),
            "source_blocks": current_task["origen"].get("blocks", []),
            "source_sha256": current_task["origen"].get("sha256"),
            "draft_available": True,
            "draft_title": current_task.get("borrador", {}).get("title", ""),
            "draft_blocks": current_task.get("borrador", {}).get("blocks", []),
        }
    if kind == "reconciliation":
        records = [r for r in catalog["data"].get("records", []) if r.get("task_id") == task["id"]]
        if not records:
            return {"source_available": False, "draft_available": False}
        first = records[0]
        return {
            "source_available": True,
            "source_title": first.get("module_title", {}).get("original", ""),
            "source_blocks": [r.get("original", {}).get("text", "") for r in sorted(records, key=lambda r: r["block"])],
            "draft_available": True,
            "draft_title": first.get("module_title", {}).get("draft", ""),
            "draft_blocks": [r.get("draft", {}).get("text", "") for r in sorted(records, key=lambda r: r["block"])],
        }
    source = catalog.get("source", {}).get(task["modulo"])
    draft_doc = catalog.get("drafts", {}).get(language, {}).get(task["modulo"])
    result = {"source_available": source is not None, "draft_available": draft_doc is not None}
    if source:
        result.update(
            source_title=source.get("title", ""),
            source_blocks=source.get("blocks", []),
            source_sha256=source.get("sha"),
        )
    if draft_doc:
        result.update(draft_title=draft_doc.get("title", ""), draft_blocks=draft_doc.get("blocks", []))
    return result


def _version_for_record(catalog: dict | None, task: dict, block: int, state: str, proposal: str) -> dict | None:
    if not catalog:
        return None
    entry = _catalog_entry(catalog, task, task["idioma"])
    original = task["origen"]["blocks"][block - 1]
    draft = task["borrador"]["blocks"][block - 1]
    source_blocks = entry.get("source_blocks", [])
    draft_blocks = entry.get("draft_blocks", [])
    source_available = bool(entry.get("source_available")) and block <= len(source_blocks)
    draft_available = bool(entry.get("draft_available")) and block <= len(draft_blocks)
    current_original = source_blocks[block - 1] if source_available else None
    current_draft = draft_blocks[block - 1] if draft_available else None
    original_changed = None if not source_available else current_original != original
    draft_changed = None if not draft_available else current_draft != draft
    if not source_available:
        change_status = "NO_EN_CATALOGO_O_BLOQUE_AUSENTE"
    elif state == "CORREGIR":
        if draft_available and proposal and current_draft == proposal:
            change_status = "YA_PRESENTE_EN_CATALOGO"
        elif draft_available and current_draft == draft:
            change_status = "SIGUE_PROPUESTA"
        elif draft_available:
            change_status = "CATALOGO_DIVERGENTE"
        else:
            change_status = "BORRADOR_NO_APORTADO"
    elif state == "CONFORME":
        if not draft_available:
            change_status = "BORRADOR_NO_APORTADO"
        elif current_draft == draft:
            change_status = "CONFORME_VIGENTE"
        else:
            change_status = "CONFORME_PERO_CATALOGO_CAMBIO"
    elif state == "DUDA":
        change_status = "DUDA_REQUIERE_REVISION"
    else:
        change_status = "SIN_PROPUESTA_O_PENDIENTE"
    requires_review = bool(
        original_changed
        or change_status in {
            "NO_EN_CATALOGO_O_BLOQUE_AUSENTE",
            "CATALOGO_DIVERGENTE",
            "CONFORME_PERO_CATALOGO_CAMBIO",
            "DUDA_REQUIERE_REVISION",
        }
        or (draft_changed and state == "CONFORME")
    )
    return {
        "catalog_kind": catalog["kind"],
        "source_available": source_available,
        "draft_available": draft_available,
        "current_original": current_original,
        "current_draft": current_draft,
        "original_changed": original_changed,
        "draft_changed": draft_changed,
        "change_status": change_status,
        "requires_review": requires_review,
    }


def _add_issue(issues: list[dict], level: str, code: str, message: str, **context):
    item = {"level": level, "code": code, "message": message}
    item.update({key: value for key, value in context.items() if value is not None})
    issues.append(item)


def reconcile(
    source_path: str | Path,
    return_path: str | Path,
    *,
    duplicates_from: str | Path | None = None,
    catalog_path: str | Path | None = None,
) -> dict:
    issues: list[dict] = []
    with open_package(source_path, "partida") as source_pkg, open_package(return_path, "retorno") as return_pkg:
        source_identity = package_identity(source_pkg)
        return_identity = package_identity(return_pkg)
        if source_identity.get("declared_hash_matches") is False:
            _add_issue(issues, "error", "paquete_partida_sha", "El ZIP de partida no coincide con el tamaño/SHA-256 oficial")
        if return_identity.get("declared_hash_matches") is False:
            _add_issue(issues, "error", "paquete_retorno_sha", "El ZIP de retorno no coincide con el tamaño/SHA-256 oficial")
        source_manifest = verify_manifest(source_pkg, "SHA256SUMS.txt")
        return_manifest = verify_manifest(return_pkg, "SHA256SUMS_ENTREGA.txt")
        if not source_manifest["ok"]:
            _add_issue(issues, "error", "manifiesto_partida", "Hay entradas inválidas en el manifiesto de partida")
        if not return_manifest["ok"]:
            _add_issue(issues, "error", "manifiesto_retorno", "Hay entradas inválidas en el manifiesto de retorno")
        if source_manifest["unlisted_files"]:
            _add_issue(issues, "error", "archivos_sin_manifiesto_partida", f"Archivos no declarados en el manifiesto de partida: {', '.join(source_manifest['unlisted_files'])}")
        if return_manifest["unlisted_files"]:
            _add_issue(issues, "error", "archivos_sin_manifiesto_retorno", f"Archivos no declarados en el manifiesto de retorno: {', '.join(return_manifest['unlisted_files'])}")

        pares = load_json_bytes(source_pkg["read"]("PARES.json"))
        tasks = pares.get("tareas")
        if not isinstance(tasks, list) or not tasks:
            raise ValueError("PARES.json no contiene la lista de tareas")
        task_by_id = _task_map(tasks)
        if len(task_by_id) != len(tasks):
            _add_issue(issues, "error", "tareas_duplicadas", "PARES.json contiene identificadores de tarea duplicados")
        source_block_rows, source_block_fields = read_csv_package(source_pkg, "RESULTADOS_BLOQUES.csv", BLOCK_FIELDS)
        source_module_rows, source_module_fields = read_csv_package(source_pkg, "RESULTADOS_MODULOS.csv", MODULE_FIELDS)
        return_block_rows, return_block_fields = read_csv_package(return_pkg, "RESULTADOS_BLOQUES.csv", BLOCK_FIELDS)
        return_module_rows, return_module_fields = read_csv_package(return_pkg, "RESULTADOS_MODULOS.csv", MODULE_FIELDS)
        dictamen = return_pkg["read"]("DICTAMEN_AG_L50_20261205.md").decode("utf-8-sig") if "DICTAMEN_AG_L50_20261205.md" in return_pkg["names"] else ""

        assignment = clean(pares.get("encargo"))
        base_commit = clean(pares.get("sha_base"))
        if assignment != ASSIGNMENT:
            _add_issue(issues, "aviso", "encargo_distinto", f"Encargo {assignment or 'sin ID'}; se esperaba {ASSIGNMENT} para este lote")
        if base_commit != BASE_COMMIT:
            _add_issue(issues, "error", "base_documental", f"PARES declara base {base_commit or 'vacía'}, no {BASE_COMMIT}")
        if dictamen:
            if assignment and assignment not in dictamen:
                _add_issue(issues, "error", "dictamen_encargo", "El dictamen no menciona el encargo de PARES")
            if base_commit and base_commit not in dictamen and base_commit != BASE_COMMIT:
                _add_issue(issues, "aviso", "dictamen_base", "El dictamen no reproduce la base declarada en PARES")
        else:
            _add_issue(issues, "aviso", "dictamen_ausente", "No se encontró el dictamen en el ZIP de retorno")

        source_template_blocks = {}
        for row in source_block_rows:
            key = _parse_key(row)
            if key is None:
                _add_issue(issues, "error", "fila_partida_invalida", "Fila de bloques de partida con clave inválida", csv_record=row["_csv_record"])
                continue
            if key in source_template_blocks:
                _add_issue(issues, "error", "fila_partida_duplicada", "Clave duplicada en RESULTADOS_BLOQUES.csv de partida", task_id=key[0], module=key[1], language=key[2], block=key[3])
                continue
            source_template_blocks[key] = row
        source_template_modules = {}
        for row in source_module_rows:
            key = _module_key(row)
            if key is None:
                _add_issue(issues, "error", "modulo_partida_invalido", "Fila de módulos de partida con clave inválida", csv_record=row["_csv_record"])
                continue
            if key in source_template_modules:
                _add_issue(issues, "error", "modulo_partida_duplicado", "Clave duplicada en RESULTADOS_MODULOS.csv de partida", task_id=key[0], module=key[1], language=key[2])
                continue
            source_template_modules[key] = row

        returned_blocks: dict[tuple, dict] = {}
        duplicate_return_rows = []
        foreign_rows = []
        for row in return_block_rows:
            key = _parse_key(row)
            valid = key is not None and key in source_template_blocks
            task = task_by_id.get(key[0]) if key else None
            if task and key[1:] != (task["modulo"], task["idioma"], key[3]):
                valid = False
            if not valid:
                foreign = {
                    "csv_record": row["_csv_record"],
                    "line_end": row["_csv_line_end"],
                    "id": clean(row.get("id")),
                    "module": clean(row.get("modulo")),
                    "language": clean(row.get("idioma")),
                    "block": clean(row.get("bloque")),
                }
                foreign_rows.append(foreign)
                _add_issue(issues, "error", "fila_ajena", "Fila del retorno sin correspondencia con tarea/módulo/idioma/bloque de partida", csv_record=row["_csv_record"], task_id=clean(row.get("id")), block=clean(row.get("bloque")))
                continue
            if key in returned_blocks:
                duplicate = {
                    "task_id": key[0],
                    "module": key[1],
                    "language": key[2],
                    "block": key[3],
                    "first_csv_record": returned_blocks[key]["row"]["_csv_record"],
                    "duplicate_csv_record": row["_csv_record"],
                    "line_end": row["_csv_line_end"],
                }
                duplicate_return_rows.append(duplicate)
                _add_issue(issues, "error", "fila_duplicada", "Clave duplicada en el retorno; se conserva solo la primera fila", task_id=key[0], module=key[1], language=key[2], block=key[3], csv_record=row["_csv_record"])
                continue
            returned_blocks[key] = {"row": row, "task": task}

        returned_modules: dict[tuple, dict] = {}
        duplicate_return_modules = []
        foreign_modules = []
        for row in return_module_rows:
            key = _module_key(row)
            task = task_by_id.get(key[0]) if key else None
            if not key or key not in source_template_modules or not task or key[1:] != (task["modulo"], task["idioma"]):
                foreign_modules.append({"csv_record": row["_csv_record"], "id": clean(row.get("id")), "module": clean(row.get("modulo")), "language": clean(row.get("idioma"))})
                _add_issue(issues, "error", "modulo_ajeno", "Fila de módulo ajena a la partida", task_id=clean(row.get("id")), csv_record=row["_csv_record"])
                continue
            if key in returned_modules:
                duplicate_return_modules.append({"task_id": key[0], "first_csv_record": returned_modules[key]["_csv_record"], "duplicate_csv_record": row["_csv_record"]})
                _add_issue(issues, "error", "modulo_duplicado", "Fila de módulo duplicada; se conserva solo la primera", task_id=key[0], csv_record=row["_csv_record"])
                continue
            returned_modules[key] = row

        ficha_warnings: dict[str, dict[int, dict]] = {}
        missing_fichas = []
        for task in tasks:
            ficha = clean(task.get("ficha"))
            if not ficha or ficha not in source_pkg["names"]:
                missing_fichas.append({"task_id": task["id"], "ficha": ficha})
                continue
            ficha_warnings[task["id"]] = parse_ficha_warnings(source_pkg["read"](ficha).decode("utf-8-sig"))
        if missing_fichas:
            _add_issue(issues, "aviso", "fichas_ausentes", f"No se pudieron leer {len(missing_fichas)} fichas; se usará PARES para las notas")

        repeat_index = {}
        repeat_meta = {"path": None, "modules": 0, "blocks": 0}
        if duplicates_from:
            repeat_index, repeat_meta = _load_repeat_index(duplicates_from)
        else:
            default_index = Path(__file__).resolve().parents[1] / "workbench" / "source.json"
            if default_index.is_file():
                repeat_index, repeat_meta = _load_repeat_index(default_index)
            else:
                # Reutilización fuera del repositorio: los 681 bloques siguen
                # dando una detección parcial de repeticiones, declarada como tal.
                partial: dict[str, list[dict]] = defaultdict(list)
                for task in tasks:
                    for number, text in enumerate(task["origen"]["blocks"], start=1):
                        partial[text].append({
                            "module": task["modulo"],
                            "block": number,
                            "title": task["origen"].get("title", ""),
                            "path": task["origen"].get("path", ""),
                            "sha256": task["origen"].get("sha256"),
                        })
                repeat_index = partial
                repeat_meta = {
                    "path": None,
                    "modules": len(tasks),
                    "blocks": sum(len(t["origen"]["blocks"]) for t in tasks),
                    "warning": "Indice parcial limitado a los bloques del encargo",
                }

        catalog = _load_catalog(catalog_path, sorted({task["idioma"] for task in tasks})) if catalog_path else None
        catalog_info = None
        if catalog:
            catalog_info = {"kind": catalog["kind"], "path": catalog["path"]}
            if "source_sha256" in catalog:
                catalog_info["source_sha256"] = catalog["source_sha256"]

        records = []
        modules = []
        for task in tasks:
            task_id = task["id"]
            module = task["modulo"]
            language = task["idioma"]
            origin = task["origen"]
            draft = task["borrador"]
            blocks = origin.get("blocks", [])
            draft_blocks = draft.get("blocks", [])
            if len(blocks) != len(draft_blocks):
                _add_issue(issues, "error", "longitud_pares", "Original y borrador tienen distinto número de bloques", task_id=task_id, module=module, language=language)
            module_key = (task_id, module, language)
            source_module_row = source_template_modules.get(module_key)
            return_module_row = returned_modules.get(module_key)
            if not source_module_row:
                _add_issue(issues, "error", "modulo_ausente_partida", "Falta la fila de módulo en la tabla de partida", task_id=task_id, module=module, language=language)
            else:
                expected_alert_blocks = ", ".join(
                    str(number) for number, flags in enumerate(draft.get("flags", []), start=1) if flags
                )
                if clean(source_module_row.get("bloques_alerta")) != expected_alert_blocks:
                    _add_issue(issues, "error", "alertas_modulo_partida", "La lista de bloques señalados no coincide con PARES", task_id=task_id, module=module, language=language)
                expected_warning_blocks = ", ".join(str(number) for number in sorted(ficha_warnings.get(task_id, {}))) or "—"
                if clean(source_module_row.get("bloques_con_advertencia")) != expected_warning_blocks:
                    _add_issue(issues, "error", "advertencias_modulo_partida", "La lista de advertencias del módulo no coincide con sus fichas", task_id=task_id, module=module, language=language)
                if clean(source_module_row.get("sha256_origen")) != clean(origin.get("sha256")):
                    _add_issue(issues, "error", "huella_modulo_partida", "La huella del módulo en la tabla de partida no coincide con PARES", task_id=task_id, module=module, language=language)
                if clean(source_module_row.get("total_bloques")) != str(len(blocks)):
                    _add_issue(issues, "error", "total_modulo_partida", "El total de bloques de la tabla de partida no coincide con PARES", task_id=task_id, module=module, language=language)
            if not return_module_row:
                _add_issue(issues, "aviso", "modulo_no_devuelto", "Módulo sin fila en el retorno", task_id=task_id, module=module, language=language)
            else:
                for field in ("total_bloques", "bloques_alerta", "bloques_con_advertencia", "sha256_origen"):
                    if source_module_row and clean(return_module_row.get(field)) != clean(source_module_row.get(field)):
                        _add_issue(issues, "error", "modulo_version_retorno", f"El retorno altera {field} respecto de la plantilla de partida", task_id=task_id, module=module, language=language)
                if clean(return_module_row.get("sha256_origen")) != clean(origin.get("sha256")):
                    _add_issue(issues, "error", "huella_modulo", "La huella del módulo en el retorno no coincide con PARES", task_id=task_id, module=module, language=language)
                try:
                    declared_total = int(clean(return_module_row.get("total_bloques")))
                    if declared_total != len(blocks):
                        _add_issue(issues, "error", "total_modulo", "El total de bloques del módulo no coincide con PARES", task_id=task_id, module=module, language=language)
                except ValueError:
                    _add_issue(issues, "error", "total_modulo", "Total de bloques no numérico", task_id=task_id, module=module, language=language)
                try:
                    declared_reviewed = int(clean(return_module_row.get("bloques_cotejados")))
                    if declared_reviewed < 0 or declared_reviewed > len(blocks):
                        _add_issue(issues, "error", "cotejo_modulo", "Bloques cotejados fuera del total del módulo", task_id=task_id, module=module, language=language)
                    if clean(return_module_row.get("estado_modulo")) == "COMPLETO" and declared_reviewed != len(blocks):
                        _add_issue(issues, "error", "modulo_completo_incompleto", "El módulo se declara COMPLETO con bloques sin cotejar", task_id=task_id, module=module, language=language)
                except ValueError:
                    _add_issue(issues, "error", "cotejo_modulo", "Bloques cotejados no numérico", task_id=task_id, module=module, language=language)
            for number, text in enumerate(blocks, start=1):
                if repeat_index.get(text):
                    # Comprueba también que el catálogo usado para repetidos
                    # sigue representando la misma versión de origen.
                    for position in repeat_index[text]:
                        if position["module"] == module and position["block"] == number:
                            if position.get("sha256") and position.get("sha256") != origin.get("sha256"):
                                _add_issue(issues, "error", "indice_version", "El índice de repetidos tiene otra huella para el módulo", task_id=task_id, module=module, language=language, block=number)
                            break
            current_entry = _catalog_entry(catalog, task, language) if catalog else None
            module_version = None
            if catalog:
                current_blocks = current_entry.get("source_blocks", []) if current_entry else []
                current_drafts = current_entry.get("draft_blocks", []) if current_entry else []
                module_version = {
                    "source_available": bool(current_entry and current_entry.get("source_available")),
                    "current_title": current_entry.get("source_title") if current_entry else None,
                    "current_draft_title": current_entry.get("draft_title") if current_entry else None,
                    "current_block_count": len(current_blocks) if current_entry and current_entry.get("source_available") else None,
                    "current_draft_block_count": len(current_drafts) if current_entry and current_entry.get("draft_available") else None,
                    "block_count_changed": len(current_blocks) != len(blocks) if current_entry and current_entry.get("source_available") else None,
                    "title_changed": (
                        current_entry.get("source_title") != origin.get("title", "")
                        if current_entry and current_entry.get("source_available") else None
                    ),
                    "draft_title_changed": (
                        current_entry.get("draft_title") != draft.get("title", "")
                        if current_entry and current_entry.get("draft_available") else None
                    ),
                    "extra_current_blocks": current_blocks[len(blocks):] if current_entry and current_entry.get("source_available") and len(current_blocks) > len(blocks) else [],
                }
            module_record = {
                "task_id": task_id,
                "module": module,
                "language": language,
                "language_label": LANGUAGE_LABELS.get(language, language),
                "original_title": origin.get("title", ""),
                "draft_title": draft.get("title", ""),
                "title_observation": clean(return_module_row.get("observacion_titulo")) if return_module_row else "",
                "verdict": clean(return_module_row.get("dictamen")) if return_module_row else "",
                "module_status": clean(return_module_row.get("estado_modulo")) if return_module_row else "NO_DEVUELTO",
                "declared_reviewed_blocks": clean(return_module_row.get("bloques_cotejados")) if return_module_row else "",
                "total_blocks": len(blocks),
                "source_sha256": origin.get("sha256", ""),
                "source_path": origin.get("path", ""),
                "source_refs": origin.get("refs", []),
                "ficha": task.get("ficha", ""),
                "antigravity_blocks_alert": clean(return_module_row.get("bloques_alerta")) if return_module_row else "",
                "version": module_version,
                "counts": {},
            }
            modules.append(module_record)

            for number in range(1, len(blocks) + 1):
                key = (task_id, module, language, number)
                returned = returned_blocks.get(key)
                source_row = source_template_blocks.get(key)
                if not source_row:
                    _add_issue(issues, "error", "bloque_ausente_partida", "Falta el bloque en la tabla de partida", task_id=task_id, module=module, language=language, block=number)
                row = returned["row"] if returned else None
                record_issues = []
                if not row:
                    _add_issue(record_issues, "aviso", "bloque_no_devuelto", "Bloque sin fila en el retorno", task_id=task_id, module=module, language=language, block=number)
                elif source_row:
                    for field in ("senales", "advertencia_fuente"):
                        if clean(row.get(field)) != clean(source_row.get(field)):
                            _add_issue(record_issues, "error", "bloque_campo_partida", f"El retorno altera {field} del bloque respecto de la plantilla", task_id=task_id, module=module, language=language, block=number)
                state = clean(row.get("estado")).strip() if row else "NO_DEVUELTO"
                if row and state not in VALID_STATES:
                    _add_issue(record_issues, "error", "estado_invalido", f"Estado desconocido: {state}", task_id=task_id, block=number)
                impact = clean(row.get("impacto")).strip() if row else ""
                if state == "CORREGIR" and impact not in IMPACTS:
                    _add_issue(record_issues, "error", "impacto_invalido", f"Impacto no reconocido: {impact}", task_id=task_id, block=number)
                if state in {"CONFORME", "DUDA", "PENDIENTE"} and impact:
                    _add_issue(record_issues, "aviso", "impacto_en_estado", "Hay impacto cumplimentado en un estado que no es CORREGIR", task_id=task_id, block=number)
                original_text = blocks[number - 1]
                draft_text = draft_blocks[number - 1] if number <= len(draft_blocks) else ""
                proposal = clean(row.get("traduccion_propuesta")) if row else ""
                reason = clean(row.get("motivo_o_evidencia")) if row else ""
                if state == "CORREGIR" and not proposal.strip():
                    _add_issue(record_issues, "error", "correccion_sin_texto", "CORREGIR sin traducción propuesta", task_id=task_id, module=module, language=language, block=number)
                if state == "CORREGIR" and not reason.strip():
                    _add_issue(record_issues, "aviso", "correccion_sin_motivo", "CORREGIR sin motivo o evidencia", task_id=task_id, block=number)
                source_fragment = clean(row.get("fragmento_original")) if row else ""
                draft_fragment = clean(row.get("fragmento_borrador")) if row else ""
                source_fragment_check = fragment_control(source_fragment, original_text)
                draft_fragment_check = fragment_control(draft_fragment, draft_text)
                if source_fragment_check["requires_review"]:
                    _add_issue(record_issues, "aviso", "fragmento_original", source_fragment_check["detail"], task_id=task_id, module=module, language=language, block=number)
                if draft_fragment_check["requires_review"]:
                    _add_issue(record_issues, "aviso", "fragmento_borrador", draft_fragment_check["detail"], task_id=task_id, module=module, language=language, block=number)
                warning = ficha_warnings.get(task_id, {}).get(number)
                warning_declared = clean(row.get("advertencia_fuente")).strip().upper() == "SÍ" if row else False
                if warning_declared and not warning:
                    warning = {
                        "note_en": clean(task.get("nota_canonica_en")),
                        "note_target": "",
                        "url": "",
                    }
                    _add_issue(record_issues, "error", "advertencia_sin_ficha", "La advertencia declarada no se pudo recuperar de la ficha", task_id=task_id, block=number)
                if warning and not warning_declared:
                    _add_issue(record_issues, "aviso", "advertencia_no_declarada", "La ficha contiene una advertencia no marcada en el retorno", task_id=task_id, block=number)
                if warning:
                    warning = dict(warning)
                    warning["canonical_note_matches"] = warning.get("note_en", "") == clean(task.get("nota_canonica_en"))
                    if not warning["canonical_note_matches"]:
                        _add_issue(record_issues, "error", "nota_canonica", "La nota de la ficha no coincide con PARES", task_id=task_id, block=number)
                    warning["declared_in_return"] = warning_declared
                risk = literal_controls(original_text, proposal) if state == "CORREGIR" and proposal.strip() else None
                repeats = []
                if state == "CORREGIR":
                    for position in repeat_index.get(original_text, []):
                        if position["module"] == module and position["block"] == number:
                            continue
                        repeats.append(position)
                version = _version_for_record(catalog, task, number, state, proposal) if catalog else None
                human_reasons = []
                if state == "DUDA":
                    human_reasons.append("DUDA de Antigravity")
                if risk and risk["any"]:
                    human_reasons.append("diferencia literal de cifras/signos")
                if repeats:
                    human_reasons.append("original repetido en otra posición")
                if warning:
                    human_reasons.append("advertencia entre fuentes")
                if source_fragment_check["requires_review"] or draft_fragment_check["requires_review"]:
                    human_reasons.append("fragmento no literal")
                if version and version["requires_review"]:
                    human_reasons.append("versión posterior distinta")
                record = {
                    "key": f"{task_id}|{module}|{language}|{number}",
                    "assignment": assignment,
                    "task_id": task_id,
                    "module": module,
                    "language": language,
                    "language_label": LANGUAGE_LABELS.get(language, language),
                    "block": number,
                    "returned": row is not None,
                    "csv_record": row["_csv_record"] if row else None,
                    "csv_line_end": row["_csv_line_end"] if row else None,
                    "state": state,
                    "impact": impact,
                    "original": {
                        "text": original_text,
                        "sha256": origin.get("sha256", ""),
                        "path": origin.get("path", ""),
                        "refs": origin.get("refs", []),
                    },
                    "draft": {
                        "text": draft_text,
                        "automatic_flags": draft.get("flags", [])[number - 1] if number <= len(draft.get("flags", [])) else [],
                        "reported_signals": clean(row.get("senales")) if row else "",
                    },
                    "proposal": {
                        "text": proposal,
                        "reason": reason,
                        "source_fragment": source_fragment,
                        "draft_fragment": draft_fragment,
                    },
                    "warning": warning,
                    "warning_declared_in_return": warning_declared,
                    "antigravity": {
                        "state": state,
                        "impact": impact,
                        "reason": reason,
                        "source_fragment": source_fragment,
                        "draft_fragment": draft_fragment,
                    },
                    "repeat": {
                        "count": len(repeats),
                        "positions": repeats,
                        "apply_to": {
                            "task_id": task_id,
                            "module": module,
                            "language": language,
                            "block": number,
                        },
                        "note": "La propuesta solo corresponde a la posición asignada; las repeticiones son referencias de cotejo, no destinos de aplicación.",
                    },
                    "literal_checks": risk,
                    "fragment_checks": {
                        "original": source_fragment_check,
                        "draft": draft_fragment_check,
                    },
                    "version": version,
                    "human_review_reasons": human_reasons,
                    "issues": record_issues,
                }
                records.append(record)
                issues.extend(record_issues)
            module_records = [record for record in records if record["task_id"] == task_id]
            module_record["counts"] = {
                "returned": sum(1 for record in module_records if record["returned"]),
                "conforme": sum(1 for record in module_records if record["state"] == "CONFORME"),
                "corregir": sum(1 for record in module_records if record["state"] == "CORREGIR"),
                "duda": sum(1 for record in module_records if record["state"] == "DUDA"),
                "pendiente": sum(1 for record in module_records if record["state"] == "PENDIENTE"),
                "no_devuelto": sum(1 for record in module_records if not record["returned"]),
                "literal_differences": sum(1 for record in module_records if record["literal_checks"] and record["literal_checks"]["any"]),
                "repeated_originals": sum(1 for record in module_records if record["repeat"]["count"]),
                "warnings": sum(1 for record in module_records if record["warning"]),
            }
            if return_module_row and clean(return_module_row.get("bloques_cotejados")).strip().isdigit():
                declared_reviewed = int(clean(return_module_row.get("bloques_cotejados")).strip())
                if declared_reviewed != module_record["counts"]["returned"]:
                    _add_issue(issues, "aviso", "cotejo_no_coincide", f"El módulo declara {declared_reviewed} bloques cotejados y el retorno contiene {module_record['counts']['returned']}", task_id=task_id, module=module, language=language)

        corrections = [record for record in records if record["state"] == "CORREGIR"]
        literal = [record["literal_checks"] for record in corrections if record["literal_checks"]]
        repeated_count = sum(1 for record in corrections if record["repeat"]["count"])
        warnings_count = sum(1 for record in records if record["warning"])
        title_observations = sum(1 for module in modules if module["title_observation"].strip())
        states = Counter(record["state"] for record in records)
        impacts = Counter(record["impact"] for record in corrections)
        versions = [record["version"] for record in records if record["version"]]
        version_summary = {
            "checked": bool(catalog),
            "original_changed": sum(1 for version in versions if version["original_changed"] is True),
            "draft_changed": sum(1 for version in versions if version["draft_changed"] is True),
            "already_present": sum(1 for version in versions if version["change_status"] == "YA_PRESENTE_EN_CATALOGO"),
            "still_proposed": sum(1 for version in versions if version["change_status"] == "SIGUE_PROPUESTA"),
            "divergent": sum(1 for version in versions if version["change_status"] == "CATALOGO_DIVERGENTE"),
            "requires_review": sum(1 for version in versions if version["requires_review"]),
        }
        summary = {
            "modules": len(tasks),
            "blocks": len(records),
            "returned_blocks": sum(1 for record in records if record["returned"]),
            "coverage_percent": round(100 * sum(1 for record in records if record["returned"]) / max(1, len(records)), 2),
            "conforme": states.get("CONFORME", 0),
            "corregir": states.get("CORREGIR", 0),
            "propuestas": len(corrections),
            "duda": states.get("DUDA", 0),
            "pendiente": states.get("PENDIENTE", 0),
            "no_devueltos": sum(1 for record in records if not record["returned"]),
            "corrections_without_text": sum(1 for record in corrections if not record["proposal"]["text"].strip()),
            "impacts": {impact: impacts.get(impact, 0) for impact in IMPACTS},
            "literal_differences": {
                "total": sum(1 for item in literal if item["any"]),
                "digits": sum(1 for item in literal if item["digits"]),
                "signs": sum(1 for item in literal if item["signs"]),
                "both": sum(1 for item in literal if item["digits"] and item["signs"]),
                "digits_only": sum(1 for item in literal if item["digits"] and not item["signs"]),
                "signs_only": sum(1 for item in literal if item["signs"] and not item["digits"]),
            },
            "repeated_original_proposals": repeated_count,
            "warnings": warnings_count,
            "title_observations": title_observations,
            "duplicate_return_rows": len(duplicate_return_rows),
            "duplicate_return_modules": len(duplicate_return_modules),
            "foreign_rows": len(foreign_rows),
            "foreign_modules": len(foreign_modules),
            "missing_modules": sum(1 for module in modules if module["module_status"] == "NO_DEVUELTO"),
            "fragment_review": {
                "original": sum(1 for record in records if record["fragment_checks"]["original"]["requires_review"]),
                "draft": sum(1 for record in records if record["fragment_checks"]["draft"]["requires_review"]),
            },
            "versions": version_summary,
            "errors": sum(1 for issue in issues if issue["level"] == "error"),
            "warnings_qa": sum(1 for issue in issues if issue["level"] == "aviso"),
            "human_review_records": sum(1 for record in records if record["human_review_reasons"]),
        }
        dictamen_checks = verify_dictamen_counts(dictamen, summary)
        if dictamen_checks["present"] and dictamen_checks["parsed_all"] and not dictamen_checks["all_match"]:
            _add_issue(issues, "error", "dictamen_cifras", "Las cifras del dictamen no coinciden con las dos tablas devueltas")
            summary["errors"] += 1
        elif dictamen_checks["present"] and not dictamen_checks["parsed_all"]:
            _add_issue(issues, "aviso", "dictamen_cifras_incompleto", "No se pudieron leer todas las cifras declaradas en el dictamen")
            summary["warnings_qa"] += 1
        metadata = {
            "schema": SCHEMA,
            "assignment": assignment,
            "base_commit": base_commit,
            "expected_base_commit": BASE_COMMIT,
            "clinical_status": CLINICAL_STATUS,
            "release_status": RELEASE_STATUS,
            "runtime_allowed": False,
            "source_package": source_identity,
            "return_package": return_identity,
            "source_manifest": {
                **{k: v for k, v in source_manifest.items() if k != "checks"},
                "failed_checks": [check for check in source_manifest["checks"] if not check["ok"]],
            },
            "return_manifest": {
                **{k: v for k, v in return_manifest.items() if k != "checks"},
                "failed_checks": [check for check in return_manifest["checks"] if not check["ok"]],
            },
            "dictamen_present": bool(dictamen),
            "dictamen_checks": dictamen_checks,
            "duplicates_index": repeat_meta,
            "catalog": catalog_info,
            "source_table_rows": len(source_block_rows),
            "source_module_rows": len(source_module_rows),
            "return_table_rows": len(return_block_rows),
            "return_module_rows": len(return_module_rows),
            "source_block_fields": source_block_fields,
            "return_block_fields": return_block_fields,
            "source_module_fields": source_module_fields,
            "return_module_fields": return_module_fields,
            "duplicate_rows": duplicate_return_rows,
            "duplicate_modules": duplicate_return_modules,
            "foreign_rows": foreign_rows,
            "foreign_modules": foreign_modules,
            "missing_fichas": missing_fichas,
        }
        return {
            "metadata": metadata,
            "summary": summary,
            "modules": modules,
            "records": records,
            "issues": issues,
        }


CSV_FIELDS = [
    "assignment", "task_id", "module", "language", "block", "state", "impact",
    "original_title", "draft_title", "original_sha256", "original_path", "original",
    "draft", "proposal", "reason", "antigravity_source_fragment",
    "antigravity_draft_fragment", "literal_digits", "literal_signs",
    "literal_category", "source_digit_groups", "target_digit_groups",
    "source_signs", "target_signs", "repeated_original", "repeat_count",
    "repeat_positions", "apply_to", "warning_note_en", "warning_note_target",
    "warning_url", "source_fragment_status", "draft_fragment_status",
    "original_changed", "draft_changed", "current_original", "current_draft",
    "version_change_status", "version_requires_review", "human_review_reasons",
    "returned", "csv_record", "issues",
]


def record_to_csv_row(record: dict, module: dict) -> dict:
    risk = record["literal_checks"]
    version = record["version"]
    repeat = record["repeat"]
    warning = record["warning"] or {}
    return {
        "assignment": record["assignment"],
        "task_id": record["task_id"],
        "module": record["module"],
        "language": record["language"],
        "block": record["block"],
        "state": record["state"],
        "impact": record["impact"],
        "original_title": module["original_title"],
        "draft_title": module["draft_title"],
        "original_sha256": record["original"]["sha256"],
        "original_path": record["original"]["path"],
        "original": record["original"]["text"],
        "draft": record["draft"]["text"],
        "proposal": record["proposal"]["text"],
        "reason": record["proposal"]["reason"],
        "antigravity_source_fragment": record["proposal"]["source_fragment"],
        "antigravity_draft_fragment": record["proposal"]["draft_fragment"],
        "literal_digits": bool(risk and risk["digits"]),
        "literal_signs": bool(risk and risk["signs"]),
        "literal_category": risk["category"] if risk else "no_evaluado",
        "source_digit_groups": json.dumps(risk["source_digit_groups"], ensure_ascii=False) if risk else "[]",
        "target_digit_groups": json.dumps(risk["target_digit_groups"], ensure_ascii=False) if risk else "[]",
        "source_signs": json.dumps(risk["source_signs"], ensure_ascii=False) if risk else "[]",
        "target_signs": json.dumps(risk["target_signs"], ensure_ascii=False) if risk else "[]",
        "repeated_original": bool(repeat["count"]),
        "repeat_count": repeat["count"],
        "repeat_positions": json.dumps(repeat["positions"], ensure_ascii=False, sort_keys=True),
        "apply_to": json.dumps(repeat["apply_to"], ensure_ascii=False, sort_keys=True),
        "warning_note_en": warning.get("note_en", ""),
        "warning_note_target": warning.get("note_target", ""),
        "warning_url": warning.get("url", ""),
        "source_fragment_status": record["fragment_checks"]["original"]["status"],
        "draft_fragment_status": record["fragment_checks"]["draft"]["status"],
        "original_changed": version["original_changed"] if version else "",
        "draft_changed": version["draft_changed"] if version else "",
        "current_original": version["current_original"] if version and version["current_original"] is not None else "",
        "current_draft": version["current_draft"] if version and version["current_draft"] is not None else "",
        "version_change_status": version["change_status"] if version else "NO_COMPROBADO",
        "version_requires_review": version["requires_review"] if version else False,
        "human_review_reasons": json.dumps(record["human_review_reasons"], ensure_ascii=False),
        "returned": record["returned"],
        "csv_record": record["csv_record"] if record["csv_record"] is not None else "",
        "issues": json.dumps([issue["code"] for issue in record["issues"]], ensure_ascii=False),
    }


def csv_bytes(rows: list[dict], fields: list[str]) -> bytes:
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore", lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue().encode("utf-8")


def module_lookup(modules: list[dict]) -> dict[str, dict]:
    return {module["task_id"]: module for module in modules}