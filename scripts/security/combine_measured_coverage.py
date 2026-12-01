#!/usr/bin/env python3
"""Verify that the three measured Python coverage inputs belong to this exact commit and tool configuration, then combine them.

Same identity checks as the SonarCloud job used inline (commit, tree, coverage version, .coveragerc hash); a mismatch or a missing
or empty data file fails closed. Writes coverage.xml in the working directory.
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import coverage


def git(arg):
    return subprocess.check_output(["git", "rev-parse", arg], text=True).strip()


def main():
    expected = (git("HEAD"), git("HEAD^{tree}"), coverage.__version__, hashlib.sha256(Path(".coveragerc").read_text(encoding="utf8").encode("utf8")).hexdigest())
    locations = {"portable": Path(".local-review/coverage/portable"), "t05": Path(".local-review/coverage-input/t05"), "t06": Path(".local-review/coverage-input/t06")}
    for module, directory in locations.items():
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
    subprocess.check_call([sys.executable, "-m", "coverage", "combine", "--keep", ".coverage.portable", ".local-review/coverage-input/t05", ".local-review/coverage-input/t06"])
    subprocess.check_call([sys.executable, "-m", "coverage", "xml"])


if __name__ == "__main__":
    main()
