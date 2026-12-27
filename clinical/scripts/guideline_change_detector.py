#!/usr/bin/env python3
"""Busca cambios publicados en las guías que cita cada módulo, desde su última revisión.

Consulta PubMed (correcciones, retractaciones y guías nuevas del mismo tema) y NICE (fecha de
actualización). Solo informa: no renueva módulos, no edita el canon ni el registro. Un fallo
de consulta nunca se presenta como «sin cambios».

Uso: python3 clinical/scripts/guideline_change_detector.py --output CARPETA [--module ID ...]
Sale con 0 si completó todas las consultas y con 2 si alguna falló.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
NICE = "https://www.nice.org.uk/guidance/"
APPROVED_HOSTS = frozenset({"eutils.ncbi.nlm.nih.gov", "www.nice.org.uk"})
MAX_BYTES = 20_000_000
BATCH = 40
ATTEMPTS = 6
# Lo señalado por este detector no cuenta como anotado hasta que alguien lo recoja en otro sitio.
OWN_REPORTS = "DETECTOR_CAMBIOS_GUIAS"
# PubMed puede tardar en indexar: se mira también lo entrado poco antes de la revisión.
INDEXING_MARGIN = dt.timedelta(days=30)

CHANGED = "con cambios que revisar"
UNCHANGED = "sin cambios detectados"
INCOMPLETE = "comprobación incompleta"
UNCHECKABLE = "sin fuente comprobable"

NOTICES = {"EIN": "corrección", "RIN": "retractación", "ECI": "expresión de preocupación",
           "UIN": "actualización", "RPI": "retractada y republicada"}
NOT_GUIDANCE = {"Letter", "Comment", "Editorial", "News", "Published Erratum"}
GUIDANCE = ('(guideline*[ti] OR consensus[ti] OR recommendation*[ti] OR statement[ti] '
            'OR "practice guideline"[pt] OR guideline[pt])')
GUIDANCE_TITLE = re.compile(r"guideline|consensus|recommendation|statement", re.I)
SOCIETY = re.compile(r"\b(?:american|european|international|british|canadian|spanish|world)\b[\w\s,'/-]*?"
                     r"\b(?:association|society|college|academy|council|organi[sz]ation|federation)\b"
                     r"(?: (?:of|for) [\w\s-]+)?|\bheart rhythm society\b", re.I)
GENERIC = frozenset("""
    about acute adult adults advice american approach based best care campaign cardio-thoracic child children clinical
    clinicians collaboration college committee consensus council critical critically days developed diagnosis emergency
    european evaluation evidence evidence-based executive expert first focused force from group guidance guideline guidelines
    healthcare hospital initial international intervention issues joint management medicine method officer paediatric patients
    patient pediatric performance personnel physicians practice prevention professionals recommendation recommendations
    report revised science scientific setting society statement summary surgery surviving system task team their therapy
    treatment update updated using version with working
