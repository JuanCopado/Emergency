import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/security"))
import quality_gate as gate  # noqa: E402

THRESHOLDS = gate.load_thresholds()
RUFF = [{"filename": "/work/clinical/scripts/a.py", "code": "F401", "message": "`os` imported but unused SECRET-LIKE-TEXT", "location": {"row": 3}}]
ESLINT = [{"filePath": "/work/app/src/a.ts", "messages": [{"ruleId": "no-undef", "severity": 2, "message": "x is not defined", "line": 4}]}]
JSCPD = {"statistics": {"total": {"percentage": 0.5, "sources": 10}}, "duplicates": [
    {"lines": 12, "fragment": "private text", "firstFile": {"name": "/work/a.py", "start": 1}, "secondFile": {"name": "/work/b.py", "start": 9}}]}


XML_OK = ('<coverage lines-valid="2" lines-covered="1" line-rate="0.5"><sources><source>/work</source></sources>'
          '<class name="a" filename="scripts/a.py" line-rate="0.5"><lines><line number="1" hits="1"/><line number="2" hits="0"/></lines></class></coverage>')
LCOV_OK = "TN:\nSF:app/src/a.ts\nDA:1,1\nDA:2,0\nLF:2\nLH:1\nend_of_record\n"
OVERALL = gate.full_coverage([XML_OK], [LCOV_OK])


def diff_report(**files):
    """diff-cover JSON as version 9.7.2 writes it; each keyword is a file: (covered lines, uncovered lines)."""
    stats = {name.replace("__", "/").replace("_DOT_", "."): {"covered_lines": c, "violation_lines": v} for name, (c, v) in files.items()}
    return {"src_stats": stats, "total_num_lines": sum(len(c) + len(v) for c, v in files.values()),
            "total_num_violations": sum(len(v) for _, v in files.values())}


EMPTY = {"src_stats": {}, "total_num_lines": 0, "total_num_violations": 0}


def baseline_for(tool, data, root="/work"):
    findings = [dict(f, origin="PREEXISTING", owner="UNASSIGNED") for f in gate.COLLECTORS[tool](data, root)]
    return {"exceptions": [], "tools": {tool: {"findings": findings}}}


