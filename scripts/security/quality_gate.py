#!/usr/bin/env python3
"""Local, free and permanent quality gate (Ruff, ESLint, jscpd, diff-cover) that replaces the paid SonarCloud gate.

Every check fails closed: a malformed or empty report, an analysis that covered no files, or a missing field is an error,
never a pass. Findings that already existed when the baseline was taken are classified, not accepted: any finding that is not in
security/quality-baseline.json fails the gate. Only metadata (rule, file, line, severity, hashes) is published; messages and code
fragments stay on the runner. Thresholds live in security/quality-thresholds.json and are never relaxed to obtain a green check.
"""
import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
THRESHOLDS = ROOT / "security/quality-thresholds.json"
BASELINE = ROOT / "security/quality-baseline.json"
TOOLS = ("ruff", "eslint", "jscpd")


def fingerprint(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=True).encode()).hexdigest()


def relative(path, root):
    text = str(path).replace("\\", "/")
    prefix = str(root).replace("\\", "/").rstrip("/") + "/"
    return text[len(prefix):] if text.startswith(prefix) else text.removeprefix("/src/")


def collect_ruff(data, root):
    if not isinstance(data, list):
        raise ValueError("Ruff report must be a JSON list")
    findings = []
    for item in data:
        path = relative(item["filename"], root)
        findings.append({
            "tool": "ruff", "rule": item["code"] or "syntax-error", "file": path, "line": item["location"]["row"],
            "severity": "ERROR" if item["code"] is None or item["code"].startswith(("E9", "F82", "PLE")) else "WARNING",
            # The message names symbols but never carries a secret value; it is hashed, not published.
            "fingerprint": fingerprint("ruff", path, item["code"], item["message"]),
        })
    return findings


def collect_eslint(data, root):
    if not isinstance(data, list):
        raise ValueError("ESLint report must be a JSON list")
    findings = []
    for entry in data:
        path = relative(entry["filePath"], root)
        for message in entry["messages"]:
            severity = {1: "WARNING", 2: "ERROR"}[message["severity"]]
            rule = message.get("ruleId") or "parse-error"
            findings.append({
                "tool": "eslint", "rule": rule, "file": path, "line": message.get("line", 0), "severity": severity,
                "fingerprint": fingerprint("eslint", path, rule, message["message"]),
            })
    return findings


def collect_jscpd(data, root):
    if "statistics" not in data or "duplicates" not in data:
        raise ValueError("jscpd report has no statistics or duplicates")
    findings = []
    for item in data["duplicates"]:
        first, second = item["firstFile"], item["secondFile"]
        files = sorted([relative(first["name"], root), relative(second["name"], root)])
        findings.append({
            "tool": "jscpd", "rule": "duplicated-block", "file": files[0], "other_file": files[1], "line": first["start"],
            "lines": item["lines"], "severity": "WARNING",
            # Hash of the fragment text; the text itself is never published.
            "fingerprint": fingerprint("jscpd", files, hashlib.sha256(item.get("fragment", "").encode()).hexdigest()),
        })
    return findings


COLLECTORS = {"ruff": collect_ruff, "eslint": collect_eslint, "jscpd": collect_jscpd}


def load_thresholds(path=THRESHOLDS):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    for key in ("new_code_coverage_min_percent", "duplication_max_percent", "eslint_errors_max", "ruff_errors_max"):
        if not isinstance(data.get(key), (int, float)):
            raise ValueError("Missing threshold: " + key)
    return data


def new_findings(current, baseline_entries):
    allowed = Counter(item["fingerprint"] for item in baseline_entries)
    new = []
    for item in current:
        if allowed[item["fingerprint"]] > 0:
            allowed[item["fingerprint"]] -= 1
        else:
            new.append(item)
    return new


