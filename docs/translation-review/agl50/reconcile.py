"""CLI reproducible del comparador AG-L50.

Ejemplo PowerShell:
  python docs/translation-review/agl50/reconcile.py PARTIDA.zip RETORNO.zip --output SALIDA
"""
from __future__ import annotations

import argparse
from pathlib import Path
import subprocess
import sys
import webbrowser

try:
    from .core import ASSIGNMENT, BASE_COMMIT, CLINICAL_STATUS, RELEASE_STATUS, csv_bytes, json_bytes, module_lookup, reconcile, record_to_csv_row, CSV_FIELDS
    from .viewer import render_html
except ImportError:
    from core import ASSIGNMENT, BASE_COMMIT, CLINICAL_STATUS, RELEASE_STATUS, csv_bytes, json_bytes, module_lookup, reconcile, record_to_csv_row, CSV_FIELDS
    from viewer import render_html

EXPECTED_REAL = {
    "modules": 50,
    "blocks": 681,
    "conforme": 23,
    "propuestas": 658,
    "cambia la conducta": 373,
    "dificulta la comprensión": 244,
    "estilo": 41,
    "literal_total": 81,
    "literal_digits": 78,
    "literal_signs": 6,
    "literal_both": 3,
    "repeated_original_proposals": 117,
    "warnings": 4,
    "title_observations": 50,
}
TITLE_FIELDS = [
    "task_id", "module", "language", "language_label", "original_title",
    "draft_title", "title_observation", "verdict", "module_status",
    "total_blocks", "conforme", "corregir", "duda", "literal_differences",
    "repeated_originals", "source_sha256", "source_path", "ficha",
]


