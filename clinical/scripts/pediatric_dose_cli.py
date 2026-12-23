"""Shared command line of the pediatric antibiotic and bolus calculators.

It only parses arguments and prints the calculator result. Doses, eligibility
and rejections stay in each calculator.
"""

import argparse
import json
from pathlib import Path

from cli_paths import input_file


def run(calculate, default_registry, argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("entry_id")
    parser.add_argument("weight_kg", type=float)
    parser.add_argument("--registry", type=Path)
    parser.add_argument("--context-json", type=Path, help="Path to an explicit clinical-context JSON object; no environment fallback")
    args = parser.parse_args(argv)
    # Validate every supplied path before business processing. The launcher grants the roots.
    try:
        registry = default_registry if args.registry is None else input_file(args.registry)
        context_path = None if args.context_json is None else input_file(args.context_json)
    except argparse.ArgumentTypeError as error:
        parser.error(str(error))
    context = None
    if context_path is not None:
        context = json.loads(context_path.read_text(encoding="utf-8"))
        if not isinstance(context, dict):
            raise ValueError("INVALID_CONTEXT: --context-json must contain a JSON object")
    print(json.dumps(calculate(args.entry_id, args.weight_kg, registry, context=context), indent=2))