def evaluate(tool, data, baseline, thresholds, root, files_analyzed):
    if tool not in TOOLS:
        raise ValueError("Unknown tool")
    findings = COLLECTORS[tool](data, root)
    if files_analyzed is None and tool == "eslint":
        files_analyzed = len(data)
    if files_analyzed is None and tool == "jscpd":
        files_analyzed = data["statistics"]["total"]["sources"]
    if files_analyzed is None or files_analyzed < 1:
        raise ValueError(tool + " analyzed no files; refusing to report a pass")
    entries = baseline["tools"][tool]["findings"]
    new = new_findings(findings, entries)
    reasons = []
    if new:
        reasons.append("NEW_FINDINGS")
    if tool == "eslint" and sum(1 for f in findings if f["severity"] == "ERROR") > thresholds["eslint_errors_max"]:
        reasons.append("ESLINT_ERRORS")
    if tool == "ruff" and sum(1 for f in findings if f["severity"] == "ERROR") > thresholds["ruff_errors_max"]:
        reasons.append("RUFF_ERRORS")
    percentage = None
    if tool == "jscpd":
        percentage = data["statistics"]["total"]["percentage"]
        if percentage > thresholds["duplication_max_percent"]:
            reasons.append("DUPLICATION_ABOVE_THRESHOLD")
    return {
        "tool": tool, "files_analyzed": files_analyzed, "findings": len(findings), "baseline_findings": len(entries),
        "new_findings": [{k: v for k, v in f.items()} for f in new], "duplication_percent": percentage,
        "passed": not reasons, "reasons": reasons,
    }


def measured_files(xml_texts, lcov_texts, root=ROOT):
    """Repository-relative names of the files present in the Cobertura XML and lcov reports.

    Cobertura names are relative to one of the report's <source> roots (several when the project measures several directories),
    so each name is also joined with every source root, made relative to the repository.
    """
    names = set()
    prefix = str(root).replace("\\", "/").rstrip("/") + "/"
    for text in xml_texts:
        sources = []
        for source in re.findall(r"<source>([^<]+)</source>", text):
            source = source.strip().replace("\\", "/")
            source = source[len(prefix):] if source.startswith(prefix) else source
            if source not in ("", ".") and not source.startswith("/"):
                sources.append(source.rstrip("/"))
        for filename in re.findall(r'<class\b[^>]*\bfilename="([^"]+)"', text):
            filename = filename.replace("\\", "/").removeprefix("./")
            names.add(filename)
            names.update(source + "/" + filename for source in sources)
    for text in lcov_texts:
        names.update(match.strip().replace("\\", "/") for match in re.findall(r"^SF:(.+)$", text, flags=re.M))
    return names


def is_coverage_source(path, rules):
    name = path.rsplit("/", 1)[-1]
    py, js = rules["python"], rules["javascript"]
    if path.endswith(tuple(py["suffixes"])) and path.startswith(tuple(py["prefixes"])) and not name.startswith(tuple(py["exclude_name_prefixes"])):
        return True
    return path.endswith(tuple(js["suffixes"])) and path.startswith(tuple(js["prefixes"])) and not any(part in "/" + path for part in js["exclude_infixes"])


def unmeasured_added_lines(unified_diff, measured, rules):
    """Added executable-looking lines of changed source files that no coverage report mentions: {file: [line numbers]}."""
    result, current, line_no = {}, None, 0
    for raw in unified_diff.splitlines():
        if raw.startswith("+++ "):
            target = raw[4:].strip()
            current = target[2:] if target.startswith("b/") else None
            if current is not None and (current in measured or not is_coverage_source(current, rules)):
                current = None
            continue
        match = re.match(r"^@@ -\d+(?:,\d+)? \+(\d+)", raw)
        if match:
            line_no = int(match.group(1))
            continue
        if current is None or not raw.startswith("+") or raw.startswith("+++"):
            continue
        text = raw[1:].strip()
        if text and not text.startswith(("#", "//", "/*", "*", "*/")):
            result.setdefault(current, []).append(line_no)
        line_no += 1
    return result


