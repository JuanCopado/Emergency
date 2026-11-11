"""Recover a pediatric QA report from a GitHub Actions job log when artifact storage is full."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import zipfile

CHUNK = "PED-QA-DATA "
DIGEST = "PED-QA-SHA256 "


def read_log(path):
    if not zipfile.is_zipfile(path):
        return path.read_bytes()
    with zipfile.ZipFile(path) as archive:
        # A run archive may contain both a complete job log and per-step logs.
        for name in archive.namelist():
            data = archive.read(name)
            if re.search(rb"PED-QA-SHA256 [0-9a-f]{64}", data):
                return data
    raise ValueError("No pediatric report in this log archive")


def recover(log):
    lines = log.decode("utf-8-sig").splitlines()
    chunks = [line.split(CHUNK, 1)[1] for line in lines if CHUNK in line]
    hashes = [line.split(DIGEST, 1)[1] for line in lines if DIGEST in line]
    if len(hashes) != 1 or not chunks:
        raise ValueError("Missing or ambiguous pediatric report")
    raw = gzip.decompress(base64.b64decode("".join(chunks), validate=True))
    if hashlib.sha256(raw).hexdigest() != hashes[0]:
        raise ValueError("Report checksum mismatch")
    if not isinstance(json.loads(raw)["cases"], list):
        raise ValueError("Invalid report")
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["publish", "recover"])
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path, default=Path("pediatria-ambulatoria-informe.json"))
    args = parser.parse_args()
    if args.action == "recover":
        args.output.write_bytes(recover(read_log(args.input)))
        return
    raw = args.input.read_bytes()
    encoded = base64.b64encode(gzip.compress(raw, mtime=0)).decode("ascii")
    lines = [CHUNK + encoded[i:i + 2048] for i in range(0, len(encoded), 2048)]
    lines.append(DIGEST + hashlib.sha256(raw).hexdigest())
    payload = "\n".join(lines)
    assert recover(payload.encode()) == raw
    print(payload)


if __name__ == "__main__":
    main()
