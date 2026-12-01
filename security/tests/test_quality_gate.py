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


def baseline_for(tool, data, root="/work"):
    return {"exceptions": [], "tools": {tool: {"findings": gate.COLLECTORS[tool](data, root)}}}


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

    def test_diff_coverage_enforces_the_minimum_across_reports_and_fails_closed_without_totals(self):
        ok = gate.evaluate_diff_coverage([{"total_num_lines": 6, "total_num_violations": 1}, {"total_num_lines": 4, "total_num_violations": 0}], THRESHOLDS)
        self.assertTrue(ok["passed"])
        self.assertEqual(ok["percent"], 90.0)
        low = gate.evaluate_diff_coverage([{"total_num_lines": 10, "total_num_violations": 3, "src_stats": {"a.py": {"violation_lines": [3, 4, 5]}}}], THRESHOLDS)
        self.assertFalse(low["passed"])
        self.assertEqual(low["uncovered_lines"], {"a.py": [3, 4, 5]})
        edge = gate.evaluate_diff_coverage({"total_num_lines": 5, "total_num_violations": 1}, THRESHOLDS)
        self.assertTrue(edge["passed"])
        self.assertEqual(edge["percent"], 80.0)
        self.assertTrue(gate.evaluate_diff_coverage([{"total_num_lines": 0, "total_num_violations": 0}], THRESHOLDS)["passed"])
        with self.assertRaises(ValueError):
            gate.evaluate_diff_coverage([{}], THRESHOLDS)
        with self.assertRaises(ValueError):
            gate.evaluate_diff_coverage([], THRESHOLDS)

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
        summary = gate.evaluate_diff_coverage([{"total_num_lines": 2, "total_num_violations": 0}], THRESHOLDS, unmeasured)
        self.assertFalse(summary["passed"])
        self.assertEqual(summary["unmeasured_changed_files"], {"scripts/security/new_tool.py": 4})
        self.assertEqual(summary["percent"], 33.33)
        # With nothing unmeasured the previous result stands.
        self.assertTrue(gate.evaluate_diff_coverage([{"total_num_lines": 2, "total_num_violations": 0}], THRESHOLDS, {})["passed"])

    def test_published_summary_has_metadata_only(self):
        summary = gate.evaluate("ruff", RUFF + [dict(RUFF[0], filename="/work/x.py")], baseline_for("ruff", []), THRESHOLDS, "/work", 5)
        text = json.dumps(summary)
        self.assertNotIn("SECRET-LIKE-TEXT", text)
        self.assertNotIn("private text", json.dumps(gate.evaluate("jscpd", JSCPD, baseline_for("jscpd", {"statistics": {}, "duplicates": []}), THRESHOLDS, "/work", None)))

    def test_cli_returns_1_for_a_new_finding_and_2_for_broken_input(self):
        def run(payload, *args):
            return subprocess.run([sys.executable, str(ROOT / "scripts/security/quality_gate.py"), "check", *args], input=payload, text=True, capture_output=True)
        empty_baseline = ROOT / "security/quality-baseline.json"
        result = run(json.dumps([{"filename": str(ROOT / "scripts/x.py"), "code": "B999", "message": "m", "location": {"row": 1}}]), "ruff", "--files-analyzed", "3", "--baseline", str(empty_baseline))
        self.assertEqual(result.returncode, 1)
        self.assertEqual(run("not json", "ruff", "--files-analyzed", "3").returncode, 2)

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
        self.assertEqual(code, 2)
        self.assertIn("failing closed", err)
        with_exception = self.write("exceptions.json", {"exceptions": [{"x": 1}], "tools": {"ruff": {"findings": []}}})
        code, _, err = run_main(["check", "ruff", "--files-analyzed", "4", "--baseline", with_exception], json.dumps([]))
        self.assertEqual(code, 2)
        self.assertIn("owner", err)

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
        xml = self.write("coverage.xml", '<coverage><sources><source>/work</source></sources><class name="a" filename="scripts/a.py" line-rate="1"></class></coverage>')
        report = self.write("report.json", {"total_num_lines": 8, "total_num_violations": 0})
        diff = self.write("change.diff", "--- /dev/null\n+++ b/scripts/new_module.py\n@@ -0,0 +1,2 @@\n+import os\n+VALUE = os.name\n")
        code, out, _ = run_main(["diff-coverage", "--root", "/work", "--unified-diff", diff, "--xml", xml, report])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["unmeasured_changed_files"], {"scripts/new_module.py": 2})
        big = self.write("diff2.diff", "--- /dev/null\n+++ b/scripts/new_module.py\n@@ -0,0 +1,9 @@\n" + "".join("+x%d = %d\n" % (i, i) for i in range(9)))
        code, out, _ = run_main(["diff-coverage", "--root", "/work", "--unified-diff", big, "--xml", xml, report])
        self.assertEqual(code, 1)
        self.assertIn("NEW_CODE_COVERAGE_BELOW_THRESHOLD", json.loads(out)["reasons"])
        self.assertEqual(run_main(["diff-coverage", "--unified-diff", diff, report])[0], 2)
        empty = self.write("empty.xml", "<coverage></coverage>")
        self.assertEqual(run_main(["diff-coverage", "--unified-diff", diff, "--xml", empty, report])[0], 2)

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
