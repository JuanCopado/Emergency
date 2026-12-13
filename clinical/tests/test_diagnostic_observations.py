import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from clinical_note_diagnostic_engine import _documented_discriminants, analyze
from clinical_note_exporter import note_to_sections
from clinical_note_support import validate_contract, validate_for_export
from run_clinical_note_diagnostic_cases import build
from test_clinical_note_provenance import corpus


def result(text, **fields):
    return analyze(build({"age_years": 40, "hpi": text, **fields}), apply_to_note=True)


def candidate(response, module):
    assessment = response["assessment"]
    return next(item for key in ("likely_diagnoses", "differential_diagnoses")
                for item in assessment[key] if module in item["source_modules"])


class DiagnosticObservations(unittest.TestCase):
    def test_spo2_bounds_preserve_valid_rows_and_block_impossible_values(self):
        for label in ("actual", "basal"):
            for value in (-1, 100.1, 999, 0, 88.5, 100, None):
                with self.subTest(label=label, value=value):
                    note = build({"age_years": 40})
                    note["exam"]["vitals"] = [{"time_label": label, "spo2": value, "source": "clinician_entry"}]
                    invalid = value is not None and not 0 <= value <= 100
                    self.assertEqual(bool(validate_contract(note)), invalid)
                    response = analyze(note, apply_to_note=True)
                    self.assertEqual(response["blocked"], invalid)
                    if invalid:
                        self.assertFalse(response.get("signals"))
                        gate = validate_for_export(note)
                        self.assertTrue(gate["blocked"])
                        self.assertEqual(gate["findings"][0]["path"], "$.exam.vitals[0].spo2")
                    else:
                        self.assertEqual(response["note"]["exam"]["vitals"], note["exam"]["vitals"])

    def test_diagnostic_signals_ignore_explicit_baseline_rows(self):
        baseline = {"time_label": "basal", "spo2": 88, "source": "clinician_entry"}
        current = {"time_label": "actual", "spo2": 98, "source": "clinician_entry"}
        low = dict(current, spo2=88, temperature_c=39)
        for rows, expected in [
            ([baseline], set()),
            ([current, baseline], set()),
            ([baseline, current], set()),
            ([low, dict(baseline, time_label="SpO2 BASAL", spo2=98)], {"hipoxemia", "fever"}),
            ([low, current], set()),
            ([dict(low, time_label="baseline")], set()),
        ]:
            with self.subTest(rows=rows):
                note = build({"age_years": 40})
                note["exam"]["vitals"] = [dict(row) for row in rows]
                response = analyze(note, apply_to_note=True)
                self.assertFalse(response["blocked"])
                self.assertEqual(response["note"]["exam"]["vitals"], rows)
                self.assertEqual({s["code"] for s in response["signals"]}, expected)


    def test_baseline_is_not_a_current_discriminant(self):
        note = build({"age_years": 40})
        baseline = {"time_label": "basal", "spo2": 88, "gcs": "12", "rr": 32}
        current = {"time_label": "actual", "spo2": 98}
        note["exam"]["vitals"] = [baseline]
        self.assertEqual(set(_documented_discriminants(note)), {"idade"})
        for rows in ([current, baseline], [baseline, current]):
            note["exam"]["vitals"] = rows
            self.assertEqual(set(_documented_discriminants(note)), {"idade", "SpO2"})

    def test_only_explicit_current_denials_are_opposing_observations(self):
        for phrase in ("Denies chest pain.", "Niega dolor torácico.", "Sem dor torácica."):
            with self.subTest(phrase=phrase):
                item = candidate(result("ST elevation. " + phrase), "acute-coronary-syndrome")
                self.assertEqual(len(item["evidence_against"]), 1)
                self.assertIn("elevación del ST", item["evidence_for"])
        for phrase in ("", "Previously denied chest pain.", "Possible chest pain.", "Chest pain."):
            with self.subTest(phrase=phrase):
                self.assertFalse(candidate(result("ST elevation. " + phrase), "acute-coronary-syndrome")["evidence_against"])

    def test_uncertain_mentions_are_disclosed_for_review(self):
        for text in ("Possible chest pain.", "Dolor torácico?", "Não se pode excluir dor torácica.",
                     "No se descarta dolor torácico.", "Pendiente de confirmar elevación del ST."):
            with self.subTest(text=text):
                assessment = result(text)["assessment"]
                self.assertTrue(any("Menções incertas" in line for line in assessment["limitations"]))
                self.assertFalse(assessment["likely_diagnoses"] or assessment["differential_diagnoses"])
                self.assertFalse(assessment["treatment_suggestions"])

    def test_other_subject_is_not_patient_evidence(self):
        for text in ("Mother has chest pain.", "Antecedentes familiares de dolor torácico."):
            with self.subTest(text=text):
                response = result(text)
                self.assertFalse(response["rule_hits"])
                self.assertFalse(response["assessment"]["likely_diagnoses"])
                self.assertFalse(response["assessment"]["treatment_suggestions"])
                self.assertTrue(response["assessment"]["limitations"])
        self.assertTrue(result("Mother has chest pain. Currently has chest pain.")["rule_hits"])
        for text in ("Possible nausea, ECG shows ST elevation.", "Mother has chest pain, patient has ST elevation.",
                     "Possible nausea, now ST elevation."):
            with self.subTest(text=text):
                self.assertIn("elevación del ST", candidate(result(text), "acute-coronary-syndrome")["evidence_for"])

    def test_ecg_report_presence_does_not_assert_test_adequacy(self):
        item = candidate(result("Chest pain. ST elevation.", ecg="ST elevation."), "acute-coronary-syndrome")
        self.assertIn("ECG: relatório oficial registado; verificar conteúdo e adequação.", item["missing_discriminating_data"])
        item = candidate(result("Chest pain. ST elevation. ECG pendiente."), "acute-coronary-syndrome")
        self.assertIn("ECG", item["missing_discriminating_data"])

    def test_mixed_note_identifies_contribution_to_candidate_and_export(self):
        response = result("Possible ST elevation. Nausea.")
        item = candidate(response, "acute-coronary-syndrome")
        self.assertEqual(item["weighted_uncertainty"], ["st elevation"])
        self.assertEqual(item["evidence_for"], ["síntomas autonómicos"])
        note = response["note"]
        self.assertEqual(validate_contract(note), [])
        for language, warning in (("pt-PT", "Classificação inclui menções não confirmadas"),
                                  ("es-ES", "La clasificación incluye menciones sin confirmar")):
            note["language"] = language
            lines = [line for _, section in note_to_sections(note) for line in section]
            self.assertTrue(any(warning + ": st elevation" in line for line in lines))
        affirmed = candidate(result("ST elevation. Possible STEMI."), "acute-coronary-syndrome")
        self.assertNotIn("weighted_uncertainty", affirmed)

    def test_conditional_tier_counts_triggers_once_and_preserves_opposing_evidence(self):
        response = result("Possible ST elevation. Possible STEMI. No ST elevation. Nausea.")
        module = "acute-coronary-syndrome"
        hit = next(h for h in response["rule_hits"] if h["module"] == module)
        item = candidate(response, module)
        self.assertEqual((hit["score"], item["confidence"]), (6, "high"))
        self.assertEqual(item["score_basis"], dict(remaining_points=1, unconfirmed_points=5,
                                                   category_depends_on_unconfirmed=True))
        self.assertEqual(hit["score_basis"], item["score_basis"])
        self.assertEqual(hit["weighted_uncertainty"], item["weighted_uncertainty"])
        self.assertEqual(item["evidence_against"], ["Negado: st elevation"])
        note = response["note"]
        for language, conditional, points in (
            ("pt-PT", "nível dependente de confirmação", "5 de menções por confirmar e 1 dos restantes achados"),
            ("es-ES", "nivel dependiente de confirmación", "5 de menciones por confirmar y 1 de los demás hallazgos"),
        ):
            note["language"] = language
            text = "\n".join(line for _, section in note_to_sections(note) for line in section)
            self.assertIn(f"[high · {conditional}]", text)
            self.assertIn(points, text)
            self.assertIn("Negado: st elevation", text)

    def test_sufficient_remaining_support_and_same_trigger_affirmation(self):
        module = "acute-coronary-syndrome"
        item = candidate(result("ST elevation. Chest pain. Possible nausea."), module)
        self.assertEqual(item["score_basis"], dict(remaining_points=7, unconfirmed_points=1,
                                                   category_depends_on_unconfirmed=False))
        for text in ("ST elevation. Possible STEMI. Nausea.", "No ST elevation. Nausea.",
                     "History of ST elevation. Nausea.", "Mother has ST elevation. Nausea.", "Nausea."):
            with self.subTest(text=text):
                self.assertNotIn("score_basis", candidate(result(text), module))

    def test_mixed_historical_note_and_invalid_score_basis(self):
        note = result("Possible ST elevation. Nausea.")["note"]
        item = note["assessment"]["likely_diagnoses"][0]
        basis = item.pop("score_basis")
        self.assertEqual(validate_contract(note), [])
        lines = [line for _, section in note_to_sections(note) for line in section]
        self.assertTrue(any("[high · inclui menções por confirmar]" in line for line in lines))
        for key, value in (("remaining_points", -1), ("remaining_points", True), ("unconfirmed_points", 1.5),
                           ("unconfirmed_points", 0), ("category_depends_on_unconfirmed", "false")):
            with self.subTest(key=key, value=value):
                item["score_basis"] = {**basis, key: value}
                self.assertTrue(validate_contract(note))

    def test_discriminants_use_exact_independent_structured_observations(self):
        case = "Sickle cell."
        def missing(**fields):
            return candidate(result(case, **fields), "hematology-oncology")["missing_discriminating_data"]
        self.assertIn("SpO2", missing())
        self.assertNotIn("SpO2", missing(vitals={"spo2": 96}))
        invalid = build({"age_years": 40, "hpi": case, "vitals": {"spo2": 120}})
        self.assertNotIn("SpO2", _documented_discriminants(invalid))
        self.assertTrue(analyze(invalid)["blocked"])
        self.assertIn("dor/analgesia prévia", missing(vitals={"spo2": 96}))

    def test_unresolved_relation_visible_without_fabricated_candidate(self):
        for text, age, relation in (
            ("Sickle cell.", 40, "acute-chest-syndrome"),
            ("Politrauma.", 40, "traumatic-intracranial-mass-effect"),
            ("Intoxicação.", 40, "arrhythmias-cardiac-arrest"),
            ("CAD pediátrica.", 10, "pediatric-electrolyte-emergencies"),
        ):
            with self.subTest(relation=relation):
                response = result(text, age_years=age)
                assessment = response["assessment"]
                self.assertTrue(any(relation in line for line in assessment["limitations"]))
                self.assertFalse(any(x["diagnosis"] == relation for x in assessment["must_not_miss"]))
                self.assertEqual(assessment, response["note"]["assessment"])

    def test_simple_fields_do_not_satisfy_compound_requests(self):
        missing = "missing_discriminating_data"
        trauma = candidate(result("Politrauma.", vitals={"gcs": "15"}), "trauma-major-hemorrhage")
        self.assertNotIn("GCS", trauma[missing])
        head = candidate(result("Traumatismo craniano.", vitals={"gcs": "15"}), "traumatic-intracranial-mass-effect")
        self.assertIn("GCS e componentes", head[missing])
        infant = candidate(result("Bronchiolitis.", age_years=1), "bronchiolitis")
        self.assertNotIn("idade", infant[missing])
        asthma = candidate(result("Wheezing.", vitals={"rr": 22}), "acute-severe-asthma")
        self.assertNotIn("frequência respiratória", asthma[missing])

    def test_priority_overflow_and_age_filtered_relations_stay_visible(self):
        notes = dict(corpus())
        for case_id, notice, relation in (
            ("mesenteric-ischemia", "além das cinco apresentadas", "pulmonary-embolism"),
            ("peds-drowning", "fora dos limites etários", "adult-cardiac-arrest"),
            ("peds-drowning", "fora dos limites etários", "adult-arrhythmias"),
        ):
            with self.subTest(case_id=case_id, relation=relation):
                assessment = analyze(notes[case_id])["assessment"]
                self.assertTrue(any(notice in line and relation in line for line in assessment["limitations"]))