def repository_commit() -> str:
    repo = Path(__file__).resolve().parents[3]
    try:
        return subprocess.check_output(
            ["git", "-C", str(repo), "rev-parse", "HEAD"],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except Exception:
        return BASE_COMMIT


def observed_checks(summary: dict) -> dict:
    observed = {
        "modules": summary["modules"],
        "blocks": summary["blocks"],
        "conforme": summary["conforme"],
        "propuestas": summary["propuestas"],
        "cambia la conducta": summary["impacts"]["cambia la conducta"],
        "dificulta la comprensión": summary["impacts"]["dificulta la comprensión"],
        "estilo": summary["impacts"]["estilo"],
        "literal_total": summary["literal_differences"]["total"],
        "literal_digits": summary["literal_differences"]["digits"],
        "literal_signs": summary["literal_differences"]["signs"],
        "literal_both": summary["literal_differences"]["both"],
        "repeated_original_proposals": summary["repeated_original_proposals"],
        "warnings": summary["warnings"],
        "title_observations": summary["title_observations"],
    }
    return {
        "expected": EXPECTED_REAL,
        "observed": observed,
        "matches": {key: observed[key] == value for key, value in EXPECTED_REAL.items()},
        "all_match": all(observed[key] == value for key, value in EXPECTED_REAL.items()),
    }


def title_rows(modules: list[dict]) -> list[dict]:
    rows = []
    for module in modules:
        rows.append({
            "task_id": module["task_id"],
            "module": module["module"],
            "language": module["language"],
            "language_label": module["language_label"],
            "original_title": module["original_title"],
            "draft_title": module["draft_title"],
            "title_observation": module["title_observation"],
            "verdict": module["verdict"],
            "module_status": module["module_status"],
            "total_blocks": module["total_blocks"],
            "conforme": module["counts"].get("conforme", 0),
            "corregir": module["counts"].get("corregir", 0),
            "duda": module["counts"].get("duda", 0),
            "literal_differences": module["counts"].get("literal_differences", 0),
            "repeated_originals": module["counts"].get("repeated_originals", 0),
            "source_sha256": module["source_sha256"],
            "source_path": module["source_path"],
            "ficha": module["ficha"],
        })
    return rows


def _receipt(data: dict, primary_hashes: dict, command: str) -> str:
    summary = data["summary"]
    checks = data["metadata"]["observed_checks"]
    lines = [
        "# Recibo · comparador AG-L50",
        "",
        "Herramienta documental sin conexión. No aplica correcciones ni modifica catálogos, traducciones o textos clínicos.",
        f"Estado: `{CLINICAL_STATUS}` · `{RELEASE_STATUS}` · `runtime_allowed=false`.",
        "",
        "## Comando reproducible (PowerShell)",
        "",
        "```powershell",
        command,
        "```",
        "",
        "Abrir `index.html` directamente en el navegador; no requiere servidor ni red. `--open` puede lanzarlo al terminar; `--catalog CARPETA_WORKBENCH` contrasta una versión posterior.",
        "",
        "## Resultado observado con los ZIP reales",
        "",
        f"- Módulos: **{summary['modules']}**; bloques: **{summary['blocks']}**; cobertura devuelta: **{summary['returned_blocks']}/{summary['blocks']}**.",
        f"- Conformes: **{summary['conforme']}**; propuestas: **{summary['propuestas']}**; dudas: **{summary['duda']}**.",
        f"- Impactos: **{summary['impacts']['cambia la conducta']}** conducta, **{summary['impacts']['dificulta la comprensión']}** comprensión, **{summary['impacts']['estilo']}** estilo.",
        f"- Diferencias literales (unión): **{summary['literal_differences']['total']}**; afectan a cifras **{summary['literal_differences']['digits']}**, a signos **{summary['literal_differences']['signs']}**, a ambas **{summary['literal_differences']['both']}** (solo cifras {summary['literal_differences']['digits_only']}, solo signos {summary['literal_differences']['signs_only']}).",
        f"- Originales repetidos entre propuestas: **{summary['repeated_original_proposals']}**; advertencias entre fuentes: **{summary['warnings']}**; observaciones de título: **{summary['title_observations']}**.",
        f"- QA: **{summary['errors']}** errores, **{summary['warnings_qa']}** avisos; fragmentos por revisar: {summary['fragment_review']['original']} de original y {summary['fragment_review']['draft']} de borrador; filas duplicadas {summary['duplicate_return_rows']}, ajenas {summary['foreign_rows']}.",
        f"- Cotejo de cifras esperadas del lote: **{'TODO COINCIDE' if checks['all_match'] else 'HAY DIFERENCIAS'}**.",
        "",
        "## Entradas y huellas",
        "",
        f"- Partida: `{data['metadata']['source_package']['path']}` · {data['metadata']['source_package'].get('size', 'directorio')} bytes · SHA-256 `{data['metadata']['source_package'].get('sha256', 'no aplicable a directorio')}`.",
        f"- Retorno: `{data['metadata']['return_package']['path']}` · {data['metadata']['return_package'].get('size', 'directorio')} bytes · SHA-256 `{data['metadata']['return_package'].get('sha256', 'no aplicable a directorio')}`.",
        f"- Base PARES: `{data['metadata']['base_commit']}`; commit del generador: `{data['metadata']['repository_commit']}`.",
        f"- Índice de repetidos: `{data['metadata']['duplicates_index'].get('path')}` · SHA-256 `{data['metadata']['duplicates_index'].get('sha256', 'no aplicable')}`.",
        "",
        "## Archivos principales (SHA-256)",
        "",
    ]
    for name, digest in sorted(primary_hashes.items()):
        lines.append(f"- `{name}` · `{digest}`")
    lines.extend([
        "",
        "`manifest.json` añade tamaños y huellas de los entregables; `SHA256SUMS.txt` permite verificarlos. La PR, publicación, subida a Drive y comprobación en navegador quedan para el agente de publicación.",
        "",
    ])
    return "\n".join(lines)


def write_outputs(data: dict, output_dir: str | Path, *, source_argument: str, return_argument: str, open_after: bool = False) -> dict:
    output = Path(output_dir).expanduser().resolve()
    output.mkdir(parents=True, exist_ok=True)
    metadata = data["metadata"]
    metadata["repository_commit"] = repository_commit()
    metadata["observed_checks"] = observed_checks(data["summary"])
    modules = module_lookup(data["modules"])
    rows = [record_to_csv_row(record, modules[record["task_id"]]) for record in data["records"]]
    proposal_rows = [row for row, record in zip(rows, data["records"]) if record["state"] == "CORREGIR"]
    outputs = {
        "index.html": render_html(data),
        "reconciliation.json": json_bytes(data),
        "reconciliation.csv": csv_bytes(rows, CSV_FIELDS),
        "proposals.csv": csv_bytes(proposal_rows, CSV_FIELDS),
        "titles.csv": csv_bytes(title_rows(data["modules"]), TITLE_FIELDS),
    }
    for name, content in outputs.items():
        (output / name).write_bytes(content)
    primary_hashes = {name: __import__("hashlib").sha256(content).hexdigest() for name, content in outputs.items()}
    command = (
        "python docs/translation-review/agl50/reconcile.py "
        f'"{source_argument}" "{return_argument}" --output "<CARPETA_SALIDA>"'
    )
    receipt = _receipt(data, primary_hashes, command)
    (output / "receipt.md").write_text(receipt, encoding="utf-8", newline="\n")
    output_entries = []
    for name in sorted([*outputs, "receipt.md"]):
        path = output / name
        output_entries.append({"file": name, "size": path.stat().st_size, "sha256": __import__("hashlib").sha256(path.read_bytes()).hexdigest()})
    manifest = {
        "schema": "agl50-delivery-manifest/1",
        "assignment": metadata["assignment"],
        "base_commit": metadata["base_commit"],
        "repository_commit": metadata["repository_commit"],
        "clinical_status": CLINICAL_STATUS,
        "release_status": RELEASE_STATUS,
        "runtime_allowed": False,
        "inputs": {
            "source": metadata["source_package"],
            "return": metadata["return_package"],
            "duplicates_index": metadata["duplicates_index"],
            "catalog": metadata["catalog"],
        },
        "summary": data["summary"],
        "observed_checks": metadata["observed_checks"],
        "outputs": output_entries,
        "external_steps_pending": [
            "publicar rama y abrir PR en borrador",
            "depositar y verificar en Google Drive",
            "comprobar navegación, filtros y lectura en navegador",
        ],
    }
    (output / "manifest.json").write_bytes(json_bytes(manifest))
    checksum_entries = []
    for name in sorted([*outputs, "receipt.md", "manifest.json"]):
        path = output / name
        checksum_entries.append(f"{__import__('hashlib').sha256(path.read_bytes()).hexdigest()}  {name}")
    (output / "SHA256SUMS.txt").write_text("\n".join(checksum_entries) + "\n", encoding="utf-8", newline="\n")
    if open_after:
        webbrowser.open((output / "index.html").resolve().as_uri())
    return {"output": str(output), "summary": data["summary"], "checks": metadata["observed_checks"]}


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Reconcilia PARES y las dos tablas de Antigravity; genera HTML offline, JSON, CSV y recibo. No modifica el repositorio clínico.",
    )
    parser.add_argument("source", help="ZIP o directorio del paquete de partida")
    parser.add_argument("return_package", help="ZIP o directorio de la entrega de Antigravity")
    parser.add_argument("-o", "--output", required=True, help="Carpeta de salida para index.html, JSON/CSV y manifiestos")
    parser.add_argument("--duplicates-from", help="source.json/directorio workbench para detectar originales repetidos (por defecto, workbench/source.json del repositorio)")
    parser.add_argument("--catalog", help="Catálogo posterior: carpeta workbench con source.json e idiomas, carpeta con PARES.json o reconciliation.json")
    parser.add_argument("--open", action="store_true", help="Abrir index.html en el navegador al terminar; no usa red")
    parser.add_argument("--strict", action="store_true", help="Devolver código 3 si el informe contiene errores de integridad")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        data = reconcile(
            args.source,
            args.return_package,
            duplicates_from=args.duplicates_from,
            catalog_path=args.catalog,
        )
        result = write_outputs(
            data,
            args.output,
            source_argument=args.source,
            return_argument=args.return_package,
            open_after=args.open,
        )
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    summary = result["summary"]
    print(
        f"AG-L50: {summary['modules']} módulos, {summary['blocks']} bloques, "
        f"{summary['conforme']} conformes, {summary['propuestas']} propuestas, "
        f"{summary['literal_differences']['total']} diferencias literales, "
        f"{summary['repeated_original_proposals']} repetidos, {summary['warnings']} advertencias."
    )
    print(f"Cifras esperadas: {'COINCIDEN' if result['checks']['all_match'] else 'DIFIEREN'}; QA: {summary['errors']} errores, {summary['warnings_qa']} avisos.")
    print(f"Salida: {result['output']}")
    if args.strict and data["summary"]["errors"]:
        return 3
    return 0


if __name__ == "__main__":
    raise SystemExit(main())