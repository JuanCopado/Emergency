import hashlib
import importlib.util
import json
import tempfile
import shutil
import unittest
from pathlib import Path
from unittest.mock import patch

CLINICAL_ROOT = Path(__file__).resolve().parents[1]
SCRIPT = CLINICAL_ROOT / "scripts" / "build_project_graph.py"
SPEC = importlib.util.spec_from_file_location("build_project_graph", SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


class ProjectGraphTests(unittest.TestCase):
    def test_cli_bytes_match_pinned_synthetic_metadata_graph(self):
        contract = CLINICAL_ROOT.parent / "rag/synthetic-provenance-consumer.json"
        expected = json.loads(contract.read_text(encoding="utf-8"))["snapshot_sha256"]["graph"]
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "graph.json"
            with patch("sys.argv", [str(SCRIPT), "--output", str(output)]):
                self.assertEqual(MOD.main(), 0)
            raw = output.read_bytes()
            self.assertNotIn(b"\r", raw)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)

    def test_graph_covers_manifest_and_evidence_registry(self):
        graph = MOD.build_graph()
        meta = graph["metadata"]
        modules = [n for n in graph["nodes"] if n["type"] == "clinical_module"]
        sources = [n for n in graph["nodes"] if n["type"] == "evidence_source"]
        self.assertEqual(meta["module_count"], len(modules))
        self.assertEqual(meta["source_count"], len(sources))
        self.assertGreaterEqual(meta["module_count"], 100)
        self.assertGreaterEqual(meta["source_count"], 1)
        self.assertFalse(meta["clinical_inference_performed"])

    def test_all_modules_have_source_and_bundle_edges(self):
        graph = MOD.build_graph()
        outgoing = {}
        for edge in graph["edges"]:
            outgoing.setdefault(edge["source"], set()).add(edge["type"])
        for node in graph["nodes"]:
            if node["type"] == "clinical_module":
                self.assertIn("LOCATED_IN", outgoing[node["id"]])
                self.assertIn("SUPPORTED_BY", outgoing[node["id"]])

    def test_normalized_sources_have_required_traceability_fields(self):
        graph = MOD.build_graph()
        required = {
            "organization", "source_type", "url", "persistent_id", "version",
            "publication_date", "last_verified", "language", "jurisdiction",
            "license_status", "compound_identity",
        }
        for node in graph["nodes"]:
            if node["type"] == "evidence_source":
                self.assertTrue(required.issubset(node.keys()))

    def test_source_catalog_maps_every_module(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        module_sources = source_doc["module_sources"]
        registry = json.loads((CLINICAL_ROOT / "references/evidence-registry.json").read_text(encoding="utf-8"))["modules"]
        self.assertEqual(set(module_sources), set(registry))
        self.assertEqual(len(module_sources), 131)
        self.assertTrue(all(module_sources.values()))

    def test_graph_is_deterministic_and_does_not_promote_evidence(self):
        first = MOD.build_graph()
        self.assertEqual(json.dumps(first, sort_keys=True),
                         json.dumps(MOD.build_graph(), sort_keys=True))
        registry = json.loads((CLINICAL_ROOT / 'references/evidence-registry.json').read_text())['modules']
        for node in first['nodes']:
            if node['type'] == 'clinical_module':
                self.assertEqual(node['evidence_status'], registry[node['label']]['status'])

    def test_graph_rejects_incomplete_or_unresolved_source_map(self):
        for mode in ('missing_module', 'unknown_source'):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                (root / 'references').mkdir()
                for name in ('module-index.md', 'evidence-registry.json', 'evidence-sources.json'):
                    shutil.copyfile(CLINICAL_ROOT / 'references' / name, root / 'references' / name)
                path = root / 'references/evidence-sources.json'
                doc = json.loads(path.read_text())
                module = next(iter(doc['module_sources']))
                if mode == 'missing_module':
                    del doc['module_sources'][module]
                else:
                    doc['module_sources'][module][0]['source_id'] = 'nonexistent-source'
                path.write_text(json.dumps(doc))
                with self.assertRaisesRegex(ValueError, 'Manifest/source-map mismatch|unknown source_id'):
                    MOD.build_graph(root)

    def test_priority_source_splits_are_individualized(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "airway-rsi",
            "anticoagulation-reversal",
            "pediatric-status-epilepticus",
            "pediatric-shock",
            "adult-arrhythmias",
            "adult-cardiac-arrest",
            "sepsis-shock",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 1)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        vaso_refs = [ref for ref in module_sources["vasoactive-inotrope-infusions"]
                    if ref["role"] == "historical_component_pending_reconciliation"]
        self.assertGreaterEqual(len(vaso_refs), 5)
        unresolved = [
            sources[ref["source_id"]]
            for ref in vaso_refs
            if sources[ref["source_id"]]["compound_identity"]
        ]
        self.assertEqual(len(unresolved), 1)

    def test_priority_source_splits_batch2(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "pediatric-dehydration-shock",
            "lower-gi-bleeding",
            "traumatic-intracranial-mass-effect",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 3)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        for module_id in (
            "icu-sedation-analgesia-infusions",
            "hypertensive-emergencies",
            "iv-antihypertensive-selection",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            unresolved = [
                sources[ref["source_id"]]
                for ref in refs
                if sources[ref["source_id"]]["compound_identity"]
            ]
            self.assertLessEqual(len(unresolved), 1)

    def test_priority_source_splits_batch3(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "noninvasive-ventilation",
            "high-flow-nasal-oxygen",
            "pocus-image",
            "spontaneous-intracerebral-hemorrhage",
            "status-epilepticus",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        for module_id in (
            "oxygen-therapy-emergency",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            unresolved = [
                sources[ref["source_id"]]
                for ref in refs
                if sources[ref["source_id"]]["compound_identity"]
            ]
            self.assertEqual(len(unresolved), 1)

    def test_priority_source_splits_batch4(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "ecg-image",
            "ecg-pocus-integration",
            "thyroid-storm",
            "myxedema-coma",
            "acute-spinal-cord-compression",
            "ct-mri-screenshot",
            "ophthalmology-image",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        altered_refs = [ref for ref in module_sources["altered-consciousness"]
                    if ref["role"] == "historical_component_pending_reconciliation"]
        unresolved = [
            sources[ref["source_id"]]
            for ref in altered_refs
            if sources[ref["source_id"]]["compound_identity"]
        ]
        self.assertEqual(len(unresolved), 1)

    def test_priority_source_splits_batch5(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "cns-infection",
            "syncope-falls-frailty",
            "croup",
            "febrile-infant-0-90-days",
            "bronchiolitis",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        for module_id in (
            "acute-respiratory-failure",
            "cardiac-tamponade-pericardial-emergency",
            "non-coronary-chest-pain",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            unresolved = [
                sources[ref["source_id"]]
                for ref in refs
                if sources[ref["source_id"]]["compound_identity"]
            ]
            self.assertEqual(len(unresolved), 1)

    def test_priority_source_splits_batch6(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "orthopedic-emergencies",
            "acid-base-emergencies",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        for module_id in (
            "acute-musculoskeletal-pain",
            "icu-sedation-analgesia-infusions",
            "vasoactive-inotrope-infusions",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            unresolved = [
                sources[ref["source_id"]]
                for ref in refs
                if sources[ref["source_id"]]["compound_identity"]
            ]
            self.assertEqual(len(unresolved), 1)

    def test_priority_source_splits_batch7(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        sources = {item["source_id"]: item for item in source_doc["sources"]}
        module_sources = source_doc["module_sources"]

        for module_id in (
            "hypertensive-emergencies",
            "clinical-image-interpretation",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            self.assertGreaterEqual(len(refs), 2)
            self.assertTrue(
                all(not sources[ref["source_id"]]["compound_identity"] for ref in refs)
            )

        for module_id in (
            "icu-sedation-analgesia-infusions",
            "vasoactive-inotrope-infusions",
        ):
            refs = [ref for ref in module_sources[module_id]
                    if ref["role"] == "historical_component_pending_reconciliation"]
            unresolved = [
                sources[ref["source_id"]]
                for ref in refs
                if sources[ref["source_id"]]["compound_identity"]
            ]
            self.assertEqual(len(unresolved), 1)

    def test_source_catalog_has_no_orphan_sources(self):
        source_doc = json.loads(
            (CLINICAL_ROOT / "references/evidence-sources.json").read_text(
                encoding="utf-8"
            )
        )
        referenced = {
            ref["source_id"]
            for refs in source_doc["module_sources"].values()
            for ref in refs
        }
        catalog = {item["source_id"] for item in source_doc["sources"]}
        self.assertEqual(catalog, referenced)


if __name__ == "__main__":
    unittest.main()
