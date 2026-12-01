#!/usr/bin/env python3
"""Verify that the three measured Python coverage inputs and the lcov report belong to this exact commit and tool configuration, then combine them.

Same identity checks as the SonarCloud job used inline (commit, tree, coverage version, .coveragerc hash); a mismatch or a missing
or empty data file fails closed. The expected commit and tree come from the workflow environment (EXPECTED_COMMIT, EXPECTED_TREE),
so this script starts no subprocess. Writes coverage.xml in the working directory.
"""
import hashlib
import json
import os
from pathlib import Path

import coverage

INPUTS = {"portable": Path(".local-review/coverage/portable"), "t05": Path(".local-review/coverage-input/t05"), "t06": Path(".local-review/coverage-input/t06")}
LCOV = Path("app/coverage/lcov.info")
LCOV_MANIFEST = Path(".local-review/coverage/lcov/manifest.json")


def verify_lcov(expected_commit, expected_tree, expected_run):
    """The JavaScript/TypeScript measurement must come from this commit, tree and run, byte for byte as published."""
    if not LCOV_MANIFEST.is_file():
        raise SystemExit("Missing measured lcov manifest")
    metadata = json.loads(LCOV_MANIFEST.read_text(encoding="utf8"))
    if (metadata.get("commit"), metadata.get("tree"), metadata.get("run_id")) != (expected_commit, expected_tree, expected_run):
        raise SystemExit("Measured lcov identity mismatch")
    if not LCOV.is_file() or not LCOV.stat().st_size or hashlib.sha256(LCOV.read_bytes()).hexdigest() != metadata.get("sha256"):
        raise SystemExit("Measured lcov report missing or altered")


def verify(expected_commit, expected_tree):
    config_hash = hashlib.sha256(Path(".coveragerc").read_text(encoding="utf8").encode("utf8")).hexdigest()
    expected = (expected_commit, expected_tree, coverage.__version__, config_hash)
    for module, directory in INPUTS.items():
        metadata = json.loads((directory / "manifest.json").read_text(encoding="utf8"))
        observed = (metadata["commit"], metadata["tree"], metadata["coverage_version"], metadata["config_sha256"])
        if metadata["module"] != module or observed != expected:
            raise SystemExit("Measured coverage identity mismatch: " + module)
        data_directory = Path(".") if module == "portable" else directory
        names = metadata["data_files"]
        if not names or any(Path(name).name != name or not name.startswith(".coverage.") for name in names):
            raise SystemExit("Invalid measured coverage manifest: " + module)
        if any(not (data_directory / name).is_file() or not (data_directory / name).stat().st_size for name in names):
            raise SystemExit("Missing measured coverage data: " + module)


def main():
    commit, tree, run = os.environ.get("EXPECTED_COMMIT", ""), os.environ.get("EXPECTED_TREE", ""), os.environ.get("EXPECTED_RUN_ID", "")
    if len(commit) != 40 or len(tree) != 40 or not run:
        raise SystemExit("EXPECTED_COMMIT, EXPECTED_TREE and EXPECTED_RUN_ID are required")
    verify(commit, tree)
    verify_lcov(commit, tree, run)
    combiner = coverage.Coverage(config_file=".coveragerc", data_file=".coverage")
    combiner.combine(data_paths=[".coverage.portable", ".local-review/coverage-input/t05", ".local-review/coverage-input/t06"], keep=True)
    combiner.save()
    reporter = coverage.Coverage(config_file=".coveragerc", data_file=".coverage")
    reporter.load()
    reporter.xml_report(outfile="coverage.xml")
    if not Path("coverage.xml").stat().st_size:
        raise SystemExit("Combined coverage report is empty")


if __name__ == "__main__":
    main()
