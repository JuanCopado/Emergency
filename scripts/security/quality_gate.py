#!/usr/bin/env python3
"""Local, free and permanent quality gate (Ruff, ESLint, jscpd, diff-cover) that replaces the paid SonarCloud gate.

Every check fails closed: a malformed or empty report, an analysis that covered no files, or a missing field is an error,
never a pass. Findings that already existed when the baseline was taken are classified, not accepted: any finding that is not in
security/quality-baseline.json fails the gate. Only metadata (rule, file, line, severity, hashes) is published; messages and code
fragments stay on the runner. Thresholds live in security/quality-thresholds.json and are never relaxed to obtain a green check.

Every summary carries one status: PASS, FAIL, NOT_EXECUTED, CONFIGURATION_ERROR or TOOL_ERROR. Only PASS exits with 0.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
THRESHOLDS = ROOT / "security/quality-thresholds.json"
BASELINE = ROOT / "security/quality-baseline.json"
TOOLS = ("ruff", "eslint", "jscpd")
STATUS_EXIT = {"PASS": 0, "FAIL": 1, "CONFIGURATION_ERROR": 2, "TOOL_ERROR": 3, "NOT_EXECUTED": 4}
# Floors of the replaced SonarCloud gate. A thresholds file weaker than these is a configuration error, never a relaxation.
FLOORS = {"new_code_coverage_min_percent": (">=", 80), "duplication_max_percent": ("<=", 3), "eslint_errors_max": ("<=", 0), "ruff_errors_max": ("<=", 0)}
LANGUAGES = {"python": (".py",), "javascript": (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs")}
# Files that define the gate's own criteria. A change to any of them is never accepted by the change itself: it needs an
# independent review against the previously accepted reference (see security/QUALITY_GATE_LOCAL_2026-12-01.md).
PROTECTED = (
    ".coveragerc", ".semgrepignore", ".github/CODEOWNERS", ".github/workflows/security-and-quality.yml", ".github/workflows/local-review-qa.yml",
    "app/eslint.config.js", "app/vite.config.ts", "scripts/security/quality_gate.py", "scripts/security/combine_measured_coverage.py",
    "scripts/security/report.py", "security/quality-thresholds.json", "security/quality-baseline.json", "security/ruff.toml", "security/jscpd.json",
    "security/requirements-quality.in", "security/requirements-quality.txt", "security/quality-tools/package.json",
    "security/baseline.json", "security/requirements-ci.txt", "security/requirements-blood-gas-ci.txt", "security/requirements-ptbxl-ci.txt", "security/requirements-t06-ci.txt",
    "security/picomatch-mitigation.json", ".github/workflows/picomatch-mitigation-ci.yml",
    "app/scripts/picomatch-mitigation.mjs", "app/scripts/picomatch-mitigation.node-test.mjs", "app/scripts/picomatch-runtime-policy.cjs",
    "app/scripts/check-picomatch-coverage.mjs", "app/scripts/build-dependency-guard.mjs", "app/scripts/build-identity.mjs",
    "app/scripts/clinical-api-boundary.mjs", "tools/t06-localhost-lab/recovered/b1/requirements.lock",
    "scripts/prepare_blood_gas_model.py",
    "tools/blood-gas-ocr/package.json",
    "tools/blood-gas-ocr/package-lock.json",
    "clinical/requirements-blood-gas.txt",
    "clinical/requirements-multimodal.txt",
    "clinical/requirements-test.txt",
    "clinical/requirements.txt",
    "security/tests/test_governance_contract.py", "security/tests/test_quality_gate.py", "security/tests/test_report.py",
    "security/tests/test_combine_measured_coverage.py", "security/tests/test_coverage_artifact_handoff.py",
    "security/quality-tools/package-lock.json", "security/rules/security.yml", "security/trivy.yaml", "security/eslint.extra-scope.config.mjs",
)


def protected_path(path):
    # Protect newly added rules and security tests as well as the named files.
    return path in PROTECTED or path.removeprefix('"').startswith(("security/rules/", "security/tests/"))


class ConfigurationError(ValueError):
    """The gate's own configuration (thresholds, baseline, arguments, identity) is missing or invalid."""


class ToolError(ValueError):
    """An analyzer report is missing, empty, malformed or internally inconsistent."""


def identity():
    """Commit, tree and run of the analysis, as fixed by the workflow; stamped on every summary."""
    return {key: os.environ.get(name) or None for key, name in (("commit", "GATE_COMMIT"), ("tree", "GATE_TREE"), ("run_id", "GATE_RUN_ID"))}


