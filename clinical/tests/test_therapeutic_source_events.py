"""Synthetic queue transitions; canonical queue and last_checked never written."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import therapeutic_source_events as events
from therapeutic_flow import generate,preview
from therapeutic_plan_workflow import validate,export_findings
from test_therapeutic_flow import request


class SourceEventTests(unittest.TestCase):
    def test_real_queue_read_does_not_mutate_it_or_invent_event_dates(self):
        before=events.QUEUE.read_bytes();result=events.read_events("adult-arrhythmias")
        self.assertEqual(events.QUEUE.read_bytes(),before)
        self.assertFalse(result["monitor_available"])
        self.assertEqual(result["queue_sha256"],hashlib.sha256(before).hexdigest())
        self.assertTrue(all(e["state"]=="incorporated" and not e["requires_review"] for e in result["events"]))

    def test_detection_review_and_incorporation_preserve_edits_and_distinct_gates(self):
        actual_before=events.QUEUE.read_bytes()
        with tempfile.TemporaryDirectory() as directory:
            queue=Path(directory)/"synthetic-source-event-queue.json"
            def write(rows):queue.write_text(json.dumps({"pending_updates":rows}),encoding="utf8")
            write([])
            with patch.object(events,"QUEUE",queue):
                result=generate(request());note=result["context_note"];note["therapeutic_plan"]=result["plan"]
                note["therapeutic_plan"]["sections"]["monitoring"]="SYNTHETIC_DOCTOR_MONITORING_EDIT"
                reviewed=validate({"note":note,"confirmations":{"individualized":True,"medication_safety_reviewed":True}})
                self.assertFalse(reviewed["blocked"],reviewed.get("issues"));note["therapeutic_review"]=reviewed["review"]
                old_sections=deepcopy(note["therapeutic_plan"]["sections"])
                old_review_revision=events.review_revision("acute-heart-failure")
                record={"module":"acute-heart-failure","status":"pending_review","new_source":"https://example.invalid/synthetic-source-not-a-clinical-reference",
                    "new_source_version":"SYNTHETIC-1","detected_on":"2026-11-29","scope":"Synthetic change in one case component"}
                write([record])
                self.assertEqual(events.read_events("acute-heart-failure")["events"][0]["state"],"publication_detected")
                self.assertEqual(events.review_revision("acute-heart-failure"),old_review_revision)
                self.assertFalse(export_findings(note))
                current=preview({"note":note})
                self.assertTrue(current["reviewed"])
                self.assertIn("publication_detected",[e["state"] for e in current["current_source_updates"]])
                self.assertEqual(note["therapeutic_plan"]["sections"],old_sections)
                record.update(status="relevant_change_reviewed",changes_bedside_action=True,
                    reviewed_on="2026-11-29",review_notes="Synthetic reviewed finding; not a real source event.")
                write([record])
                event=events.read_events("acute-heart-failure")["events"][0]
                self.assertEqual(event["state"],"change_reviewed");self.assertTrue(event["requires_review"])
                self.assertNotEqual(events.review_revision("acute-heart-failure"),old_review_revision)
                self.assertIn("THERAPY_SOURCE_CHANGED",[i["code"] for i in export_findings(note)])
                self.assertFalse(preview({"note":note})["reviewed"])
                self.assertEqual(note["therapeutic_plan"]["sections"],old_sections)
                record["status"]="incorporated";write([record])
                event=events.read_events("acute-heart-failure")["events"][0]
                self.assertEqual(event["state"],"incorporated")
                self.assertFalse(event["requires_review"])
                self.assertEqual(note["therapeutic_plan"]["sections"],old_sections)
        self.assertEqual(events.QUEUE.read_bytes(),actual_before)

    def test_unrecognized_status_and_unproved_review_do_not_fabricate_clinical_change(self):
        with tempfile.TemporaryDirectory() as directory:
            queue=Path(directory)/"synthetic-queue.json"
            queue.write_text(json.dumps({"pending_updates":[{"module":"acute-heart-failure","status":"some_historical_review_pending"},
                {"module":"acute-heart-failure","status":"relevant_change_reviewed","changes_bedside_action":True}]}),encoding="utf8")
            with patch.object(events,"QUEUE",queue):
                result=events.read_events("acute-heart-failure")
            self.assertEqual(result["events"],[])
            self.assertEqual(len(result["unmapped_records"]),2)

if __name__=="__main__":unittest.main()
