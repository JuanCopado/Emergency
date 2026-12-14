"""Data-presence regression only; no installer, signing or runtime replay."""
import json
from pathlib import Path
import unittest

import backend_bundle


class TherapeuticSourceDataTests(unittest.TestCase):
    def test_consumed_profile_and_existing_queue_are_explicit_bundle_data(self):
        root=Path(__file__).resolve().parents[2]
        sources={"clinical/qa/allergy-general-negation.json":"phrases",
                 "app/src/clinical-guides/decisionPaths.json":"potassium-emergencies",
                 "app/src/clinical-guides/evidenceLinks.json":"potassium-emergencies",
                 "app/src/treatment-plans/frequentEvidence.json":"sources",
                 "app/src/treatment-plans/acuteEvidence.json":"sources",
                 "app/src/treatment-plans/fourPlanEvidence.json":"sources",
                 "clinical/references/therapeutic-flow-projections.json":"profiles",
                 "clinical/updates/pending-updates.json":"pending_updates"}
        for relative,key in sources.items():
            with self.subTest(path=relative):
                self.assertIn(relative,backend_bundle.DATA)
                document=json.loads((root/relative).read_text(encoding="utf8"))
                self.assertIn(key,document)
                self.assertTrue(document[key])

if __name__=="__main__":unittest.main()
