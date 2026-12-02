"""A transferred course is printed once without changing the signed clinical note."""
from copy import deepcopy
from pathlib import Path
import json
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "qa"))
from final_text_export_fidelity import (
    EVOLUTION_SOURCE, FIXTURE, _document_text, _normalize, dispatch,
    export_note_bytes, synthetic_mapped_note,
)
from synthetic_therapy_review import review_synthetic_plan
from clinical_note_exporter import _presentation_timeline


def reviewed_transfer(extra_events=()):
    note = synthetic_mapped_note("es-ES")
    note["timeline"].extend(deepcopy(extra_events))
    review_synthetic_plan(note)
    text = "Plan:\nSeguimiento sintético, sin paciente real.\n\nEvolución:\n" + FIXTURE["evolution"]
    note["therapeutic_plan"]["sections"]["reassessment"] = text
    status, result = dispatch("/api/clinical-note/therapy/validate", {
        "note": note,
        "confirmations": {"individualized": True, "medication_safety_reviewed": True},
    })
    assert status == 200 and not result["blocked"], result
    note["therapeutic_review"] = result["review"]
    return note, {"field": "reassessment", "source_text": text, "evolution": [FIXTURE["evolution"]]}


class NoteCoursePresentationTests(unittest.TestCase):
    def test_pdf_and_docx_print_transferred_course_once_while_json_and_review_stay_intact(self):
        note, transfer = reviewed_transfer()
        original = deepcopy(note)
        for fmt in ("pdf", "docx"):
            for document in ("full", "professional"):
                with self.subTest(format=fmt, document=document):
                    text = _normalize(_document_text(export_note_bytes(note, fmt, document, transfer), fmt))
                    self.assertEqual(text.count(_normalize(FIXTURE["evolution"])), 1)
                    self.assertIn(_normalize(FIXTURE["unrelated_evolution"]), text)
                    self.assertIn(_normalize(FIXTURE["tests"]), text)
                    self.assertIn("Pruebas de la nota", text)
                    self.assertNotIn("clinical_note_text", text)
                    self.assertNotIn("clinician_entry", text)
                    self.assertIn("Evolución incluida en la sección elegida de la pauta.", text)
                    self.assertIn("Evolución del texto final revisado", text)
        canonical = json.loads(export_note_bytes(note, "json", plan_course_transfer=transfer))
        self.assertEqual(canonical["timeline"], note["timeline"])
        self.assertEqual(canonical["therapeutic_review"], note["therapeutic_review"])
        self.assertEqual(canonical["therapeutic_plan"], note["therapeutic_plan"])
        self.assertEqual(note, original)

    def test_absent_stale_or_partial_presentation_evidence_never_silently_hides_course(self):
        note, transfer = reviewed_transfer()
        text = _normalize(_document_text(export_note_bytes(note, "docx"), "docx"))
        self.assertEqual(text.count(_normalize(FIXTURE["evolution"])), 2)
        for patch in (
            {"source_text": "Texto sustituido"},
            {"field": "missing"},
            {"evolution": [FIXTURE["evolution"][3:]]},
            {"evolution": [""]},
        ):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                export_note_bytes(note, "docx", plan_course_transfer={**transfer, **patch})

    def test_independent_sources_and_timed_events_are_not_suppressed(self):
        extra = [
            {"event": FIXTURE["evolution"], "time_label": "11:10", "source": EVOLUTION_SOURCE},
            {"event": FIXTURE["evolution"], "time_label": "", "source": "independent-reviewed-source"},
        ]
        note, transfer = reviewed_transfer(extra)
        text = _normalize(_document_text(export_note_bytes(note, "docx", plan_course_transfer=transfer), "docx"))
        self.assertEqual(text.count(_normalize(FIXTURE["evolution"])), 3)
        self.assertIn("11:10", text)
        self.assertIn("independent-reviewed-source", text)

    def test_presentation_options_do_not_bypass_the_current_review_gate(self):
        note, transfer = reviewed_transfer()
        note["therapeutic_plan"]["sections"]["reassessment"] += " Cambio posterior."
        transfer["source_text"] = note["therapeutic_plan"]["sections"]["reassessment"]
        for fmt in ("pdf", "docx", "json"):
            with self.subTest(format=fmt), self.assertRaisesRegex(ValueError, "export blocked"):
                export_note_bytes(note, fmt, plan_course_transfer=transfer)

    def test_only_exact_unique_course_blocks_can_replace_an_event_with_a_reference(self):
        source = "Evolución:\nEstado A\n\nPlan:\nActuación intermedia\n\nEvolución:\nEstado B"
        event = {"event": "Estado A\nEstado B", "time_label": "", "source": EVOLUTION_SOURCE}
        note = {"language": "es-ES", "timeline": [event], "therapeutic_plan": {"sections": {"reassessment": source}}}
        transfer = {"field": "reassessment", "source_text": source, "evolution": ["Estado A", "Estado B"]}
        self.assertEqual(_presentation_timeline(note, transfer), [event])
        for heading in ("Evolución", "Evolução", "Course", "病程"):
            source = heading + ":\nEstado A"
            repeated = {"event": "Estado A", "time_label": "", "source": EVOLUTION_SOURCE}
            note["timeline"] = [repeated, deepcopy(repeated)]
            note["therapeutic_plan"]["sections"]["reassessment"] = source
            transfer.update(source_text=source, evolution=["Estado A"])
            with self.subTest(heading=heading):
                self.assertEqual(_presentation_timeline(note, transfer), note["timeline"])
        source = "Plan:\nEstado A"
        note["therapeutic_plan"]["sections"]["reassessment"] = source
        transfer["source_text"] = source
        with self.assertRaises(ValueError):
            _presentation_timeline(note, transfer)


if __name__ == "__main__":
    unittest.main()