def language_of(path):
    for language, suffixes in LANGUAGES.items():
        if path.endswith(suffixes):
            return language
    return None


def fingerprint(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=True).encode()).hexdigest()


def relative(path, root):
    text = str(path).replace("\\", "/")
    prefix = str(root).replace("\\", "/").rstrip("/") + "/"
    return text[len(prefix):] if text.startswith(prefix) else text.removeprefix("/src/")


def collect_ruff(data, root):
    if not isinstance(data, list):
        raise ToolError("Ruff report must be a JSON list")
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
        raise ToolError("ESLint report must be a JSON list")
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
    if not isinstance(data, dict) or "statistics" not in data or "duplicates" not in data:
        raise ToolError("jscpd report has no statistics or duplicates")
    findings = []
    for item in data["duplicates"]:
        first, second = item["firstFile"], item["secondFile"]
        files = sorted([relative(first["name"], root), relative(second["name"], root)])
        fragment = item.get("fragment")
        if not isinstance(fragment, str) or not fragment:
            raise ToolError("jscpd duplicate without fragment: its fingerprint would not identify the block")
        findings.append({
            "tool": "jscpd", "rule": "duplicated-block", "file": files[0], "other_file": files[1], "line": first["start"],
            "lines": item["lines"], "severity": "WARNING",
            # Hash of the fragment text with normalised line endings (a Windows checkout yields CRLF); the text is never published.
            "fingerprint": fingerprint("jscpd", files, hashlib.sha256(fragment.replace("\r\n", "\n").encode()).hexdigest()),
        })
    return findings


COLLECTORS = {"ruff": collect_ruff, "eslint": collect_eslint, "jscpd": collect_jscpd}


def read_json(path, error):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as problem:
        raise error("Cannot read " + Path(path).name + ": " + type(problem).__name__) from problem


def load_thresholds(path=THRESHOLDS):
    data = read_json(path, ConfigurationError)
    for key, (operator, limit) in FLOORS.items():
        value = data.get(key) if isinstance(data, dict) else None
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ConfigurationError("Missing threshold: " + key)
        if (operator == ">=" and value < limit) or (operator == "<=" and value > limit):
            raise ConfigurationError("Threshold weaker than the accepted floor: " + key)
    return data