""".split())
DOI = re.compile(r"10\.\d{4,9}/[^\s\[\]|;,\"<>*`{}\\]+")
NICE_CODE = re.compile(r"\b(?:NG|CG|QS)\d{1,4}\b|(?<=nice\.org\.uk/guidance/)(?:ng|cg|qs)\d{1,4}\b")


class SourceError(RuntimeError):
    """La fuente no respondió o respondió algo que no se puede interpretar."""


class PageMoved(SourceError):
    """La página ya no está en su dirección: guía retirada, sustituida o movida."""


class _RejectRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def checked_url(url: str) -> str:
    parts = urllib.parse.urlsplit(url)
    if (parts.scheme != "https" or parts.hostname not in APPROVED_HOSTS or parts.username is not None
            or parts.password is not None or parts.port not in (None, 443)):
        raise ValueError("Destino no aprobado")
    return url


class Client:
    """Peticiones espaciadas a los dos únicos destinos aprobados, sin seguir redirecciones."""

    def __init__(self) -> None:
        self._opener = urllib.request.build_opener(_RejectRedirects())
        self._last: dict[str, float] = {}

    def _get(self, url: str, data: bytes | None, pause: float) -> str:
        request = urllib.request.Request(checked_url(url), data=data,  # noqa: S310 - destino validado
                                         headers={"User-Agent": "guideline-change-detector/1.0"})
        host, problem = urllib.parse.urlsplit(url).hostname, "sin respuesta"
        for attempt in range(ATTEMPTS):
            time.sleep(max(0.0, self._last.get(host, 0.0) + pause * 2 ** attempt - time.monotonic()))
            try:
                with self._opener.open(request, timeout=60) as response:
                    body = response.read(MAX_BYTES + 1)
                if len(body) > MAX_BYTES:
                    raise SourceError("respuesta demasiado grande")
                return body.decode("utf-8", errors="replace")
            except urllib.error.HTTPError as error:
                problem = f"HTTP {error.code}"
                if error.code in (301, 302, 303, 307, 308, 404, 410):
                    raise PageMoved(problem) from error
                if error.code != 429 and error.code < 500:
                    break
            except OSError as error:
                problem = type(error).__name__
            finally:
                self._last[host] = time.monotonic()
        raise SourceError(problem)

    def pubmed(self, tool: str, params: dict) -> str:
        data = urllib.parse.urlencode({"db": "pubmed", **params}, doseq=True).encode()
        return self._get(f"{EUTILS}{tool}.fcgi", data, 1.0)

    def nice_page(self, code: str) -> str:
        return self._get(NICE + code.lower(), None, 1.0)


def extract_identifiers(text: str) -> tuple[set[str], set[str]]:
    dois = set()
    for raw in DOI.findall(text):
        doi = urllib.parse.unquote(raw).lower().rstrip(".:'")
        while doi.endswith(")") and doi.count(")") > doi.count("("):
            doi = doi[:-1].rstrip(".:'")
        dois.add(doi)
    return dois, {code.upper() for code in NICE_CODE.findall(text)}


def load_modules(root: Path) -> tuple[dict, str]:
    """Texto, registro y fuentes normalizadas de cada módulo, y todo lo anotado en clinical/."""
    registry = json.loads((root / "references/evidence-registry.json").read_text(encoding="utf-8"))["modules"]
    normalized = json.loads((root / "references/evidence-sources.json").read_text(encoding="utf-8"))
    sections: dict[str, str] = {}
    for path in sorted((root / "modules").rglob("*.md")):
        parts = re.split(r"(?m)^## ([a-z0-9-]+)[ \t]*$", path.read_text(encoding="utf-8"))
        for name, body in zip(parts[1::2], parts[2::2], strict=True):
            sections[name] = sections.get(name, "") + body
    texts = {name: sections.get(name, "") + json.dumps(entry, ensure_ascii=False)
             for name, entry in registry.items()}
    for source in normalized["sources"]:
        for name in source.get("modules", []):
            if name in texts:
                texts[name] += json.dumps(source, ensure_ascii=False)
    modules = {name: {"text": texts[name], "last_checked": dt.date.fromisoformat(entry["last_checked"])}
               for name, entry in registry.items()}
    documented = "\n".join(path.read_text(encoding="utf-8") for folder in ("modules", "qa", "references", "updates")
                           for path in sorted((root / folder).rglob("*"))
                           if path.suffix in (".md", ".json") and not path.name.startswith(OWN_REPORTS))
    return modules, documented


def _date(raw: str) -> dt.date | None:
    match = re.match(r"(\d{4})[/-](\d{2})[/-](\d{2})", raw)
    return dt.date(*map(int, match.groups())) if match else None


def _notice(tag: str, text: str) -> dict:
    doi = re.search(r"doi: (10\.\S+)", text)
    pmid = re.search(r"PMID: (\d+)", text)
    return {"kind": NOTICES[tag], "text": text, "doi": doi.group(1).rstrip(".").lower() if doi else None,
            "pmid": pmid.group(1) if pmid else None}


def parse_medline(text: str) -> list[dict]:
    records = []
    for block in re.split(r"\n(?=PMID- )", "\n" + text.replace("\r", "")):
        if not block.startswith("PMID- "):
            continue
        fields: dict[str, list[str]] = {}
        for line in re.sub(r"\n {6}", " ", block).splitlines():
            if line[4:6] == "- ":
                fields.setdefault(line[:4].strip(), []).append(re.sub(r"\s+", " ", line[6:]).strip())
        dois = {value[:-6].lower() for value in fields.get("LID", []) + fields.get("AID", [])
                if value.endswith(" [doi]")}
        records.append({"pmid": fields["PMID"][0], "title": " ".join(fields.get("TI", ["(sin título)"])),
                        "journal": fields.get("TA", [""])[0], "published": fields.get("DP", [""])[0], "entered": _date(fields.get("EDAT", [""])[0]),
                        "dois": dois, "types": set(fields.get("PT", [])),
                        "notices": [_notice(tag, value) for tag in NOTICES for value in fields.get(tag, [])]})
    return records


def parse_nice_date(html: str) -> dt.date:
    for label in ("Last updated", "Published"):
        match = re.search(label + r':(?:&nbsp;|\s)*<time[^>]*datetime="(\d{4}-\d{2}-\d{2})', html)
        if match:
            return dt.date.fromisoformat(match.group(1))
    raise SourceError("página de NICE sin fecha")


def read_json(text: str) -> dict:
    try:
        payload = json.loads(text)
    except ValueError as error:
        raise SourceError("respuesta no válida") from error
    if not isinstance(payload, dict) or "error" in payload:
        raise SourceError("PubMed devolvió un error")
    return payload


def _batches(values, size: int = BATCH) -> list[list[str]]:
    ordered = sorted(values)
    return [ordered[start:start + size] for start in range(0, len(ordered), size)]


def topic(title: str) -> set[str]:
    """Palabras del título que nombran el tema, sin sociedades ni términos genéricos."""
    words = re.findall(r"[a-z][a-z-]{3,}", SOCIETY.sub(" ", title).lower())
    return {word.replace("haem", "hem").replace("aemia", "emia") for word in words if word not in GENERIC}


def same_topic(one: set[str], other: set[str]) -> bool:
    """Coincide al menos el 60 % de las palabras del título más corto."""
    return bool(one and other) and len(one & other) >= 0.6 * min(len(one), len(other))


def _is_guidance(item: dict) -> bool:
    return bool({"Guideline", "Practice Guideline"} & item["types"] or GUIDANCE_TITLE.search(item["title"]))


class _PubMed:
    """Consultas por lotes. Lo que no se pudo consultar queda en ``failed``."""

    def __init__(self, client) -> None:
        self.client, self.failed, self.problems = client, set(), []

    def _attempt(self, label: str, batch: list[str], action):
        try:
            return action(batch)
        except SourceError as error:
            self.failed.update(batch)
            self.problems.append(f"{label}: {error} ({len(batch)} elementos)")
            return None

    def _search(self, term: str) -> list[str]:
        result = read_json(self.client.pubmed("esearch", {"retmode": "json", "retmax": "9999", "term": term}))
        found = result.get("esearchresult", {})
        pmids = found.get("idlist")
        if not isinstance(pmids, list) or int(found.get("count", -1)) != len(pmids):
            raise SourceError("búsqueda incompleta")
        return pmids

    def _fetch(self, pmids: list[str]) -> list[dict]:
        text = self.client.pubmed("efetch", {"rettype": "medline", "retmode": "text", "id": ",".join(pmids)})
        records = parse_medline(text)
        if {item["pmid"] for item in records} != set(pmids):
            raise SourceError("fichas incompletas")
        return records

    def by_doi(self, dois: set[str]) -> dict[str, dict]:
        def load(batch):
            pmids = self._search(" OR ".join(f'"{doi}"[doi]' for doi in batch))
            return self._fetch(pmids) if pmids else []
        found = {}
        for batch in _batches(dois):
            for item in self._attempt("PubMed, guías citadas", batch, load) or []:
                found.update({doi: item for doi in item["dois"] & set(batch)})
        return found

    def newer(self, cited: list[dict], since: dt.date, until: str = "3000/12/31") -> dict[str, list[dict]]:
        """Guías entradas en PubMed desde ``since`` en las revistas ya citadas, por guía citada del mismo tema."""
        guides = {item["pmid"]: item for item in cited if _is_guidance(item)}
        journals = " OR ".join(f'"{name}"[ta]' for name in sorted({item["journal"] for item in cited} - {""}))
        if not guides or not journals:
            return {}
        term = f"{GUIDANCE} AND ({journals}) AND {since:%Y/%m/%d}:{until}[edat]"
        pmids = self._attempt("PubMed, guías nuevas", sorted(guides), lambda _: self._search(term)) or []
        records = []
        for batch in _batches(pmids, 200):
            loaded = self._attempt("PubMed, fichas nuevas", batch, self._fetch)
            if loaded is None:  # Un candidato sin leer deja en duda todas las guías citadas.
                self.failed.update(guides)
            records += loaded or []
        topics = [(item, topic(item["title"])) for item in records]
        return {pmid: [item for item, words in topics if same_topic(topic(guide["title"]), words)]
                for pmid, guide in guides.items()}


def _check_nice(codes: set[str], client) -> tuple[dict, dict]:
    dates, problems = {}, {}
    for code in sorted(codes):
        try:
            dates[code] = parse_nice_date(client.nice_page(code))
        except PageMoved:
            dates[code] = None
        except SourceError as error:
            problems[code] = f"NICE {code}: {error}"
    return dates, problems


def _known(text: str) -> tuple[set[str], set[str]]:
    return extract_identifiers(text)[0], set(re.findall(r"(?<!\d)\d{7,8}(?!\d)", text))


def _is_known(change: dict, known: tuple[set[str], set[str]]) -> bool:
    return change["doi"] in known[0] or change["pmid"] in known[1]


def cited_by_number(doi: str | None, text: str) -> bool:
    """El módulo nombra la corrección sin DOI: «correction 1485», «Correction notices ehad776»."""
    code = re.split(r"[./]", doi)[-1].lstrip("0") if doi else ""
    if len(code) < 3:
        return False
    # Un número suelto puede ser una página: tiene que ir justo detrás de «correction».
    gap = r"\s+" if code.isdigit() else r"\b[^\n]{0,80}?\b"
    return re.search(rf"(?:correction|erratum|corrección)(?: notices?)?{gap}0*{re.escape(code)}\b", text, re.I) is not None


def _article_changes(item: dict, source: str) -> list[dict]:
    changes = [{**notice, "source": source} for notice in item["notices"]]
    if "Retracted Publication" in item["types"] and not any(n["kind"].startswith("retract") for n in item["notices"]):
        changes.append({"kind": "retractada", "text": item["title"], "doi": None, "pmid": None, "source": source})
    return changes


def _newer_changes(items: list[dict], source: str, since: dt.date) -> list[dict]:
    return [{"kind": "guía posterior del mismo tema", "text": f"{item['title']} ({item['published']})",
             "doi": min(item["dois"], default=None), "pmid": item["pmid"], "source": source}
            for item in items
            if not item["types"] & NOT_GUIDANCE and item["entered"] is not None and item["entered"] >= since]


def _nice_changes(codes: set[str], dates: dict, checked: dt.date) -> list[dict]:
    changes = []
    for code in sorted(codes & set(dates)):
        date = dates[code]
        if date is None or date > checked:
            text = "ya no está en su página: retirada, sustituida o movida" if date is None \
                else f"actualizada el {date:%d/%m/%Y}, después de la revisión"
            changes.append({"kind": "NICE", "text": text, "doi": None, "pmid": None, "source": code})
    return changes


def _status(changes: list, failed: bool, checked: int) -> str:
    if changes:
        return CHANGED
    if failed:
        return INCOMPLETE
    return UNCHANGED if checked else UNCHECKABLE


def detect(modules: dict, documented: str, client) -> dict:
    cited = {name: extract_identifiers(entry["text"]) for name, entry in modules.items()}
    pubmed = _PubMed(client)
    earliest = min(entry["last_checked"] for entry in modules.values()) - INDEXING_MARGIN
    # NICE y PubMed son servidores distintos: a la vez, y cada uno con su propia pausa.
    with ThreadPoolExecutor(max_workers=1) as pool:
        nice = pool.submit(_check_nice, set().union(*(codes for _, codes in cited.values())), client)
        articles = pubmed.by_doi(set().union(*(dois for dois, _ in cited.values())))
        newer = pubmed.newer(list(articles.values()), earliest)
        dates, nice_problems = nice.result()
    everywhere = _known(documented)
    result = {}
    for name, entry in sorted(modules.items()):
        dois, codes = cited[name]
        own, since = _known(entry["text"]), entry["last_checked"] - INDEXING_MARGIN
        found = {}
        for doi in sorted(dois & set(articles)):
            item = articles[doi]
            for change in _article_changes(item, doi) + _newer_changes(newer.get(item["pmid"], []), doi, since):
                if not _is_known(change, own):
                    found.setdefault(change["doi"] or change["pmid"] or change["text"], change)
        noted = {key for key, change in found.items()
                 if _is_known(change, everywhere) or cited_by_number(change["doi"], entry["text"])}
        changes = [change for key, change in found.items() if key not in noted]
        changes += _nice_changes(codes, dates, entry["last_checked"])
        pmids = {articles[doi]["pmid"] for doi in dois & set(articles)}
        failed = sorted((dois | pmids) & pubmed.failed) + sorted(codes & set(nice_problems))
        result[name] = {
            "last_checked": entry["last_checked"].isoformat(),
            "status": _status(changes, bool(failed), len(pmids) + len(codes & set(dates))),
            "changes": changes,
            "documented": [change for key, change in found.items() if key in noted],
            "checked": sorted(dois & set(articles)) + sorted(codes & set(dates)),
            "not_found": sorted(dois - set(articles) - pubmed.failed),
            "failed": failed,
        }
    problems = pubmed.problems + list(nice_problems.values())
    return {"date": dt.datetime.now(dt.timezone.utc).date().isoformat(), "complete": not problems,
            "problems": problems, "modules": result}


def _lines(change: dict) -> str:
    link = f" · {change['doi'] or 'PMID ' + change['pmid']}" if change["doi"] or change["pmid"] else ""
    return f"- **{change['kind']}** de {change['source']}: {change['text']}{link}"


def render(report: dict) -> str:
    modules = report["modules"]
    lines = [f"# Cambios en las guías citadas · {report['date']}", "",
             "No renueva ningún módulo ni cambia el canon: señala qué hay que leer. «Sin cambios detectados» "
             "no equivale a revisado, porque solo cubre los DOI y las guías NICE que cita el módulo.", "",
             "| Estado | Módulos |", "|---|---|"]
    lines += [f"| {status} | {sum(item['status'] == status for item in modules.values())} |"
              for status in (CHANGED, INCOMPLETE, UNCHECKABLE, UNCHANGED)]
    if report["problems"]:
        lines += ["", "## Consultas fallidas", "", *(f"- {problem}" for problem in report["problems"])]
    for name, item in modules.items():
        if item["changes"]:
            lines += ["", f"## {name} · revisado el {item['last_checked']}", "", *map(_lines, item["changes"])]
    for status in (INCOMPLETE, UNCHECKABLE, UNCHANGED):
        names = [f"`{name}`" for name, item in modules.items() if item["status"] == status]
        if names:
            lines += ["", f"## {status.capitalize()}", "", ", ".join(names)]
    noted = [f"- `{name}`, {_lines(change)[2:]}" for name, item in modules.items() for change in item["documented"]]
    if noted:
        lines += ["", "## Ya anotado en el proyecto, sin su DOI en el módulo", "",
                  "Anotado no significa leído: puede constar como pendiente.", "", *noted]
    return "\n".join(lines) + "\n"


def write_report(report: dict, folder: Path) -> None:
    if folder.resolve().is_relative_to(ROOT):
        raise ValueError("El informe no se escribe dentro de clinical/")
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "cambios-guias.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (folder / "cambios-guias.md").write_text(render(report), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Busca cambios en las guías citadas. No renueva nada.")
    parser.add_argument("--output", type=Path, required=True, help="carpeta del informe, fuera de clinical/")
    parser.add_argument("--module", action="append", help="limita la búsqueda a este módulo; se puede repetir")
    args = parser.parse_args()
    modules, documented = load_modules(ROOT)
    unknown = set(args.module or []) - set(modules)
    if unknown:
        parser.error(f"módulos desconocidos: {', '.join(sorted(unknown))}")
    chosen = {name: entry for name, entry in modules.items() if not args.module or name in args.module}
    report = detect(chosen, documented, Client())
    write_report(report, args.output)
    print(render(report).split("\n## ")[0])
    return 0 if report["complete"] else 2


if __name__ == "__main__":
    sys.exit(main())
