from __future__ import annotations

import csv
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest

AREA = Path(__file__).resolve().parents[1]
if str(AREA) not in sys.path:
    sys.path.insert(0, str(AREA))

from agl50.core import (  # noqa: E402
    BASE_COMMIT,
    BLOCK_FIELDS,
    MODULE_FIELDS,
    csv_bytes,
    json_bytes,
    reconcile,
)
from agl50.reconcile import TITLE_FIELDS, write_outputs  # noqa: E402

TASK_ROOT = Path(__file__).resolve().parents[4]
REAL_INPUT = Path(os.environ.get("AGL50_TEST_INPUT", TASK_ROOT / "input"))
REAL_SOURCE = REAL_INPUT / "EMERGENCY_AG_L50_REVISION_IDIOMAS_20261205.zip"
REAL_RETURN = REAL_INPUT / "ANTIGRAVITY_AG-L50-20261205_ENTREGA_FINAL.zip"


def make_task(task_id: str, module: str, language: str, originals: list[str], drafts: list[str], *, title: str = "Título original", draft_title: str = "Título borrador", flags: list[list[str]] | None = None) -> dict:
    digest = hashlib.sha256("\n".join(originals).encode("utf-8")).hexdigest()
    return {
        "id": task_id,
        "modulo": module,
        "idioma": language,
        "origen": {
            "title": title,
            "blocks": originals,
            "sha256": digest,
            "path": "clinical/modules/synthetic.md",
            "refs": [],
        },
        "borrador": {
            "title": draft_title,
            "blocks": drafts,
            "flags": flags if flags is not None else [[] for _ in originals],
        },
        "nota_canonica_en": None,
        "ficha": f"fichas/{task_id}.html",
    }