def load_baseline(path=BASELINE):
    """The accepted classification of pre-existing findings. It never carries exceptions, messages or unclassified entries."""
    data = read_json(path, ConfigurationError)
    if not isinstance(data, dict) or not isinstance(data.get("tools"), dict):
        raise ConfigurationError("Baseline has no tools section")
    if data.get("exceptions"):
        raise ConfigurationError("Exceptions need an owner, justification and review date before they can be honoured")
    for tool, section in data["tools"].items():
        for finding in section.get("findings", []):
            if finding.get("origin") != "PREEXISTING" or "message" in finding or not re.fullmatch(r"[0-9a-f]{64}", str(finding.get("fingerprint"))):
                raise ConfigurationError("Unclassified or malformed baseline entry for " + tool)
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
        raise ConfigurationError("Unknown tool")
    findings = COLLECTORS[tool](data, root)
    if files_analyzed is None and tool == "eslint":
        files_analyzed = len(data)
    if files_analyzed is None and tool == "jscpd":
        files_analyzed = data["statistics"]["total"]["sources"]
    if files_analyzed is None or files_analyzed < 1:
        raise ToolError(tool + " analyzed no files; refusing to report a pass")
    if tool not in baseline["tools"]:
        raise ConfigurationError("Baseline has no section for " + tool)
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
        if isinstance(percentage, bool) or not isinstance(percentage, (int, float)) or not 0 <= percentage <= 100:
            raise ToolError("jscpd duplication percentage is invalid")
        if percentage > thresholds["duplication_max_percent"]:
            reasons.append("DUPLICATION_ABOVE_THRESHOLD")
    return {
        "tool": tool, "status": "FAIL" if reasons else "PASS", "files_analyzed": files_analyzed, "findings": len(findings),
        "baseline_findings": len(entries), "new_findings": [dict(f) for f in new], "duplication_percent": percentage,
        "passed": not reasons, "reasons": reasons, "identity": identity(),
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
        for match in re.findall(r"^SF:(.+)$", text, flags=re.M):
            name = match.strip().replace("\\", "/")
            names.add(name[len(prefix):] if name.startswith(prefix) else name.removeprefix("./"))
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
            if target.startswith('"'):
                # git quotes unusual paths; such a file could otherwise escape the check. Run git diff with core.quotePath=false.
                raise ToolError("Quoted path in the unified diff; cannot attribute its added lines")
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


def nonnegative_int(value):
    return isinstance(value, int) and not isinstance(value, bool) and value >= 0


def measure(lines, uncovered):
    return {"lines": lines, "uncovered_lines": uncovered, "percent": round(100.0 * (lines - uncovered) / lines, 2) if lines else None}


def diff_report_totals(report, language):
    """Totals of one diff-cover JSON report, checked against its per-file lines and against the language it must cover."""
    if not isinstance(report, dict) or not nonnegative_int(report.get("total_num_lines")) or not nonnegative_int(report.get("total_num_violations")):
        raise ToolError("diff-cover report has no valid totals")
    lines, violations, stats = report["total_num_lines"], report["total_num_violations"], report.get("src_stats", {})
    if violations > lines or not isinstance(stats, dict):
        raise ToolError("diff-cover report totals are inconsistent")
    uncovered, counted, covered = {}, 0, 0
    for name, data in stats.items():
        if language_of(name) != language:
            raise ToolError("The " + language + " diff-cover report names a file of another language")
        counted += len(data.get("violation_lines", []))
        covered += len(data.get("covered_lines", []))
        if data.get("violation_lines"):
            uncovered[name] = data["violation_lines"]
    if counted != violations or counted + covered != lines:
        raise ToolError("diff-cover totals disagree with its per-file lines")
    return lines, violations, uncovered


def incremental_coverage(reports, unmeasured, minimum):
    """New-code coverage per language and combined; a favourable language cannot hide a regression in the other."""
    if set(reports) != set(LANGUAGES):
        raise ConfigurationError("One diff-cover report per language is required: python and javascript")
    totals, uncovered = {language: [0, 0] for language in LANGUAGES}, {}
    for language, report in reports.items():
        lines, violations, files = diff_report_totals(report, language)
        totals[language] = [totals[language][0] + lines, totals[language][1] + violations]
        uncovered.update(files)
    for name, lines in unmeasured.items():
        language = language_of(name)
        if language is None:
            raise ConfigurationError("Coverage source of unknown language: " + name)
        totals[language] = [totals[language][0] + len(lines), totals[language][1] + len(lines)]
    combined = measure(sum(t[0] for t in totals.values()), sum(t[1] for t in totals.values()))
    reasons = ["NEW_CODE_COVERAGE_BELOW_THRESHOLD"] if combined["lines"] and combined["percent"] < minimum else []
    for language, (lines, violations) in totals.items():
        if lines and measure(lines, violations)["percent"] < minimum:
            reasons.append(language.upper() + "_NEW_CODE_COVERAGE_BELOW_THRESHOLD")
    status = ("FAIL" if reasons else "PASS") if combined["lines"] else "NOT_APPLICABLE"
    return {"status": status, "reasons": reasons, "combined": combined, **{language: measure(*t) for language, t in totals.items()},
            "uncovered_lines": uncovered, "unmeasured_changed_files": {name: len(lines) for name, lines in unmeasured.items()}}


def xml_totals(text):
    """(lines, uncovered) of a Cobertura report, checked against its own <line> elements."""
    header = re.search(r"<coverage\b[^>]*>", text)
    valid = re.search(r'\blines-valid="(\d+)"', header.group(0)) if header else None
    covered = re.search(r'\blines-covered="(\d+)"', header.group(0)) if header else None
    hits = [int(value) for value in re.findall(r'<line\b[^>]*\bhits="(\d+)"', text)]
    if not valid or not covered or not hits:
        raise ToolError("Cobertura report has no measured line")
    if len(hits) != int(valid.group(1)) or sum(1 for value in hits if value) != int(covered.group(1)):
        raise ToolError("Cobertura totals disagree with its lines")
    return len(hits), len(hits) - int(covered.group(1))


def lcov_totals(text):
    """(lines, uncovered) of an lcov report; every record's LF/LH must agree with its DA lines."""
    total = hit = 0
    for record in text.split("end_of_record"):
        if "SF:" not in record:
            continue
        hits = [int(value) for value in re.findall(r"^DA:\d+,(\d+)", record, flags=re.M)]
        found, lines_hit = re.search(r"^LF:(\d+)\s*$", record, flags=re.M), re.search(r"^LH:(\d+)\s*$", record, flags=re.M)
        if not found or not lines_hit or int(found.group(1)) != len(hits) or int(lines_hit.group(1)) != sum(1 for value in hits if value):
            raise ToolError("lcov totals disagree with its DA lines")
        total, hit = total + len(hits), hit + int(lines_hit.group(1))
    if not total:
        raise ToolError("lcov report has no measured line")
    return total, total - hit


def full_coverage(xml_texts, lcov_texts):
    """Overall measured coverage per language and combined, after integrity checks. Independent of any diff."""
    if not xml_texts or not lcov_texts:
        raise ConfigurationError("Both the Python (Cobertura) and the JavaScript/TypeScript (lcov) measurements are required")
    python, javascript = [0, 0], [0, 0]
    for text in xml_texts:
        lines, uncovered = xml_totals(text)
        python = [python[0] + lines, python[1] + uncovered]
    for text in lcov_texts:
        lines, uncovered = lcov_totals(text)
        javascript = [javascript[0] + lines, javascript[1] + uncovered]
    return {"status": "PASS", "python": measure(*python), "javascript": measure(*javascript),
            "combined": measure(python[0] + javascript[0], python[1] + javascript[1])}


def evaluate_diff_coverage(reports, thresholds, unmeasured, overall):
    """Incremental verdict when there are new executable lines; otherwise the full measurement check, never a reported incremental pass."""
    minimum = thresholds["new_code_coverage_min_percent"]
    incremental = incremental_coverage(reports, unmeasured or {}, minimum)
    applicable = incremental["status"] != "NOT_APPLICABLE"
    status = incremental["status"] if applicable else overall["status"]
    note = None if applicable else ("No new executable line: incremental coverage is NOT_APPLICABLE and is not reported as a pass; "
                                    "the verdict is the full, diff-independent measurement check.")
    return {"tool": "diff-coverage", "mode": "incremental" if applicable else "full", "status": status, "passed": status == "PASS",
            "reasons": incremental["reasons"], "minimum_percent": minimum, "percent": incremental["combined"]["percent"],
            "incremental": incremental, "overall": overall, "note": note, "identity": identity()}


def evaluate_governance(name_status, base, head):
    """Changes to the gate's own criteria (PROTECTED) between the accepted base and the candidate."""
    if not all(re.fullmatch(r"[0-9a-f]{40}", value or "") for value in (base, head)):
        raise ConfigurationError("Governance needs the exact base and head commits")
    changed = []
    for line in name_status.splitlines():
        if not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) < 2 or not re.fullmatch(r"[ACDMRTUX]\d*", parts[0]):
            raise ToolError("Malformed git name-status line")
        changed += [{"change": parts[0][0], "path": path} for path in parts[1:] if protected_path(path)]
    reasons = ["GOVERNANCE_CHANGE_REQUIRES_INDEPENDENT_REVIEW"] if changed else []
    return {"tool": "governance", "status": "FAIL" if reasons else "PASS", "passed": not reasons, "reasons": reasons,
            "base": base, "head": head, "protected_changes": changed, "identity": identity()}


