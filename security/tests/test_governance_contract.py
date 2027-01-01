"""Regression tests for the review perimeter and hosted post-merge checks."""
from pathlib import Path
import sys
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/security"))
import quality_gate as gate  # noqa: E402


def workflow(name):
    return yaml.load((ROOT / ".github/workflows" / name).read_text(encoding="utf-8"), Loader=yaml.BaseLoader)


class GovernanceContract(unittest.TestCase):
    def test_owner_for_each_criterion_and_rule_directory(self):
        lines = (ROOT / ".github/CODEOWNERS").read_text(encoding="utf-8").splitlines()
        entries = [line.split() for line in lines if line and not line.startswith("#")]
        self.assertEqual(len(entries), len({entry[0] for entry in entries}))
        for pattern, owner in entries:
            self.assertTrue(pattern.startswith("/"))
            self.assertTrue((ROOT / pattern[1:]).exists(), pattern)
            self.assertEqual(owner, "@JuanCopado")
        for path in (*gate.PROTECTED, "security/rules/", "security/tests/"):
            self.assertIn(["/" + path, "@JuanCopado"], entries)

    def test_protected_delta_cannot_self_approve(self):
        for path in (*gate.PROTECTED, "security/rules/nested/new.yml", "security/tests/new.py"):
            for line in ("A\t" + path, "M\t" + path, "D\t" + path, "R100\t" + path + "\tother", "R100\tother\t" + path):
                with self.subTest(line=line):
                    result = gate.evaluate_governance(line, "a" * 40, "b" * 40)
                    self.assertEqual(result["status"], "FAIL")
                    self.assertEqual(result["reasons"], ["GOVERNANCE_CHANGE_REQUIRES_INDEPENDENT_REVIEW"])
                    self.assertEqual(result["protected_changes"][0]["path"], path)
        self.assertFalse(gate.protected_path("security/rules-summary.md"))

    def test_receiver_push_is_additive(self):
        config = workflow("security-and-quality.yml")
        self.assertTrue({"pull_request", "push", "schedule", "workflow_dispatch"} <= config["on"].keys())
        self.assertNotIn("pull_request_target", config["on"])
        self.assertTrue({"main", "master", "codex/**", "v1.*", "work/c49-ev01-evidencia-0c66629b"}
                        <= set(config["on"]["push"]["branches"]))
        self.assertEqual(set(config["on"]["push"]), {"branches"})
        for item in (config, workflow("local-review-qa.yml")):
            self.assertEqual(item["permissions"], {"contents": "read"})
            self.assertIn("github.event_name", item["concurrency"]["group"])
        identity = str(config["jobs"]["quality-identity"])
        for token in ("github.event.before", 'base="$BEFORE"', "head-vs-default-branch", "synthetic-merge"):
            self.assertIn(token, identity)

    def test_gate_and_aggregate_use_the_preexisting_evaluator(self):
        jobs = workflow("security-and-quality.yml")["jobs"]
        for job, action in (("quality-governance", "governance"), ("independent-code-quality", "aggregate")):
            steps = jobs[job]["steps"]
            checkout = next(s for s in steps if s.get("uses", "").startswith("actions/checkout@"))
            self.assertEqual(checkout["with"]["fetch-depth"], "0")
            self.assertEqual(checkout["with"]["persist-credentials"], "false")
            step = next(s for s in steps if 'python3 -I -B "$gate" ' + action in s.get("run", ""))
            self.assertEqual(step["env"]["BASE_SHA"], "${{ needs.quality-identity.outputs.base }}")
            run = step["run"]
            self.assertIn("set -euo pipefail", run)
            self.assertIn('git merge-base --is-ancestor "$BASE_SHA" HEAD', run)
            self.assertLess(run.index('git show "$BASE_SHA:scripts/security/quality_gate.py"'), run.index('python3 -I -B "$gate"'))
            self.assertNotIn("python3 scripts/security/quality_gate.py", run)
            self.assertIn('exit "$status"', run)

    def test_t06_uses_hashes_and_preserves_recovered_pins(self):
        source = ROOT / "tools/t06-localhost-lab/recovered/b1/requirements.lock"
        locked = ROOT / "security/requirements-t06-ci.txt"
        pins = {line.split()[0] for line in locked.read_text().splitlines() if line and line[0].isalpha()}
        original = {line.split("#")[0].strip() for line in source.read_text().splitlines()} - {""}
        self.assertTrue(original)
        self.assertTrue(original <= pins)
        steps = workflow("local-review-qa.yml")["jobs"]["local-review"]["steps"]
        self.assertTrue(any("--only-binary=:all: --require-hashes -r security/requirements-t06-ci.txt" in step.get("run", "") for step in steps))

    def test_quoted_paths_and_base_measurement_scripts(self):
        self.assertTrue(gate.protected_path('"security/tests/quoted-path.py"'))
        jobs = workflow("security-and-quality.yml")["jobs"]
        lint = str(jobs["local-quality-lint"])
        self.assertEqual(lint.count('accepted-gate.py" check'), 3)
        cov = str(jobs["local-new-code-coverage"])
        self.assertIn("combine_measured_coverage quality_gate", cov)
        self.assertIn('$BASE_SHA:scripts/security/$script.py', cov)
        self.assertIn('$BASE_SHA:security/quality-thresholds.json', cov)
        self.assertIn('needs.quality-identity.outputs.tree', str(jobs["independent-code-quality"]))
        self.assertIn("github.workflow", workflow("local-review-qa.yml")["concurrency"]["group"])