def write_csv(path: Path, fields: list[str], rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_manifest(root: Path, name: str, *, with_sizes: bool) -> None:
    lines = []
    for path in sorted(root.rglob("*")):
        if not path.is_file() or path.name in {"SHA256SUMS.txt", "SHA256SUMS_ENTREGA.txt"}:
            continue
        relative = path.relative_to(root).as_posix()
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        line = f"{digest}  {relative}"
        if with_sizes:
            line += f" ({path.stat().st_size} bytes)"
        lines.append(line)
    (root / name).write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


class SyntheticBatch:
    def __init__(self, root: Path, tasks: list[dict]):
        self.root = root
        self.source = root / "source"
        self.returned = root / "return"
        self.tasks = tasks
        self.source.mkdir(parents=True)
        (self.source / "fichas").mkdir()
        self.returned.mkdir(parents=True)
        self.source_blocks = {}
        self.source_modules = {}
        self.return_blocks = {}
        self.return_modules = {}
        self.extra_return_blocks = []
        for task in tasks:
            (self.source / task["ficha"]).write_text("<html><body>Ficha sintética</body></html>", encoding="utf-8")
            alert_blocks = []
            previous_flags = []
            for number, flags in enumerate(task["borrador"]["flags"], start=1):
                key = (task["id"], task["modulo"], task["idioma"], number)
                self.source_blocks[key] = {
                    "id": task["id"],
                    "modulo": task["modulo"],
                    "idioma": task["idioma"],
                    "bloque": str(number),
                    "senales": " ".join(flags),
                    "advertencia_fuente": "",
                    "estado": "PENDIENTE",
                    "impacto": "",
                    "fragmento_original": "",
                    "fragmento_borrador": "",
                    "traduccion_propuesta": "",
                    "motivo_o_evidencia": "",
                }
                if flags:
                    alert_blocks.append(str(number))
                    previous_flags.append(flags)
            module_key = (task["id"], task["modulo"], task["idioma"])
            self.source_modules[module_key] = {
                "id": task["id"],
                "modulo": task["modulo"],
                "idioma": task["idioma"],
                "total_bloques": str(len(task["origen"]["blocks"])),
                "bloques_alerta": ", ".join(alert_blocks),
                "bloques_con_advertencia": "—",
                "sha256_origen": task["origen"]["sha256"],
                "estado_modulo": "PENDIENTE",
                "bloques_cotejados": "",
                "observacion_titulo": "",
                "dictamen": "",
            }

    def add_all_returns(self, *, state: str = "CORREGIR", impact: str = "estilo", proposal_prefix: str = "Propuesta") -> None:
        for key, source in self.source_blocks.items():
            row = dict(source)
            row.update({
                "estado": state,
                "impacto": impact if state == "CORREGIR" else "",
                "traduccion_propuesta": f"{proposal_prefix} {key[0]} {key[3]}" if state == "CORREGIR" else "",
                "motivo_o_evidencia": "Motivo sintético" if state == "CORREGIR" else "",
            })
            self.return_blocks[key] = row
        for key, source in self.source_modules.items():
            row = dict(source)
            row.update({
                "estado_modulo": "COMPLETO",
                "bloques_cotejados": source["total_bloques"],
                "observacion_titulo": "Observación sintética del título",
                "dictamen": "Dictamen sintético completo",
            })
            self.return_modules[key] = row

    def write(self) -> None:
        payload = {"encargo": "AG-L50-20261205", "sha_base": BASE_COMMIT, "tareas": self.tasks}
        (self.source / "PARES.json").write_bytes(json_bytes(payload))
        write_csv(self.source / "RESULTADOS_BLOQUES.csv", BLOCK_FIELDS, list(self.source_blocks.values()))
        write_csv(self.source / "RESULTADOS_MODULOS.csv", MODULE_FIELDS, list(self.source_modules.values()))
        write_manifest(self.source, "SHA256SUMS.txt", with_sizes=False)
        return_rows = list(self.return_blocks.values()) + list(self.extra_return_blocks)
        write_csv(self.returned / "RESULTADOS_BLOQUES.csv", BLOCK_FIELDS, return_rows)
        write_csv(self.returned / "RESULTADOS_MODULOS.csv", MODULE_FIELDS, list(self.return_modules.values()))
        (self.returned / "DICTAMEN_AG_L50_20261205.md").write_text(
            f"# Dictamen sintético\n\nEncargo `AG-L50-20261205`; base `{BASE_COMMIT}`.\n",
            encoding="utf-8",
        )
        write_manifest(self.returned, "SHA256SUMS_ENTREGA.txt", with_sizes=True)

    def reconcile(self, **kwargs):
        self.write()
        return reconcile(self.source, self.returned, **kwargs)


class RealBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not REAL_SOURCE.is_file() or not REAL_RETURN.is_file():
            raise unittest.SkipTest("Los ZIP reales no están disponibles en este entorno")
        cls.temp = tempfile.TemporaryDirectory()
        cls.output = Path(cls.temp.name) / "salida-1"
        cls.data = reconcile(REAL_SOURCE, REAL_RETURN)
        cls.result = write_outputs(
            cls.data,
            cls.output,
            source_argument=str(REAL_SOURCE),
            return_argument=str(REAL_RETURN),
        )

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "temp"):
            cls.temp.cleanup()

    def test_counts_packages_and_manifests(self):
        summary = self.data["summary"]
        self.assertEqual(summary["modules"], 50)
        self.assertEqual(summary["blocks"], 681)
        self.assertEqual(summary["conforme"], 23)
        self.assertEqual(summary["propuestas"], 658)
        self.assertEqual(summary["duda"], 0)
        self.assertEqual(summary["returned_blocks"], 681)
        self.assertEqual(summary["impacts"], {
            "cambia la conducta": 373,
            "dificulta la comprensión": 244,
            "estilo": 41,
        })
        self.assertEqual(summary["literal_differences"], {
            "total": 81,
            "digits": 78,
            "signs": 6,
            "both": 3,
            "digits_only": 75,
            "signs_only": 3,
        })
        self.assertEqual(summary["repeated_original_proposals"], 117)
        self.assertEqual(summary["warnings"], 4)
        self.assertEqual(summary["title_observations"], 50)
        self.assertEqual(summary["errors"], 0)
        self.assertTrue(self.data["metadata"]["source_manifest"]["ok"])
        self.assertTrue(self.data["metadata"]["return_manifest"]["ok"])
        self.assertTrue(self.data["metadata"]["source_package"]["declared_hash_matches"])
        self.assertTrue(self.data["metadata"]["return_package"]["declared_hash_matches"])
        self.assertTrue(self.data["metadata"]["dictamen_checks"]["all_match"])
        self.assertTrue(self.data["metadata"]["dictamen_checks"]["parsed_all"])
        self.assertTrue(self.result["checks"]["all_match"])
        self.assertEqual(len(self.data["records"]), 681)
        self.assertEqual(len({record["key"] for record in self.data["records"]}), 681)

    def test_adult_rsi_japanese_complete_route(self):
        records = [r for r in self.data["records"] if r["task_id"] == "AG-L50-01"]
        self.assertEqual([r["block"] for r in records], list(range(1, 11)))
        self.assertTrue(all(r["language"] == "ja" and r["returned"] for r in records))
        self.assertTrue(all(r["original"]["text"] and r["draft"]["text"] and r["proposal"]["text"] for r in records))
        self.assertTrue(all(r["original"]["sha256"] for r in records))
        self.assertIn("capnography", records[-1]["original"]["text"])
        self.assertTrue(records[3]["literal_checks"]["digits"])
        self.assertFalse(records[3]["literal_checks"]["signs"])
        self.assertTrue(records[5]["literal_checks"]["digits"])
        self.assertIn("手技", records[0]["proposal"]["text"])

    def test_pediatric_rsi_hindi_complete_route(self):
        records = [r for r in self.data["records"] if r["task_id"] == "AG-L50-02"]
        self.assertEqual([r["block"] for r in records], list(range(1, 16)))
        self.assertTrue(all(r["language"] == "hi" and r["state"] == "CORREGIR" for r in records))
        self.assertTrue(all(r["proposal"]["text"].strip() for r in records))
        self.assertTrue(any("ऀ" <= char <= "ॿ" for r in records for char in r["proposal"]["text"]))
        block9 = next(r for r in records if r["block"] == 9)
        self.assertIn("1.2–1.6", block9["original"]["text"])
        self.assertIn("1.2–1.6", block9["proposal"]["text"])
        self.assertIn("malignant-hyperthermia", records[9]["original"]["text"])
        self.assertTrue(records[9]["proposal"]["text"])
        module = next(m for m in self.data["modules"] if m["task_id"] == "AG-L50-02")
        self.assertIn("Rsi", module["draft_title"])
        self.assertTrue(module["title_observation"])
        self.assertEqual(module["counts"]["corregir"], 15)

    def test_warning_is_linked_to_source_and_url(self):
        warnings = [r for r in self.data["records"] if r["warning"]]
        self.assertEqual(len(warnings), 4)
        self.assertEqual({(r["task_id"], r["block"]) for r in warnings}, {
            ("AG-L50-16", 7),
            ("AG-L50-28", 9),
            ("AG-L50-38", 6),
            ("AG-L50-41", 13),
        })
        asthma = next(r for r in warnings if r["task_id"] == "AG-L50-16")
        self.assertIn("4 or more", asthma["warning"]["note_en"])
        self.assertIn("ginasthma.org", asthma["warning"]["url"])
        self.assertTrue(asthma["warning"]["canonical_note_matches"])
        self.assertTrue(asthma["warning"]["declared_in_return"])
        self.assertTrue(asthma["warning"]["note_target"])
        self.assertIn("advertencia entre fuentes", asthma["human_review_reasons"])

    def test_repeated_original_in_two_modules_but_single_application(self):
        adult = next(r for r in self.data["records"] if r["task_id"] == "AG-L50-01" and r["block"] == 1)
        pediatric = next(r for r in self.data["records"] if r["task_id"] == "AG-L50-02" and r["block"] == 1)
        self.assertIn(("pediatric-airway-rsi", 1), {(p["module"], p["block"]) for p in adult["repeat"]["positions"]})
        self.assertIn(("airway-rsi", 1), {(p["module"], p["block"]) for p in pediatric["repeat"]["positions"]})
        for record in (adult, pediatric):
            self.assertEqual(record["repeat"]["apply_to"], {
                "task_id": record["task_id"],
                "module": record["module"],
                "language": record["language"],
                "block": record["block"],
            })
            self.assertNotIn((record["module"], record["block"]), {(p["module"], p["block"]) for p in record["repeat"]["positions"]})
        corrections = [r for r in self.data["records"] if r["state"] == "CORREGIR"]
        self.assertEqual(sum(bool(r["repeat"]["count"]) for r in corrections), 117)
        self.assertEqual(len({r["key"] for r in corrections if r["repeat"]["count"]}), 117)

    def test_real_multiline_csv_and_structured_outputs(self):
        with (self.output / "reconciliation.csv").open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 681)
        multiline = [r for r in rows if r["task_id"] == "AG-L50-18" and r["block"] == "5"]
        self.assertEqual(len(multiline), 1)
        self.assertIn("\n", multiline[0]["proposal"])
        self.assertTrue(multiline[0]["proposal"].startswith("| Cihaz |"))
        self.assertEqual(sum(row["repeated_original"] == "True" for row in rows), 117)
        with (self.output / "proposals.csv").open(encoding="utf-8", newline="") as handle:
            self.assertEqual(len(list(csv.DictReader(handle))), 658)
        with (self.output / "titles.csv").open(encoding="utf-8", newline="") as handle:
            titles = list(csv.DictReader(handle))
        self.assertEqual(len(titles), 50)
        self.assertTrue(all(row["original_title"] and row["title_observation"] for row in titles))
        self.assertEqual(len(self.result["checks"]["observed"]), len(self.result["checks"]["expected"]))

    def test_every_proposal_can_be_opened_from_summary(self):
        html = (self.output / "index.html").read_text(encoding="utf-8")
        summary = html.split('<section id="resumen">', 1)[1].split("</section>", 1)[0]
        self.assertIn('id="proposal-index"', summary)
        for marker in (
            "renderProposalIndex();", "addEventListener('hashchange',openFromHash)",
            "{state:'CORREGIR'}", "{state:'CONFORME'}", "{discrepancy:'literal'}",
            "{state:'CORREGIR',discrepancy:'repeat'}", "link.href = '#' + recordAnchor(record)",
        ):
            self.assertIn(marker, html)
        anchors = [f"registro-{r['task_id']}-{r['block']}" for r in self.data["records"]]
        self.assertEqual(len(set(anchors)), 681)
        proposals = [r for r in self.data["records"] if r["state"] == "CORREGIR"]
        self.assertEqual(len(proposals), 658)
        self.assertEqual(sum(m["counts"]["corregir"] for m in self.data["modules"]), 658)
        self.assertLessEqual({r["task_id"] for r in proposals}, {m["task_id"] for m in self.data["modules"]})

    def test_all_outputs_are_byte_identical_on_second_run(self):
        second = Path(self.temp.name) / "salida-2"
        data2 = reconcile(REAL_SOURCE, REAL_RETURN)
        write_outputs(data2, second, source_argument=str(REAL_SOURCE), return_argument=str(REAL_RETURN))
        names = [
            "index.html", "reconciliation.json", "reconciliation.csv",
            "proposals.csv", "titles.csv", "receipt.md", "manifest.json", "SHA256SUMS.txt",
        ]
        for name in names:
            self.assertEqual((self.output / name).read_bytes(), (second / name).read_bytes(), name)
        manifest = json.loads((self.output / "manifest.json").read_text(encoding="utf-8"))
        for entry in manifest["outputs"]:
            payload = (self.output / entry["file"]).read_bytes()
            self.assertEqual(len(payload), entry["size"])
            self.assertEqual(hashlib.sha256(payload).hexdigest(), entry["sha256"])


class SyntheticTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_first_last_and_original_repeat_assignment(self):
        task = make_task(
            "AG-L50-01", "modulo-a", "es",
            ["Texto repetido", "Texto final"],
            ["Borrador inicial", "Borrador final"],
        )
        other = make_task("AG-L50-02", "modulo-b", "es", ["Texto repetido"], ["Otro borrador"])
        batch = SyntheticBatch(self.root, [task, other])
        batch.add_all_returns()
        first_key = ("AG-L50-01", "modulo-a", "es", 1)
        last_key = ("AG-L50-01", "modulo-a", "es", 2)
        batch.return_blocks[first_key]["traduccion_propuesta"] = "Solo primera"
        batch.return_blocks[last_key]["traduccion_propuesta"] = "Solo última"
        duplicate_file = self.root / "source.json"
        duplicate_file.write_text(json.dumps({
            "modulo-a": {"title": "A", "blocks": ["Texto repetido", "Texto final"], "sha": task["origen"]["sha256"]},
            "modulo-b": {"title": "B", "blocks": ["Texto repetido"], "sha": other["origen"]["sha256"]},
        }, ensure_ascii=False), encoding="utf-8")
        data = batch.reconcile(duplicates_from=duplicate_file)
        self.assertEqual(len(data["records"]), 3)
        first = next(r for r in data["records"] if r["key"].endswith("|1") and r["module"] == "modulo-a")
        last = next(r for r in data["records"] if r["key"].endswith("|2") and r["module"] == "modulo-a")
        self.assertEqual(first["proposal"]["text"], "Solo primera")
        self.assertEqual(last["proposal"]["text"], "Solo última")
        self.assertEqual({(p["module"], p["block"]) for p in first["repeat"]["positions"]}, {("modulo-b", 1)})
        self.assertEqual(first["repeat"]["apply_to"]["block"], 1)
        self.assertNotEqual(first["proposal"]["text"], last["proposal"]["text"])

    def test_multiline_csv_field_is_one_block(self):
        task = make_task("AG-L50-01", "modulo-a", "es", ["Dosis 1 mg.\nSegunda línea."], ["Borrador"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        key = ("AG-L50-01", "modulo-a", "es", 1)
        proposal = "Dosis 1 mg.\nSegunda línea corregida.\nTercera línea."
        batch.return_blocks[key]["traduccion_propuesta"] = proposal
        data = batch.reconcile()
        self.assertEqual(len(data["records"]), 1)
        self.assertEqual(data["summary"]["returned_blocks"], 1)
        self.assertEqual(data["records"][0]["proposal"]["text"], proposal)
        output = self.root / "out"
        write_outputs(data, output, source_argument=str(batch.source), return_argument=str(batch.returned))
        with (output / "reconciliation.csv").open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["proposal"], proposal)

    def test_duplicate_row_is_detected_and_first_is_kept(self):
        task = make_task("AG-L50-01", "modulo-a", "ja", ["Original"], ["Borrador"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        key = ("AG-L50-01", "modulo-a", "ja", 1)
        duplicate = dict(batch.return_blocks[key])
        duplicate["traduccion_propuesta"] = "Duplicada que no debe reemplazar"
        batch.extra_return_blocks.append(duplicate)
        data = batch.reconcile()
        self.assertEqual(data["summary"]["duplicate_return_rows"], 1)
        self.assertEqual(len(data["records"]), 1)
        self.assertEqual(data["records"][0]["proposal"]["text"], "Propuesta AG-L50-01 1")
        self.assertIn("fila_duplicada", {issue["code"] for issue in data["issues"]})

    def test_correction_without_text_is_not_hidden(self):
        task = make_task("AG-L50-01", "modulo-a", "hi", ["Original 2 mg"], ["Borrador 2 mg"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        key = ("AG-L50-01", "modulo-a", "hi", 1)
        batch.return_blocks[key]["traduccion_propuesta"] = ""
        data = batch.reconcile()
        self.assertEqual(data["summary"]["corrections_without_text"], 1)
        self.assertEqual(data["summary"]["propuestas"], 1)
        self.assertIn("correccion_sin_texto", {issue["code"] for issue in data["issues"]})
        self.assertEqual(data["records"][0]["literal_checks"], None)

    def test_partial_return_reports_real_coverage(self):
        task = make_task("AG-L50-01", "modulo-a", "id", ["Uno", "Dos", "Tres"], ["B1", "B2", "B3"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        missing_key = ("AG-L50-01", "modulo-a", "id", 2)
        del batch.return_blocks[missing_key]
        module_key = ("AG-L50-01", "modulo-a", "id")
        batch.return_modules[module_key]["estado_modulo"] = "PARCIAL"
        batch.return_modules[module_key]["bloques_cotejados"] = "2"
        data = batch.reconcile()
        self.assertEqual(data["summary"]["blocks"], 3)
        self.assertEqual(data["summary"]["returned_blocks"], 2)
        self.assertEqual(data["summary"]["no_devueltos"], 1)
        self.assertEqual(data["summary"]["coverage_percent"], 66.67)
        self.assertEqual(data["summary"]["missing_modules"], 0)
        self.assertEqual(len(data["records"]), 3)
        missing = next(r for r in data["records"] if r["block"] == 2)
        self.assertFalse(missing["returned"])
        self.assertEqual(missing["state"], "NO_DEVUELTO")
        self.assertIn("bloque_no_devuelto", {issue["code"] for issue in data["issues"]})

    def test_foreign_row_is_flagged_and_canonical_row_remains_partial(self):
        task = make_task("AG-L50-01", "modulo-a", "ko", ["Original"], ["Borrador"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        foreign = dict(batch.return_blocks[("AG-L50-01", "modulo-a", "ko", 1)])
        foreign["modulo"] = "modulo-ajeno"
        batch.extra_return_blocks.append(foreign)
        data = batch.reconcile()
        self.assertEqual(data["summary"]["foreign_rows"], 1)
        self.assertEqual(data["summary"]["returned_blocks"], 1)
        self.assertIn("fila_ajena", {issue["code"] for issue in data["issues"]})

    def test_later_catalog_shows_both_versions_and_application_states(self):
        task = make_task(
            "AG-L50-01", "modulo-a", "ja",
            ["Original uno", "Original dos", "Original tres"],
            ["Borrador uno", "Borrador dos", "Borrador tres"],
            title="Título encargo",
            draft_title="Título borrador encargo",
        )
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        for number in (1, 2, 3):
            key = ("AG-L50-01", "modulo-a", "ja", number)
            batch.return_blocks[key]["traduccion_propuesta"] = f"Propuesta {number}"
        catalog = self.root / "catalog"
        catalog.mkdir()
        current = {
            "modulo-a": {
                "title": "Título posterior",
                "blocks": ["Original uno cambiado", "Original dos", "Original tres"],
                "sha": "posterior",
                "path": "clinical/modules/synthetic.md",
            }
        }
        (catalog / "source.json").write_text(json.dumps(current, ensure_ascii=False), encoding="utf-8")
        (catalog / "ja.json").write_text(json.dumps({
            "modulo-a": {
                "title": "Título borrador posterior",
                "blocks": ["Otro texto", "Propuesta 2", "Borrador tres"],
            }
        }, ensure_ascii=False), encoding="utf-8")
        data = batch.reconcile(catalog_path=catalog)
        first, second, third = data["records"]
        self.assertTrue(first["version"]["original_changed"])
        self.assertTrue(first["version"]["draft_changed"])
        self.assertEqual(first["version"]["current_original"], "Original uno cambiado")
        self.assertEqual(first["version"]["current_draft"], "Otro texto")
        self.assertEqual(first["version"]["change_status"], "CATALOGO_DIVERGENTE")
        self.assertIn("versión posterior distinta", first["human_review_reasons"])
        self.assertEqual(second["version"]["change_status"], "YA_PRESENTE_EN_CATALOGO")
        self.assertEqual(third["version"]["change_status"], "SIGUE_PROPUESTA")
        self.assertFalse(third["version"]["draft_changed"])
        self.assertEqual(data["summary"]["versions"]["already_present"], 1)
        self.assertEqual(data["summary"]["versions"]["still_proposed"], 1)
        self.assertEqual(data["summary"]["versions"]["divergent"], 1)
        module = data["modules"][0]
        self.assertTrue(module["version"]["title_changed"])
        self.assertEqual(module["version"]["current_title"], "Título posterior")
        self.assertTrue(module["version"]["draft_title_changed"])
        self.assertFalse(module["version"]["block_count_changed"])

    def test_write_outputs_handles_synthetic_directory_inputs(self):
        task = make_task("AG-L50-01", "modulo-a", "ar", ["≤5 mg"], ["≤5 mg"])
        batch = SyntheticBatch(self.root, [task])
        batch.add_all_returns()
        data = batch.reconcile()
        result = write_outputs(data, self.root / "out", source_argument=str(batch.source), return_argument=str(batch.returned))
        self.assertEqual(result["summary"]["blocks"], 1)
        self.assertIsNone(data["metadata"]["source_package"]["declared_hash_matches"])
        self.assertTrue((self.root / "out" / "index.html").is_file())
        for name in ("reconciliation.csv", "proposals.csv", "titles.csv"):
            with (self.root / "out" / name).open(encoding="utf-8", newline="") as handle:
                rows = list(csv.DictReader(handle))
            self.assertTrue(rows)
        self.assertTrue((self.root / "out" / "SHA256SUMS.txt").is_file())

    def test_directory_paths_with_spaces(self):
        spaced = self.root / "carpeta con espacios"
        spaced.mkdir()
        task = make_task("AG-L50-01", "modulo-a", "ja", ["Original"], ["Borrador"])
        batch = SyntheticBatch(spaced, [task])
        batch.add_all_returns()
        data = batch.reconcile()
        self.assertEqual(data["summary"]["blocks"], 1)
        self.assertEqual(data["summary"]["propuestas"], 1)
        output = spaced / "salida con espacios"
        write_outputs(data, output, source_argument=str(batch.source), return_argument=str(batch.returned))
        self.assertTrue((output / "index.html").is_file())
        with (output / "reconciliation.csv").open(encoding="utf-8", newline="") as handle:
            self.assertEqual(len(list(csv.DictReader(handle))), 1)


if __name__ == "__main__":
    unittest.main()