"""Validate, display, or occasionally fold the project changelog fragments."""
import argparse
from collections import Counter
from datetime import datetime
import os
from pathlib import Path
import re
import sys

CLINICAL = Path(__file__).resolve().parents[1]
NAME = re.compile(r"(\d{8})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md\Z", re.ASCII)
DATED = re.compile(r"\d{2}/\d{2}/\d{4}", re.ASCII)
FIRST = re.compile(r"\d{2}/\d{2}/\d{4} · \S", re.ASCII)


def entries(text):
    """Match the historical uniqueness test's definition of an entry."""
    lines = text.split("\n")
    def blank(index):
        return index < 0 or index >= len(lines) or not lines[index].strip()
    return [line for index, line in enumerate(lines) if line.strip() and
            (DATED.match(line) or (blank(index - 1) and blank(index + 1)))]


def load(root=CLINICAL):
    historical = (root / "CHANGELOG.md").read_text(encoding="utf-8")
    fragments = []
    directory = root / "changelog.d"
    for path in sorted(directory.iterdir()) if directory.exists() else ():
        match = NAME.fullmatch(path.name)
        if not path.is_file() or not match:
            raise ValueError(f"Invalid fragment name: {path.name}")
        try:
            date = datetime.strptime(match.group(1), "%Y%m%d").date()
        except ValueError as exc:
            raise ValueError(f"Invalid fragment date: {path.name}") from exc
        content = path.read_text(encoding="utf-8")
        lines = content.splitlines()
        if not lines or not FIRST.match(lines[0]):
            raise ValueError(f"Empty fragment or invalid first line: {path.name}")
        try:
            first_date = datetime.strptime(lines[0][:10], "%d/%m/%Y").date()
        except ValueError as exc:
            raise ValueError(f"Invalid entry date: {path.name}") from exc
        if first_date != date:
            raise ValueError(f"Entry date differs from filename: {path.name}")
        if len(entries(content)) != 1:
            raise ValueError(f"Fragment must contain one entry: {path.name}")
        fragments.append((path, content.rstrip("\n")))
    all_entries = entries(historical)
    for _, content in fragments:
        all_entries.extend(entries(content))
    duplicates = sorted(line for line, count in Counter(all_entries).items() if count > 1)
    if duplicates:
        raise ValueError("Repeated changelog entries: " + "; ".join(duplicates))
    return historical, sorted(fragments, key=lambda item: item[0].name, reverse=True)


def render(historical, fragments):
    return "".join(content + "\n\n" for _, content in fragments) + historical


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument("--check", action="store_true")
    actions.add_argument("--render", action="store_true")
    actions.add_argument("--fold", action="store_true")
    args = parser.parse_args()
    try:
        historical, fragments = load(CLINICAL)
        if args.render:
            sys.stdout.write(render(historical, fragments))
        elif args.fold:
            if fragments:
                # Write beside the target and swap it in, so an interrupted fold never truncates the history.
                target = CLINICAL / "CHANGELOG.md"
                temporary = target.with_name(target.name + ".fold-tmp")
                temporary.write_text(render(historical, fragments), encoding="utf-8", newline="\n")
                os.replace(temporary, target)
                for path, _ in fragments:
                    path.unlink()
            print(f"Folded {len(fragments)} changelog fragments.")
        else:
            print(f"Changelog OK: {len(fragments)} fragments.")
    except (ValueError, OSError, UnicodeError) as exc:
        print(f"Changelog error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