class QualityGate(unittest.TestCase):
    def test_thresholds_are_not_weaker_than_the_replaced_sonar_gate(self):
        self.assertGreaterEqual(THRESHOLDS["new_code_coverage_min_percent"], 80)
        self.assertLessEqual(THRESHOLDS["duplication_max_percent"], 3)
        self.assertEqual(THRESHOLDS["eslint_errors_max"], 0)
        self.assertEqual(THRESHOLDS["ruff_errors_max"], 0)

    def test_baseline_findings_pass_and_a_new_finding_fails(self):
        baseline = baseline_for("ruff", RUFF)
        self.assertTrue(gate.evaluate("ruff", RUFF, baseline, THRESHOLDS, "/work", 5)["passed"])
        more = RUFF + [{"filename": "/work/clinical/scripts/b.py", "code": "B023", "message": "closure", "location": {"row": 9}}]
        summary = gate.evaluate("ruff", more, baseline, THRESHOLDS, "/work", 5)
        self.assertFalse(summary["passed"])
        self.assertEqual([f["rule"] for f in summary["new_findings"]], ["B023"])

    def test_a_second_occurrence_of_a_baselined_finding_is_new(self):
        baseline = baseline_for("ruff", RUFF)
        twice = RUFF + [dict(RUFF[0], location={"row": 40})]
        self.assertFalse(gate.evaluate("ruff", twice, baseline, THRESHOLDS, "/work", 5)["passed"])

    def test_line_moves_do_not_create_new_findings(self):
        baseline = baseline_for("ruff", RUFF)
        moved = [dict(RUFF[0], location={"row": 300})]
        self.assertTrue(gate.evaluate("ruff", moved, baseline, THRESHOLDS, "/work", 5)["passed"])

    def test_eslint_errors_fail_even_when_baselined(self):
        baseline = baseline_for("eslint", ESLINT)
        summary = gate.evaluate("eslint", ESLINT, baseline, THRESHOLDS, "/work", None)
        self.assertFalse(summary["passed"])
        self.assertIn("ESLINT_ERRORS", summary["reasons"])

    def test_duplication_above_the_threshold_fails_and_clones_are_baselined(self):
        baseline = baseline_for("jscpd", JSCPD)
        self.assertTrue(gate.evaluate("jscpd", JSCPD, baseline, THRESHOLDS, "/work", None)["passed"])
        high = json.loads(json.dumps(JSCPD))
        high["statistics"]["total"]["percentage"] = 3.5
        self.assertIn("DUPLICATION_ABOVE_THRESHOLD", gate.evaluate("jscpd", high, baseline, THRESHOLDS, "/work", None)["reasons"])

    def test_empty_analysis_and_malformed_reports_fail_closed(self):
        baseline = baseline_for("ruff", [])
        with self.assertRaises(ValueError):
            gate.evaluate("ruff", [], baseline, THRESHOLDS, "/work", 0)
        with self.assertRaises(ValueError):
            gate.evaluate("ruff", [], baseline, THRESHOLDS, "/work", None)
        with self.assertRaises(ValueError):
            gate.evaluate("eslint", {"not": "a list"}, baseline_for("eslint", []), THRESHOLDS, "/work", None)
        with self.assertRaises(ValueError):
            gate.evaluate("eslint", [], baseline_for("eslint", []), THRESHOLDS, "/work", None)

    def test_diff_coverage_enforces_the_minimum_per_language_and_combined(self):
        python = diff_report(scripts__a_DOT_py=([1, 2, 3, 4, 5], [6]))
        js = diff_report(app__src__a_DOT_ts=([1, 2, 3, 4], []))
        ok = gate.evaluate_diff_coverage({"python": python, "javascript": js}, THRESHOLDS, {}, OVERALL)
        self.assertEqual((ok["status"], ok["mode"], ok["percent"]), ("PASS", "incremental", 90.0))
        self.assertEqual(ok["incremental"]["python"]["percent"], 83.33)
        edge = gate.evaluate_diff_coverage({"python": diff_report(scripts__a_DOT_py=([1, 2, 3, 4], [5])), "javascript": EMPTY}, THRESHOLDS, {}, OVERALL)
        self.assertEqual((edge["status"], edge["percent"]), ("PASS", 80.0))
        # A favourable language cannot hide a regression in the other one: combined 82 %, JavaScript 50 %.
        hidden = gate.evaluate_diff_coverage({"python": diff_report(scripts__a_DOT_py=(list(range(1, 46)), [])),
                                              "javascript": diff_report(app__src__a_DOT_ts=([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]))}, THRESHOLDS, {}, OVERALL)
        self.assertEqual(hidden["status"], "FAIL")
        self.assertEqual(hidden["reasons"], ["JAVASCRIPT_NEW_CODE_COVERAGE_BELOW_THRESHOLD"])
        self.assertEqual(hidden["incremental"]["uncovered_lines"], {"app/src/a.ts": [6, 7, 8, 9, 10]})

    def test_no_new_executable_line_is_not_reported_as_an_incremental_pass(self):
        summary = gate.evaluate_diff_coverage({"python": EMPTY, "javascript": EMPTY}, THRESHOLDS, {}, OVERALL)
        self.assertEqual((summary["mode"], summary["incremental"]["status"], summary["percent"]), ("full", "NOT_APPLICABLE", None))
        self.assertEqual(summary["status"], OVERALL["status"])
        self.assertIn("not reported as a pass", summary["note"])
        self.assertEqual(OVERALL["python"], {"lines": 2, "uncovered_lines": 1, "percent": 50.0})
        self.assertEqual(OVERALL["combined"]["lines"], 4)

    def test_invalid_or_inconsistent_coverage_reports_fail_closed(self):
        bad_reports = [
            {}, {"total_num_lines": 2, "total_num_violations": 3}, {"total_num_lines": -1, "total_num_violations": 0},
            {"total_num_lines": True, "total_num_violations": 0}, dict(diff_report(scripts__a_DOT_py=([1], [2])), total_num_lines=5),
            diff_report(app__src__a_DOT_ts=([1], [])),  # a JavaScript file in the Python report
        ]
        for report in bad_reports:
            with self.assertRaises(gate.ToolError, msg=report):
                gate.evaluate_diff_coverage({"python": report, "javascript": EMPTY}, THRESHOLDS, {}, OVERALL)
        with self.assertRaises(gate.ConfigurationError):
            gate.evaluate_diff_coverage({"python": EMPTY}, THRESHOLDS, {}, OVERALL)
        for xml in ("<coverage></coverage>", XML_OK.replace('lines-covered="1"', 'lines-covered="2"'), XML_OK.replace('lines-valid="2"', 'lines-valid="9"')):
            with self.assertRaises(gate.ToolError):
                gate.full_coverage([xml], [LCOV_OK])
        for lcov in ("", "TN:\n", LCOV_OK.replace("LH:1", "LH:2"), LCOV_OK.replace("LF:2", "LF:3"), LCOV_OK.replace("LF:2\n", "")):
            with self.assertRaises(gate.ToolError):
                gate.full_coverage([XML_OK], [lcov])
        with self.assertRaises(gate.ConfigurationError):
            gate.full_coverage([XML_OK], [])

    def test_thresholds_weaker_than_the_accepted_floor_are_rejected(self):
        for key, value in (("new_code_coverage_min_percent", 79.9), ("duplication_max_percent", 3.1), ("eslint_errors_max", 1), ("ruff_errors_max", 1),
                           ("new_code_coverage_min_percent", True)):
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / "t.json"
                path.write_text(json.dumps(dict(THRESHOLDS, **{key: value})), encoding="utf-8")
                with self.assertRaises(gate.ConfigurationError, msg=key):
                    gate.load_thresholds(path)
        with self.assertRaises(gate.ConfigurationError):
            gate.load_thresholds(ROOT / "does-not-exist.json")

    def test_baseline_entries_must_be_classified_fingerprints(self):
        good = baseline_for("ruff", RUFF)
        for finding in good["tools"]["ruff"]["findings"]:
            finding["origin"] = "PREEXISTING"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "b.json"
            path.write_text(json.dumps(good), encoding="utf-8")
            self.assertEqual(len(gate.load_baseline(path)["tools"]["ruff"]["findings"]), 1)
            for broken in ({"tools": "x"}, dict(good, exceptions=[{}]),
                           {"tools": {"ruff": {"findings": [dict(good["tools"]["ruff"]["findings"][0], origin="NEW")]}}},
                           {"tools": {"ruff": {"findings": [dict(good["tools"]["ruff"]["findings"][0], message="text")]}}},
                           {"tools": {"ruff": {"findings": [dict(good["tools"]["ruff"]["findings"][0], fingerprint="short")]}}}):
                path.write_text(json.dumps(broken), encoding="utf-8")
                with self.assertRaises(gate.ConfigurationError):
                    gate.load_baseline(path)
        with self.assertRaises(gate.ConfigurationError):
            gate.evaluate("eslint", ESLINT, {"tools": {}}, THRESHOLDS, "/work", None)

    def test_jscpd_fingerprints_ignore_line_endings_and_require_the_fragment(self):
        crlf = json.loads(json.dumps(JSCPD))
        crlf["duplicates"][0]["fragment"] = "private\r\ntext"
        lf = json.loads(json.dumps(JSCPD))
        lf["duplicates"][0]["fragment"] = "private\ntext"
        self.assertEqual(gate.collect_jscpd(crlf, "/work")[0]["fingerprint"], gate.collect_jscpd(lf, "/work")[0]["fingerprint"])
        for fragment in (None, ""):
            missing = json.loads(json.dumps(JSCPD))
            missing["duplicates"][0]["fragment"] = fragment
            with self.assertRaises(gate.ToolError):
                gate.collect_jscpd(missing, "/work")
        invalid = json.loads(json.dumps(JSCPD))
        invalid["statistics"]["total"]["percentage"] = "0.5"
        with self.assertRaises(gate.ToolError):
            gate.evaluate("jscpd", invalid, baseline_for("jscpd", JSCPD), THRESHOLDS, "/work", None)

    def test_governance_blocks_changes_to_the_gate_criteria(self):
        base, head = "a" * 40, "b" * 40
        clean = gate.evaluate_governance("M\tapp/src/a.ts\nA\tscripts/x.py\n", base, head)
        self.assertEqual((clean["status"], clean["protected_changes"]), ("PASS", []))
        changed = gate.evaluate_governance("M\tsecurity/quality-thresholds.json\nD\tsecurity/quality-baseline.json\nR100\tsecurity/ruff.toml\tsecurity/r.toml\n", base, head)
        self.assertEqual(changed["status"], "FAIL")
        self.assertEqual(changed["reasons"], ["GOVERNANCE_CHANGE_REQUIRES_INDEPENDENT_REVIEW"])
        self.assertEqual([c["path"] for c in changed["protected_changes"]], ["security/quality-thresholds.json", "security/quality-baseline.json", "security/ruff.toml"])
        with self.assertRaises(gate.ToolError):
            gate.evaluate_governance("garbage line\n", base, head)
        with self.assertRaises(gate.ConfigurationError):
            gate.evaluate_governance("", "", head)

    def test_aggregate_rejects_failed_jobs_missing_summaries_and_other_identities(self):
        ident = {"commit": "a" * 40, "tree": "b" * 40, "run_id": "7"}
        needs = {"semgrep": {"result": "success"}, "local-quality-lint": {"result": "success"}}
        summaries = [{"tool": "ruff", "status": "PASS", "identity": ident}, {"tool": "governance", "status": "PASS", "identity": ident}]
        self.assertEqual(gate.evaluate_aggregate(needs, summaries, ["ruff", "governance"], ident)["status"], "PASS")
        failed = gate.evaluate_aggregate(dict(needs, trivy={"result": "skipped"}), summaries, ["ruff", "governance"], ident)
        self.assertIn("JOB_TRIVY_SKIPPED", failed["reasons"])
        other = [dict(summaries[0], identity=dict(ident, commit="c" * 40)), summaries[1]]
        self.assertIn("SUMMARY_RUFF_FROM_ANOTHER_COMMIT_TREE_OR_RUN", gate.evaluate_aggregate(needs, other, ["ruff", "governance"], ident)["reasons"])
        rerun = [dict(summaries[0], identity=dict(ident, run_id="6")), summaries[1]]
        self.assertEqual(gate.evaluate_aggregate(needs, rerun, ["ruff", "governance"], ident)["status"], "FAIL")
        skipped = [summaries[0], {"tool": "governance", "status": "NOT_EXECUTED", "identity": ident}]
        self.assertIn("SUMMARY_GOVERNANCE_NOT_EXECUTED", gate.evaluate_aggregate(needs, skipped, ["ruff", "governance"], ident)["reasons"])
        self.assertIn("SUMMARY_JSCPD_MISSING_OR_DUPLICATED", gate.evaluate_aggregate(needs, summaries, ["ruff", "jscpd"], ident)["reasons"])
        self.assertIn("SUMMARY_RUFF_MISSING_OR_DUPLICATED", gate.evaluate_aggregate(needs, summaries + [summaries[0]], ["ruff"], ident)["reasons"])
        with self.assertRaises(gate.ConfigurationError):
            gate.evaluate_aggregate(needs, summaries, ["ruff"], dict(ident, tree=None))
        with self.assertRaises(gate.ConfigurationError):
            gate.evaluate_aggregate({}, summaries, ["ruff"], ident)

    def test_changed_source_files_missing_from_every_report_count_as_uncovered(self):
        rules = THRESHOLDS["coverage_sources"]
        diff = (
            "diff --git a/scripts/security/new_tool.py b/scripts/security/new_tool.py\n--- /dev/null\n+++ b/scripts/security/new_tool.py\n@@ -0,0 +1,6 @@\n"
            "+import os\n+# note\n+\n+def f():\n+    return os.name\n+x = 1\n"
            "diff --git a/clinical/tests/test_x.py b/clinical/tests/test_x.py\n--- /dev/null\n+++ b/clinical/tests/test_x.py\n@@ -0,0 +1,1 @@\n+x = 1\n"
            "diff --git a/app/src/lib/a.test.ts b/app/src/lib/a.test.ts\n--- /dev/null\n+++ b/app/src/lib/a.test.ts\n@@ -0,0 +1,1 @@\n+x = 1\n"
            "diff --git a/docs/x.py b/docs/x.py\n--- /dev/null\n+++ b/docs/x.py\n@@ -0,0 +1,1 @@\n+x = 1\n"
            "diff --git a/scripts/security/seen.py b/scripts/security/seen.py\n--- a/scripts/security/seen.py\n+++ b/scripts/security/seen.py\n@@ -3,0 +4,2 @@\n+a = 1\n+b = 2\n"
        )
        measured = gate.measured_files(['<class name="seen" filename="scripts/security/seen.py" line-rate="1">'], ["SF:app/src/other.ts\nDA:1,1"])
        self.assertEqual(measured, {"scripts/security/seen.py", "app/src/other.ts"})
        # Cobertura names are relative to one of several <source> roots; an absolute root under the repository is made relative.
        rooted = gate.measured_files(['<sources><source>/work/scripts</source><source>/work/clinical/scripts</source><source>/elsewhere</source></sources>'
                                      '<class name="m" filename="security/quality_gate.py" line-rate="1"><class name="n" filename="./top.py" line-rate="1">'], [], "/work")
        self.assertIn("scripts/security/quality_gate.py", rooted)
        self.assertIn("clinical/scripts/top.py", rooted)
        self.assertNotIn("/elsewhere/top.py", rooted)
        unmeasured = gate.unmeasured_added_lines(diff, measured, rules)
        self.assertEqual(unmeasured, {"scripts/security/new_tool.py": [1, 4, 5, 6]})
        reports = {"python": diff_report(scripts__security__seen_DOT_py=([4, 5], [])), "javascript": EMPTY}
        summary = gate.evaluate_diff_coverage(reports, THRESHOLDS, unmeasured, OVERALL)
        self.assertFalse(summary["passed"])
        self.assertEqual(summary["incremental"]["unmeasured_changed_files"], {"scripts/security/new_tool.py": 4})
        self.assertEqual(summary["percent"], 33.33)
        self.assertIn("PYTHON_NEW_CODE_COVERAGE_BELOW_THRESHOLD", summary["reasons"])
        # With nothing unmeasured the previous result stands.
        self.assertTrue(gate.evaluate_diff_coverage(reports, THRESHOLDS, {}, OVERALL)["passed"])
        # A new TypeScript file that no test imports is absent from lcov and counts as uncovered.
        new_ts = "+++ b/app/src/lib/orphan.ts\n@@ -0,0 +1,2 @@\n+export const a = 1;\n+export const b = 2;\n"
        orphan = gate.unmeasured_added_lines(new_ts, measured, rules)
        self.assertEqual(orphan, {"app/src/lib/orphan.ts": [1, 2]})
        self.assertIn("JAVASCRIPT_NEW_CODE_COVERAGE_BELOW_THRESHOLD", gate.evaluate_diff_coverage(reports, THRESHOLDS, orphan, OVERALL)["reasons"])
        # Renamed files keep their added lines; quoted paths fail closed instead of escaping the check.
        renamed = "diff --git a/scripts/old.py b/scripts/moved.py\nsimilarity index 90%\nrename from scripts/old.py\nrename to scripts/moved.py\n--- a/scripts/old.py\n+++ b/scripts/moved.py\n@@ -2,0 +3 @@\n+y = 2\n"
        self.assertEqual(gate.unmeasured_added_lines(renamed, measured, rules), {"scripts/moved.py": [3]})
        with self.assertRaises(gate.ToolError):
            gate.unmeasured_added_lines('+++ "b/scripts/\\303\\251.py"\n@@ -0,0 +1 @@\n+x = 1\n', measured, rules)
        # lcov paths written as absolute paths under the repository are normalised.
        self.assertIn("app/src/x.ts", gate.measured_files([], ["SF:/work/app/src/x.ts\n"], "/work"))

    def test_published_summary_has_metadata_only(self):
        summary = gate.evaluate("ruff", RUFF + [dict(RUFF[0], filename="/work/x.py")], baseline_for("ruff", []), THRESHOLDS, "/work", 5)
        text = json.dumps(summary)
        self.assertNotIn("SECRET-LIKE-TEXT", text)
        self.assertNotIn("private text", json.dumps(gate.evaluate("jscpd", JSCPD, baseline_for("jscpd", {"statistics": {}, "duplicates": []}), THRESHOLDS, "/work", None)))

    def test_cli_returns_1_for_a_new_finding_and_3_for_a_broken_report(self):
        def run(payload, *args):
            return subprocess.run([sys.executable, str(ROOT / "scripts/security/quality_gate.py"), "check", *args], input=payload, text=True, capture_output=True)
        empty_baseline = ROOT / "security/quality-baseline.json"
        result = run(json.dumps([{"filename": str(ROOT / "scripts/x.py"), "code": "B999", "message": "m", "location": {"row": 1}}]), "ruff", "--files-analyzed", "3", "--baseline", str(empty_baseline))
        self.assertEqual(result.returncode, 1)
        broken = run("not json", "ruff", "--files-analyzed", "3")
        self.assertEqual(broken.returncode, 3)
        self.assertEqual(json.loads(broken.stdout)["status"], "TOOL_ERROR")

    def test_committed_baseline_has_no_exceptions_and_every_finding_is_classified(self):
        baseline = json.loads((ROOT / "security/quality-baseline.json").read_text(encoding="utf-8"))
        self.assertEqual(baseline["exceptions"], [])
        for tool, section in baseline["tools"].items():
            for finding in section["findings"]:
                self.assertEqual(finding["origin"], "PREEXISTING", tool)
                self.assertEqual(finding["owner"], "UNASSIGNED")
                self.assertNotIn("message", finding)