def evaluate_diff_coverage(reports, thresholds, unmeasured=None):
    """diff-cover JSON reports (one per coverage format) plus changed source files missing from every report."""
    if isinstance(reports, dict):
        reports = [reports]
    if not reports:
        raise ValueError("No diff-cover report")
    total = violations = 0
    uncovered = {}
    for report in reports:
        if "total_num_lines" not in report or "total_num_violations" not in report:
            raise ValueError("diff-cover report has no totals")
        total += report["total_num_lines"]
        violations += report["total_num_violations"]
        for name, data in report.get("src_stats", {}).items():
            if data.get("violation_lines"):
                uncovered[name] = data["violation_lines"]
    unmeasured = unmeasured or {}
    for lines in unmeasured.values():
        total += len(lines)
        violations += len(lines)
    minimum = thresholds["new_code_coverage_min_percent"]
    if total == 0:
        return {"tool": "diff-coverage", "new_executable_lines": 0, "percent": None, "minimum_percent": minimum, "passed": True,
                "reasons": [], "note": "No new executable line was measured, as in the replaced gate."}
    percent = round(100.0 * (total - violations) / total, 2)
    reasons = [] if percent >= minimum else ["NEW_CODE_COVERAGE_BELOW_THRESHOLD"]
    return {"tool": "diff-coverage", "new_executable_lines": total, "uncovered_lines_count": violations, "percent": percent, "minimum_percent": minimum,
            "uncovered_lines": uncovered, "unmeasured_changed_files": {name: len(lines) for name, lines in unmeasured.items()},
            "passed": not reasons, "reasons": reasons}


def build_baseline(reports, root, head):
    tools = {}
    for tool, (data, version) in reports.items():
        findings = COLLECTORS[tool](data, root)
        for item in findings:
            item.update({"origin": "PREEXISTING", "owner": "UNASSIGNED", "priority": "P1" if item["severity"] == "ERROR" else "P2"})
        tools[tool] = {"tool_version": version, "findings": findings}
    return {
        "schema_version": 1, "base_head": head,
        "purpose": "Classification only: no finding is ignored and no gate is relaxed. Any finding not listed here fails the gate.",
        "exceptions": [], "tools": tools,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    check = sub.add_parser("check")
    check.add_argument("tool", choices=TOOLS)
    check.add_argument("--files-analyzed", type=int, default=None, help="required for ruff; derived from the report for eslint and jscpd")
    check.add_argument("--root", default=str(ROOT))
    check.add_argument("--baseline", default=str(BASELINE))
    check.add_argument("--thresholds", default=str(THRESHOLDS))
    diff = sub.add_parser("diff-coverage")
    diff.add_argument("--thresholds", default=str(THRESHOLDS))
    diff.add_argument("--unified-diff", required=True, help="git diff --unified=0 of the change")
    diff.add_argument("--root", default=str(ROOT))
    diff.add_argument("--xml", action="append", default=[], help="Cobertura XML coverage report")
    diff.add_argument("--lcov", action="append", default=[], help="lcov coverage report")
    diff.add_argument("reports", nargs="+", help="diff-cover JSON reports")
    base = sub.add_parser("baseline")
    base.add_argument("--root", default=str(ROOT))
    base.add_argument("--head", required=True)
    for tool in TOOLS:
        base.add_argument("--" + tool, required=True, help="raw JSON report")
        base.add_argument("--" + tool + "-version", required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "baseline":
            reports = {tool: (json.loads(Path(getattr(args, tool)).read_text(encoding="utf-8")), getattr(args, tool + "_version")) for tool in TOOLS}
            json.dump(build_baseline(reports, args.root, args.head), sys.stdout, indent=2, ensure_ascii=False)
            sys.stdout.write("\n")
            return 0
        thresholds = load_thresholds(args.thresholds)
        if args.command == "diff-coverage":
            if not args.xml and not args.lcov:
                raise ValueError("At least one measured coverage report is required")
            measured = measured_files([Path(n).read_text(encoding="utf-8") for n in args.xml], [Path(n).read_text(encoding="utf-8") for n in args.lcov], args.root)
            if not measured:
                raise ValueError("The measured coverage reports name no file")
            unmeasured = unmeasured_added_lines(Path(args.unified_diff).read_text(encoding="utf-8"), measured, thresholds["coverage_sources"])
            summary = evaluate_diff_coverage([json.loads(Path(name).read_text(encoding="utf-8")) for name in args.reports], thresholds, unmeasured)
        else:
            data = json.load(sys.stdin)
            baseline = json.loads(Path(args.baseline).read_text(encoding="utf-8"))
            if baseline.get("exceptions"):
                raise ValueError("Exceptions need an owner, justification and review date before they can be honoured")
            summary = evaluate(args.tool, data, baseline, thresholds, args.root, args.files_analyzed)
    except (ValueError, KeyError, TypeError, json.JSONDecodeError) as error:
        print("Quality gate error (failing closed): " + type(error).__name__ + ": " + str(error)[:200], file=sys.stderr)
        return 2
    json.dump(summary, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")
    return 0 if summary["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
