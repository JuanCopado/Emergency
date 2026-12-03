"""Focal regressions for the OCR launch and pipe boundaries; no engine required."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from ocr_addon import InstalledAddon
from ocr_process import OcrProcess


class OcrLaunchTests(unittest.TestCase):
    def test_changed_addon_or_worker_after_health_is_rejected_before_spawn(self):
        for changed in ('site/ocr.py', 'worker.py', 'extra-file', 'extra-directory', 'other-signed-file'):
            with self.subTest(changed=changed), tempfile.TemporaryDirectory() as temporary:
                directory = Path(temporary)
                addon_root = directory / 'addon'
                (addon_root / 'site').mkdir(parents=True)
                (addon_root / 'models').mkdir()
                installed_py = addon_root / 'site/ocr.py'
                installed_py.write_bytes(b'unchanged addon')
                launcher = directory / 'launcher'
                launcher.mkdir()
                worker_py = launcher / 'worker.py'
                worker_py.write_bytes(b'unchanged script')
                other_file = launcher / 'other.txt'
                other_file.write_bytes(b'signed marker')
                def pin(path):
                    data = path.read_bytes()
                    return len(data), hashlib.sha256(data).hexdigest()
                addon = InstalledAddon(addon_root, {'site/ocr.py': pin(installed_py)})
                process = OcrProcess(python=sys.executable, worker=worker_py, addon=addon, temporary=directory,
                                     dependencies=[(path, *pin(path)) for path in (worker_py, other_file)])
                with patch('ocr_process.subprocess.Popen') as start, patch('ocr_process._WindowsChildJob'), \
                        patch.object(OcrProcess, '_exchange', return_value=b'[200,{"ready":true}]'), \
                        patch.object(OcrProcess, '_stop'):
                    start.return_value.returncode = 0
                    self.assertEqual(process.request('health', {}), (200, {'ready': True}))
                    self.assertEqual(start.call_count, 1)
                    if changed == 'extra-file':
                        (launcher / 'new-marker.txt').write_text('inert marker')
                    elif changed == 'extra-directory':
                        (launcher / 'new-empty-directory').mkdir()
                    else:
                        target = {'site/ocr.py': installed_py, 'worker.py': worker_py, 'other-signed-file': other_file}
                        target[changed].write_bytes(b'replaced')
                    self.assertEqual(process.request('recognize', {'language': 'es', 'content_base64': 'eA=='}),
                                     (503, {'error': 'unavailable'}))
                    self.assertEqual(start.call_count, 1)

    def test_capture_detects_extra_bytes_and_stops_the_owned_child(self):
        code = 'import sys,time;sys.stdin.buffer.read();sys.stdout.buffer.write(b"X" * 1000);sys.stdout.flush();time.sleep(30)'
        with subprocess.Popen([sys.executable, '-I', '-B', '-c', code], stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as process:
            with patch('ocr_process.MAX_OUTPUT', 64), self.assertRaisesRegex(ValueError, 'transport bounds'):
                OcrProcess._exchange(process, b'START\n', timeout=5)
            self.assertIsNotNone(process.poll())


if __name__ == '__main__':
    unittest.main()
