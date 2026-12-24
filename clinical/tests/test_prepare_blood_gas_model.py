"""The OCR model download retries temporary failures only, without network access and without weakening the integrity check."""
import hashlib
import importlib.util
import io
import socket
import ssl
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from http.client import IncompleteRead
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError

SCRIPT = Path(__file__).resolve().parents[2] / "scripts/prepare_blood_gas_model.py"
SPEC = importlib.util.spec_from_file_location("prepare_blood_gas_model", SCRIPT)
model = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(model)
GOOD = b"synthetic model"


def _http(code):
    return HTTPError(model.URL, code, "synthetic", {}, io.BytesIO())


class PrepareModel(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.target = Path(folder.name) / "models/eng.traineddata"

    def run_with(self, *answers):
        """Run main() against scripted answers; return how many downloads and which waits happened."""
        replies = [io.BytesIO(a) if isinstance(a, bytes) else a for a in answers]
        with patch.object(model, "urlopen", side_effect=replies) as opened, patch.object(model.time, "sleep") as slept, \
                patch.object(model, "SIZE", len(GOOD)), patch.object(model, "SHA256", hashlib.sha256(GOOD).hexdigest()), \
                patch.object(sys, "argv", ["prepare", "--output", str(self.target)]), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            try:
                model.main()
            finally:
                self.calls, self.waits = opened.call_args_list, [c.args[0] for c in slept.call_args_list]

    def test_temporary_failures_are_retried_and_the_model_is_installed(self):
        for failure in (_http(503), _http(429), _http(500), URLError(socket.gaierror("dns")), TimeoutError(), ConnectionResetError(), IncompleteRead(b"x"), GOOD[:-1]):
            with self.subTest(failure=repr(failure)):
                self.target.unlink(missing_ok=True)
                self.run_with(failure, GOOD)
                self.assertEqual((len(self.calls), self.waits, self.target.read_bytes()), (2, list(model.RETRY_WAITS[:1]), GOOD))
                self.assertTrue(all(c.args == (model.URL,) and c.kwargs == {"timeout": 30} for c in self.calls))

    def test_permanent_failures_stop_at_once(self):
        for failure in (_http(404), _http(403), URLError(ssl.SSLCertVerificationError("certificate")), ssl.SSLCertVerificationError("certificate")):
            with self.subTest(failure=repr(failure)):
                with self.assertRaises(OSError):
                    self.run_with(failure)
                self.assertEqual((len(self.calls), self.waits, self.target.exists()), (1, [], False))

    def test_wrong_bytes_are_never_retried_or_installed(self):
        for data in (b"X" * len(GOOD), GOOD + b"X"):
            with self.subTest(size=len(data)):
                with self.assertRaisesRegex(ValueError, "SHA-256"):
                    self.run_with(data)
                self.assertEqual((len(self.calls), self.waits, self.target.exists()), (1, [], False))

    def test_exhausted_retries_fail_without_a_file(self):
        attempts = len(model.RETRY_WAITS) + 1
        with self.assertRaises(HTTPError) as raised:
            self.run_with(*(_http(503) for _ in range(attempts)))
        self.assertEqual((raised.exception.code, len(self.calls), self.waits, self.target.exists()), (503, attempts, list(model.RETRY_WAITS), False))
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            self.run_with(*(GOOD[:-1] for _ in range(attempts)))
        self.assertFalse(self.target.exists())

    def test_waits_grow_and_stay_short(self):
        self.assertEqual(list(model.RETRY_WAITS), sorted(set(model.RETRY_WAITS)))
        self.assertLessEqual(sum(model.RETRY_WAITS), 60)


if __name__ == "__main__":
    unittest.main()
