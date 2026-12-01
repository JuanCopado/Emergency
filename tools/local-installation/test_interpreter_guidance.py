import json
import subprocess
import unittest
from unittest import mock

import bootstrap_individual as bootstrap
import local_installation as local
import locked_runtime_guard as guard

ARM64 = local.interpreter_mismatch_message([3, 13], 'win-arm64', [3, 12], 'win-amd64')


class InterpreterGuidance(unittest.TestCase):
    def test_native_arm64_python_gets_the_supported_route_and_the_reason(self):
        self.assertIn('Native Windows ARM64 Python is not supported', ARM64)
        self.assertIn('no win_arm64 wheel', ARM64)
        self.assertIn('Python 3.12 x64', ARM64)
        self.assertIn('x64 emulation', ARM64)

    def test_other_platforms_and_versions_are_named(self):
        self.assertIn('linux-x86_64', local.interpreter_mismatch_message([3, 12], 'linux-x86_64', [3, 12], 'win-amd64'))
        message = local.interpreter_mismatch_message([3, 13], 'win-amd64', [3, 12], 'win-amd64')
        self.assertIn('Python 3.13 is not supported', message)
        self.assertIn('win-amd64', message)

    def test_the_bootstrap_rejects_a_native_arm64_interpreter_with_that_guidance(self):
        with mock.patch.object(local, 'no_links', lambda path: path), \
                mock.patch.object(subprocess, 'check_output', return_value=json.dumps([[3, 13], 'win-arm64'])):
            with self.assertRaises(local.ReleaseError) as raised:
                bootstrap.run_install('a.zip', 'a.sig', 'root', 'python.exe', 'publisher.pem', 'a' * 64)
        self.assertEqual(str(raised.exception), ARM64)

    def test_the_bootstrap_still_accepts_the_locked_interpreter_until_the_next_check(self):
        with mock.patch.object(local, 'no_links', lambda path: path), \
                mock.patch.object(subprocess, 'check_output', return_value=json.dumps([[3, 12], 'win-amd64'])), \
                mock.patch.object(bootstrap, 'prepare_verifier', side_effect=RuntimeError('reached the verifier')):
            with self.assertRaises(RuntimeError):
                bootstrap.run_install('a.zip', 'a.sig', 'root', 'python.exe', 'publisher.pem', 'a' * 64)

    def test_the_guard_never_skips_on_the_locked_interpreter(self):
        with mock.patch.object(guard, 'locked_interpreter', return_value=True), \
                mock.patch.dict('sys.modules', {'cryptography': None}):
            with self.assertRaises(ImportError):
                guard.require_locked_crypto()

    def test_the_guard_skips_with_a_reason_elsewhere(self):
        with mock.patch.object(guard, 'locked_interpreter', return_value=False), \
                mock.patch.dict('sys.modules', {'cryptography': None}):
            with self.assertRaises(unittest.SkipTest) as raised:
                guard.require_locked_crypto()
        self.assertIn('x64', str(raised.exception))


if __name__ == '__main__':
    unittest.main()
