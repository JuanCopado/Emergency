#!/usr/bin/env python3
import json, argparse
from audit_evidence_coverage import _review_days
from datetime import datetime, timezone
from pathlib import Path

def days_since(iso_date):
    d = datetime.strptime(iso_date, "%Y-%m-%d").date()
    return (datetime.now(timezone.utc).date() - d).days

def check_registry(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    results = []
    for module, info in data["modules"].items():
        priority = info.get("priority", "standard")
        window = _review_days(priority, data.get("review_policy", {}), module)
        age = days_since(info["last_checked"])
        stored_status = info.get("status", "yellow")
        due = age < 0 or age >= window or stored_status in ("yellow", "red")
        results.append({
            "module": module,
            "priority": priority,
            "stored_status": stored_status,
            "days_since_check": age,
            "review_window_days": window,
            "review_due": due
        })
    return results

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--registry", default="references/evidence-registry.json")
    args = p.parse_args()
    for item in check_registry(args.registry):
        print(json.dumps(item, ensure_ascii=False))
