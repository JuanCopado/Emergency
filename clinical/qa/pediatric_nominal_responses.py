"""Live synthetic calculator responses for the UI contract, never browser receipts."""
import hashlib
import json
from pathlib import Path
import sys

QA = Path(__file__).resolve().parent
sys.path.insert(0, str(QA.parent / "scripts"))
from pediatric_catalog import build_catalog, REGISTRY
from pediatric_outpatient_calculator import calculate


def responses():
    fixtures = json.loads((QA / "V1.44_PEDIATRIC_BROWSER_CASES.json").read_text(encoding="utf-8"))
    source = REGISTRY.read_bytes().replace(b"\r\n", b"\n")
    if fixtures["source_sha256"] != hashlib.sha256(source).hexdigest():
        raise ValueError("Regenerate the pediatric test inputs for this registry")
    revision = build_catalog()["source_revision"]
    inputs = ("regimen_id", "patient", "product", "selected_duration_days",
              "selected_dose_per_kg", "selected_volume_ml")
    cases = []
    for row in fixtures["cases"]:
        if row["scenario"] != "nominal":
            continue
        payload = {k: row[k] for k in inputs if k in row}
        result = calculate(**payload)
        cases.append({"regimen_id": row["regimen_id"], "input": payload, "result": result,
                      "blocked": result["medication_safety"]["blocked"]})
    return {"source_revision": revision, "cases": cases}


if __name__ == "__main__":
    print(json.dumps(responses(), allow_nan=False))