def evaluate_aggregate(needs, summaries, required, expected):
    """One stable verdict: every upstream job succeeded and every required summary is a PASS of this exact commit, tree and run."""
    if not all(expected.values()):
        raise ConfigurationError("The aggregate check needs the commit, tree and run identity")
    if not isinstance(needs, dict) or not needs:
        raise ConfigurationError("No upstream job results")
    reasons = ["JOB_" + name.upper().replace("-", "_") + "_" + str(data.get("result")).upper()
               for name, data in sorted(needs.items()) if data.get("result") != "success"]
    by_tool, statuses = {}, {}
    for summary in summaries:
        by_tool.setdefault(summary.get("tool"), []).append(summary)
    for tool in required:
        found, label = by_tool.get(tool, []), "SUMMARY_" + tool.upper().replace("-", "_")
        statuses[tool] = found[0].get("status") if len(found) == 1 else "MISSING_OR_DUPLICATED"
        if len(found) != 1:
            reasons.append(label + "_MISSING_OR_DUPLICATED")
        elif found[0].get("identity") != expected:
            reasons.append(label + "_FROM_ANOTHER_COMMIT_TREE_OR_RUN")
        elif found[0].get("status") != "PASS":
            reasons.append(label + "_" + str(found[0].get("status")))
    return {"tool": "independent-code-quality", "status": "FAIL" if reasons else "PASS", "passed": not reasons, "reasons": reasons,
            "jobs": {name: data.get("result") for name, data in sorted(needs.items())}, "summaries": statuses, "identity": expected}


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


def read_text(name):
    try:
        return Path(name).read_text(encoding="utf-8")
    except OSError as problem:
        raise ToolError("Cannot read report " + Path(name).name) from problem


