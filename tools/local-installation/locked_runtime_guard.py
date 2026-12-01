"""Test support: say why the cryptography-dependent tests cannot run on an interpreter outside the hash-pinned runtime.

The pins cover CPython 3.12 on win-amd64 only. On that interpreter a missing cryptography is a real failure and is re-raised, so the
required tests can never be skipped there. On any other interpreter (for example native Windows ARM64 Python 3.13, for which
cryptography 50.0.2 publishes no wheel) the tests are skipped with an explicit reason instead of failing on an import error.
"""
import sys
import sysconfig
import unittest


def locked_interpreter():
    return sys.version_info[:2] == (3, 12) and sysconfig.get_platform() == 'win-amd64'


def require_locked_crypto():
    try:
        import cryptography  # noqa: F401
    except ImportError:
        if locked_interpreter():
            raise
        raise unittest.SkipTest(
            f'cryptography is not installed for Python {sys.version_info[0]}.{sys.version_info[1]} on {sysconfig.get_platform()}; '
            'the hash-pinned runtime covers CPython 3.12 x64 only. On Windows ARM64 use the x64 Python 3.12 (x64 emulation).') from None