def run_main(argv, stdin_text=""):
    out, err = io.StringIO(), io.StringIO()
    with mock.patch.object(sys, "stdin", io.StringIO(stdin_text)), contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = gate.main(argv)
    return code, out.getvalue(), err.getvalue()


class QualityGateCommandLine(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)

    def write(self, name, value):
        path = self.dir / name
        path.write_text(value if isinstance(value, str) else json.dumps(value), encoding="utf-8")
        return str(path)

    def test_check_passes_on_baselined_findings_fails_on_new_ones_and_errors_on_bad_input(self):
        baseline = self.write("baseline.json", baseline_for("ruff", RUFF))
        args = ["check", "ruff", "--files-analyzed", "4", "--root", "/work", "--baseline", baseline]
        code, out, _ = run_main(args, json.dumps(RUFF))
        self.assertEqual(code, 0)
        self.assertTrue(json.loads(out)["passed"])
        code, out, _ = run_main(args, json.dumps(RUFF + [dict(RUFF[0], code="B023", filename="/work/other.py")]))
        self.assertEqual(code, 1)
        self.assertEqual(json.loads(out)["new_findings"][0]["rule"], "B023")
        code, _, err = run_main(args, "not json")
        self.assertEqual(code, 3)
        self.assertIn("failing closed", err)
        with_exception = self.write("exceptions.json", {"exceptions": [{"x": 1}], "tools": {"ruff": {"findings": []}}})
        code, out, err = run_main(["check", "ruff", "--files-analyzed", "4", "--baseline", with_exception], json.dumps([]))
        self.assertEqual(code, 2)
        self.assertEqual(json.loads(out)["status"], "CONFIGURATION_ERROR")
        self.assertIn("owner", err)
        with mock.patch.dict("os.environ", {"GATE_COMMIT": "a" * 40, "GATE_TREE": "b" * 40, "GATE_RUN_ID": "9"}):
            code, out, _ = run_main(args, json.dumps(RUFF))
        self.assertEqual(json.loads(out)["identity"], {"commit": "a" * 40, "tree": "b" * 40, "run_id": "9"})

    def test_a_required_analysis_without_a_base_is_not_executed_and_never_passes(self):
        code, out, _ = run_main(["not-executed", "diff-coverage", "--reason", "NO_COMPARISON_BASE"])
        self.assertEqual(code, 4)
        self.assertEqual((json.loads(out)["status"], json.loads(out)["passed"]), ("NOT_EXECUTED", False))
        self.assertEqual(run_main(["not-executed", "diff-coverage", "--reason", "free text; rm -rf"])[0], 2)

    def test_governance_and_aggregate_commands(self):
        name_status = self.write("ns.txt", "M\tsecurity/quality-thresholds.json\n")
        code, out, _ = run_main(["governance", "--name-status", name_status, "--base", "a" * 40, "--head", "b" * 40])
        self.assertEqual((code, json.loads(out)["status"]), (1, "FAIL"))
        ident = {"GATE_COMMIT": "a" * 40, "GATE_TREE": "b" * 40, "GATE_RUN_ID": "5"}
        summaries = self.dir / "summaries" / "quality-summary-lint-5"
        summaries.mkdir(parents=True)
        (summaries / "ruff.summary.json").write_text(json.dumps({"tool": "ruff", "status": "PASS", "identity": {"commit": "a" * 40, "tree": "b" * 40, "run_id": "5"}}), encoding="utf-8")
        needs = self.write("needs.json", {"local-quality-lint": {"result": "success", "outputs": {}}})
        with mock.patch.dict("os.environ", ident):
            code, out, _ = run_main(["aggregate", "--needs", needs, "--summaries-dir", str(self.dir / "summaries"), "--require", "ruff"])
            self.assertEqual((code, json.loads(out)["status"]), (0, "PASS"))
            code, out, _ = run_main(["aggregate", "--needs", needs, "--summaries-dir", str(self.dir / "summaries"), "--require", "ruff", "--require", "diff-coverage"])
            self.assertEqual(code, 1)
        # Without the identity of the run (the job environment of CI sets it, so it is cleared here) the aggregate cannot pass.
        with mock.patch.dict("os.environ", {"GATE_COMMIT": "", "GATE_TREE": "", "GATE_RUN_ID": ""}):
            code, out, _ = run_main(["aggregate", "--needs", needs, "--summaries-dir", str(self.dir / "summaries"), "--require", "ruff"])
        self.assertEqual((code, json.loads(out)["status"]), (2, "CONFIGURATION_ERROR"))

    def test_baseline_command_classifies_every_finding_as_preexisting(self):
        reports = {"ruff": self.write("ruff.json", RUFF), "eslint": self.write("eslint.json", ESLINT), "jscpd": self.write("jscpd.json", JSCPD)}
        argv = ["baseline", "--root", "/work", "--head", "a" * 40]
        for tool, path in reports.items():
            argv += ["--" + tool, path, "--" + tool + "-version", "1.0"]
        code, out, _ = run_main(argv)
        self.assertEqual(code, 0)
        data = json.loads(out)
        self.assertEqual(data["exceptions"], [])
        self.assertEqual({k: len(v["findings"]) for k, v in data["tools"].items()}, {"ruff": 1, "eslint": 1, "jscpd": 1})
        self.assertEqual(data["tools"]["eslint"]["findings"][0]["priority"], "P1")
        self.assertEqual(data["tools"]["ruff"]["findings"][0]["origin"], "PREEXISTING")

    def test_diff_coverage_command_counts_unmeasured_changed_files(self):
        xml, lcov = self.write("coverage.xml", XML_OK), self.write("lcov.info", LCOV_OK)
        report = self.write("report.json", diff_report(scripts__a_DOT_py=([1, 2, 3, 4, 5, 6, 7, 8], [])))
        js = self.write("js.json", EMPTY)
        diff = self.write("change.diff", "--- /dev/null\n+++ b/scripts/new_module.py\n@@ -0,0 +1,2 @@\n+import os\n+VALUE = os.name\n")
        common = ["diff-coverage", "--root", "/work", "--xml", xml, "--lcov", lcov, "--js-report", js]
        code, out, _ = run_main(common + ["--unified-diff", diff, "--python-report", report])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["incremental"]["unmeasured_changed_files"], {"scripts/new_module.py": 2})
        big = self.write("diff2.diff", "--- /dev/null\n+++ b/scripts/new_module.py\n@@ -0,0 +1,9 @@\n" + "".join("+x%d = %d\n" % (i, i) for i in range(9)))
        code, out, _ = run_main(common + ["--unified-diff", big, "--python-report", report])
        self.assertEqual(code, 1)
        self.assertIn("NEW_CODE_COVERAGE_BELOW_THRESHOLD", json.loads(out)["reasons"])
        empty = self.write("empty.xml", "<coverage></coverage>")
        code, out, _ = run_main(["diff-coverage", "--xml", empty, "--lcov", lcov, "--unified-diff", diff, "--python-report", report, "--js-report", js])
        self.assertEqual((code, json.loads(out)["status"]), (3, "TOOL_ERROR"))
        code, out, _ = run_main(common + ["--unified-diff", diff, "--python-report", str(self.dir / "absent.json")])
        self.assertEqual((code, json.loads(out)["status"]), (3, "TOOL_ERROR"))
        with self.assertRaises(SystemExit):
            run_main(["diff-coverage", "--unified-diff", diff, "--python-report", report, "--js-report", js])

    def test_collectors_and_thresholds_reject_malformed_input(self):
        with self.assertRaises(ValueError):
            gate.collect_ruff({"not": "a list"}, "/work")
        with self.assertRaises(ValueError):
            gate.collect_jscpd({"statistics": {}}, "/work")
        with self.assertRaises(ValueError):
            gate.evaluate("unknown", [], {"tools": {}}, THRESHOLDS, "/work", 1)
        bad = self.write("thresholds.json", {"new_code_coverage_min_percent": 80})
        with self.assertRaises(ValueError):
            gate.load_thresholds(bad)
        self.assertEqual(gate.relative("/work/a/b.py", "/work"), "a/b.py")
        self.assertEqual(gate.relative("/src/a/b.py", "/work"), "a/b.py")
        syntax = [{"filename": "/work/x.py", "code": None, "message": "syntax", "location": {"row": 1}}]
        summary = gate.evaluate("ruff", syntax, baseline_for("ruff", []), THRESHOLDS, "/work", 1)
        self.assertIn("RUFF_ERRORS", summary["reasons"])
        parse = [{"filePath": "/work/a.ts", "messages": [{"ruleId": None, "severity": 1, "message": "parse", "line": 1}]}]
        self.assertEqual(gate.collect_eslint(parse, "/work")[0]["rule"], "parse-error")


if __name__ == "__main__":
    unittest.main()