def run_check(args):
    thresholds, baseline = load_thresholds(args.thresholds), load_baseline(args.baseline)
    try:
        data = json.load(sys.stdin)
    except ValueError as problem:
        raise ToolError("The " + args.tool + " report is not JSON") from problem
    return evaluate(args.tool, data, baseline, thresholds, args.root, args.files_analyzed)


def run_diff_coverage(args):
    thresholds = load_thresholds(args.thresholds)
    xml_texts, lcov_texts = [read_text(n) for n in args.xml], [read_text(n) for n in args.lcov]
    overall = full_coverage(xml_texts, lcov_texts)
    measured = measured_files(xml_texts, lcov_texts, args.root)
    unmeasured = unmeasured_added_lines(read_text(args.unified_diff), measured, thresholds["coverage_sources"])
    reports = {"python": read_json(args.python_report, ToolError), "javascript": read_json(args.js_report, ToolError)}
    return evaluate_diff_coverage(reports, thresholds, unmeasured, overall)


def run_not_executed(args):
    if not re.fullmatch(r"[A-Z][A-Z0-9_]{2,80}", args.reason):
        raise ConfigurationError("Reason must be an upper-case code")
    return {"tool": args.tool, "status": "NOT_EXECUTED", "passed": False, "reasons": [args.reason], "identity": identity()}


def run_governance(args):
    return evaluate_governance(read_text(args.name_status), args.base, args.head)


def run_aggregate(args):
    needs = read_json(args.needs, ConfigurationError)
    summaries = [read_json(path, ToolError) for path in sorted(Path(args.summaries_dir).rglob("*.summary.json"))]
    return evaluate_aggregate(needs, summaries, args.require, identity())


HANDLERS = {"check": run_check, "diff-coverage": run_diff_coverage, "not-executed": run_not_executed, "governance": run_governance, "aggregate": run_aggregate}


def build_parser():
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
    diff.add_argument("--unified-diff", required=True, help="git diff --unified=0 of the change, from the exact base commit")
    diff.add_argument("--root", default=str(ROOT))
    diff.add_argument("--xml", action="append", required=True, help="Cobertura XML coverage report (Python)")
    diff.add_argument("--lcov", action="append", required=True, help="lcov coverage report (JavaScript/TypeScript)")
    diff.add_argument("--python-report", required=True, help="diff-cover JSON report of the Cobertura XML")
    diff.add_argument("--js-report", required=True, help="diff-cover JSON report of the lcov file")
    skipped = sub.add_parser("not-executed", help="record a required analysis that could not run; never a pass")
    skipped.add_argument("tool")
    skipped.add_argument("--reason", required=True)
    governance = sub.add_parser("governance")
    governance.add_argument("--name-status", required=True, help="git diff --name-status --no-renames BASE HEAD")
    governance.add_argument("--base", required=True)
    governance.add_argument("--head", required=True)
    aggregate = sub.add_parser("aggregate")
    aggregate.add_argument("--needs", required=True, help="toJSON(needs) of the aggregate job")
    aggregate.add_argument("--summaries-dir", required=True)
    aggregate.add_argument("--require", action="append", required=True, help="tool whose PASS summary is required")
    base = sub.add_parser("baseline")
    base.add_argument("--root", default=str(ROOT))
    base.add_argument("--head", required=True)
    for tool in TOOLS:
        base.add_argument("--" + tool, required=True, help="raw JSON report")
        base.add_argument("--" + tool + "-version", required=True)
    return parser


def failure(tool, status, error):
    detail = type(error).__name__ + ": " + str(error)[:200]
    print("Quality gate " + status + " (failing closed): " + detail, file=sys.stderr)
    return {"tool": tool, "status": status, "passed": False, "reasons": [status], "error": detail, "identity": identity()}


def main(argv=None):
    args = build_parser().parse_args(argv)
    if args.command == "baseline":
        reports = {tool: (read_json(getattr(args, tool), ToolError), getattr(args, tool + "_version")) for tool in TOOLS}
        json.dump(build_baseline(reports, args.root, args.head), sys.stdout, indent=2, ensure_ascii=False)
        sys.stdout.write("\n")
        return 0
    tool = getattr(args, "tool", None) or args.command
    try:
        summary = HANDLERS[args.command](args)
    except ConfigurationError as error:
        summary = failure(tool, "CONFIGURATION_ERROR", error)
    except (ValueError, KeyError, TypeError, AttributeError, IndexError) as error:
        summary = failure(tool, "TOOL_ERROR", error)
    json.dump(summary, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")
    return STATUS_EXIT[summary["status"]]


if __name__ == "__main__":
    sys.exit(main())
