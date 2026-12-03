"""Offline assembly of the optional OCR dependency tree for a signed release."""
from __future__ import annotations

import hashlib
from pathlib import Path
import re
import shutil
import stat
import sys
import sysconfig
import tempfile
import zipfile
from dataclasses import dataclass
from collections.abc import Mapping
from types import MappingProxyType

import local_installation as local

LOCK = 'backend/ocr/ocr-addon-lock.json'
INDEX = 'backend/ocr/ocr-addon-files.tsv'
LARGE_FILES = {
    'site/cv2/cv2.pyd': 90_479_616,
    'site/cv2/opencv_videoio_ffmpeg510_64.dll': 41_171_968,
}
LARGE_WHEEL = 'opencv_python-5.1.0.95-cp37-abi3-win_amd64.whl'


@dataclass(frozen=True)
class InstalledAddon:
    directory: Path
    files: Mapping[str, tuple[int, str]]

    def verify(self):
        _verify_tree(self.directory, self.files)


def _safe_member(name):
    # Keep the original upstream license directory and two NumPy test-data
    # filenames. Other hidden names remain subject to the core validator.
    parts = name.split('/')
    visible = '/'.join(part[1:] if part in {'.wheel-licenses', '.f2py_f2cmap'} else part for part in parts)
    local.safe_name(visible)
    return name


def _verify_file(path, size, sha):
    path = local.no_links(path)
    local.require(path.is_file() and path.stat().st_size == size, 'OCR dependency size differs')
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(min(size + 1, 1024 * 1024)):
            size -= len(chunk)
            local.require(size >= 0, 'OCR dependency grew during verification')
            digest.update(chunk)
    local.require(size == 0 and digest.hexdigest() == sha, 'OCR dependency hash differs')
    return path


def _configuration(release_root, verified_files):
    """The caller must have authenticated the outer release including both files."""
    lock = local.regular_bytes(release_root / LOCK, 32 * 1024)
    local.require((len(lock), local.digest(lock)) == verified_files[LOCK], 'Verified OCR lock changed')
    spec = local.object_json(lock)
    local.require(spec['schema'] == 'emergency.ocr-add-on.v1'
                  and spec['python'] == list(sys.version_info[:2]) == [3, 12]
                  and spec['platform'] == sysconfig.get_platform() == 'win-amd64', 'Unsupported OCR add-on platform')
    index = local.regular_bytes(release_root / INDEX, 512 * 1024)
    local.require((len(index), local.digest(index)) == verified_files[INDEX], 'Verified OCR file index changed')
    local.require(local.digest(index) == spec['files_index_sha256'], 'OCR file index hash differs')
    files = {}
    for line in index.decode('ascii').splitlines():
        if not line or line.startswith('#'):
            continue
        sha, value, name = line.split('\t')
        size = int(value)
        _safe_member(name)
        local.require(re.fullmatch('[a-f0-9]{64}', sha) is not None and name.startswith(('models/', 'site/'))
                      and 0 <= size <= LARGE_FILES.get(name, local.MAX_FILE)
                      and (name not in LARGE_FILES or size == LARGE_FILES[name])
                      and name not in files and not name.lower().endswith(('.pth', '.pyc')), 'Invalid OCR file index')
        files[name] = size, sha
    local.require(0 < len(files) == spec['files_total'] <= 2300 and len({n.casefold() for n in files}) == len(files)
                  and sum(size for size, _ in files.values()) == spec['unpacked_bytes'] <= 384 * 1024 * 1024,
                  'Unexpected OCR dependency inventory')
    return spec, local.digest(lock)[:32], files


def _verify_tree(directory, files):
    actual = set()
    for path in local.no_links(directory).rglob('*'):
        path = local.no_links(path)
        if path.is_file():
            name = path.relative_to(directory).as_posix()
            local.require(name in files, 'Unexpected OCR dependency file')
            _verify_file(path, *files[name])
            actual.add(name)
        else:
            local.require(path.is_dir(), 'Invalid OCR dependency entry')
    local.require(actual == set(files), 'Missing OCR dependency files')
    return directory


def installed_addon(root, release_root, verified_files):
    _, version, files = _configuration(release_root, verified_files)
    directory = local.no_links(root / 'ocr-addon' / version)
    return InstalledAddon(directory, MappingProxyType(files)) if directory.is_dir() else None


def _unpack_wheel(wheel, stage, files, written):
    with zipfile.ZipFile(wheel) as archive:
        for info in archive.infolist():
            if info.is_dir():
                continue
            path = _safe_member('site/' + info.orig_filename)
            local.require(path in files and path not in written and info.file_size == files[path][0]
                          and stat.S_IFMT(info.external_attr >> 16) in (0, stat.S_IFREG), 'Unexpected OCR wheel member')
            destination = stage / path
            destination.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(info) as source, destination.open('xb') as target:
                shutil.copyfileobj(source, target, 1024 * 1024)
            written.add(path)


def prepare_addon(root, release_root, wheelhouse, models, verified_files):
    """Assemble only the exact official bytes pinned inside the installed release."""
    spec, version, files = _configuration(release_root, verified_files)
    parent = local.no_links(root / 'ocr-addon')
    parent.mkdir(exist_ok=True)
    destination = local.no_links(parent / version)
    if destination.exists():
        return _verify_tree(destination, files)
    wheelhouse, models = local.no_links(wheelhouse), local.no_links(models)
    wheels = spec['wheels']
    local.require(0 < len(wheels) <= 20 and sum(row['bytes'] for row in wheels) == spec['wheel_bytes_total'] <= 160 * 1024 * 1024,
                  'OCR wheel set exceeds its sealed bounds')
    with tempfile.TemporaryDirectory(prefix='stage-', dir=parent) as tmp:
        stage = Path(tmp) / 'payload'
        stage.mkdir()
        written = set()
        for row in wheels:
            name = local.safe_name(row['name'])
            local.require('/' not in name and name.endswith('.whl')
                          and (0 < row['bytes'] <= local.MAX_FILE or (name == LARGE_WHEEL and row['bytes'] == 47_965_460)),
                          'Unexpected OCR wheel name or size')
            verified_wheel = _verify_file(wheelhouse / name, row['bytes'], row['sha256'])
            _unpack_wheel(verified_wheel, stage, files, written)
        for row in spec['models']:
            name = local.safe_name(row['name'])
            path = 'models/' + name
            local.require(path in files and path not in written and files[path] == (row['bytes'], row['sha256']), 'Invalid OCR model')
            target = stage / path
            target.parent.mkdir(exist_ok=True)
            shutil.copyfile(_verify_file(models / name, *files[path]), target)
            written.add(path)
        _verify_tree(stage, files)
        stage.rename(destination)
    return destination
