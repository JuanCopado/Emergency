"""Bounded parent for an already authenticated local OCR worker and add-on."""
from __future__ import annotations

import json
import os
import subprocess
import threading

from backend_bundle import clean_environment, no_links
from backend_runtime import _WindowsChildJob
from ocr_worker import MAX_INPUT, MAX_OUTPUT


class OcrProcess:
    """Only the authenticated launcher may attach this to an HTTP session.

    The child accepts exactly one request on an anonymous pipe after the
    parent has put it in the kill-on-close job. It has no address or CORS
    surface. No launch privilege is given to the clinical worker.
    """
    def __init__(self, *, python, worker, addon, temporary):
        self.python = no_links(python)
        self.worker = no_links(worker)
        self.tessdata = no_links(addon / 'models')
        self.site = no_links(addon / 'site')
        self.temporary = no_links(temporary)
        self._lock = threading.Lock()
        self._active = None
        self._closed = False

    def request(self, operation, payload):
        if type(payload) is not dict or operation not in {'health', 'recognize'}:
            return 400, {'error': 'invalid_request'}
        if (operation == 'health' and payload) or (operation == 'recognize' and set(payload) != {'language', 'content_base64'}):
            return 400, {'error': 'invalid_request'}
        try:
            value = {'operation': operation, 'payload': payload, 'tessdata': str(self.tessdata)}
            value['site'] = str(self.site)
            data = json.dumps(value, ensure_ascii=True, allow_nan=False, separators=(',', ':')).encode('ascii')
        except (ValueError, TypeError, RecursionError):
            return 400, {'error': 'invalid_request'}
        if len(data) > MAX_INPUT + 4090:
            return 413, {'error': 'too_large'}
        with self._lock:
            if self._closed:
                return 503, {'error': 'unavailable'}
            if self._active is not None:
                return 429, {'error': 'recognition_busy'}
            options = {'creationflags': subprocess.CREATE_NO_WINDOW} if os.name == 'nt' else {'start_new_session': True}
            try:
                process = subprocess.Popen([str(self.python), '-I', '-B', '-S', str(self.worker)], stdin=subprocess.PIPE,
                                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, cwd=self.temporary,
                                           env={**clean_environment(self.temporary), 'OMP_THREAD_LIMIT': '2'}, **options)
            except OSError:
                return 503, {'error': 'unavailable'}
            self._active = process
        job = None
        try:
            job = _WindowsChildJob(process)
            raw, _ = process.communicate(b'START\n' + data, timeout=10 if operation == 'health' else 45)
            if process.returncode != 0 or len(raw) > MAX_OUTPUT:
                return 503, {'error': 'unavailable'}
            status, body = json.loads(raw)
            if type(status) is not int or status not in {200, 400, 403, 404, 413, 415, 422, 500, 503} or type(body) is not dict:
                return 503, {'error': 'unavailable'}
            return status, body
        except (OSError, ValueError, subprocess.SubprocessError):
            return 503, {'error': 'unavailable'}
        finally:
            self._stop(process)
            if job is not None:
                job.close()
            for stream in (process.stdin, process.stdout):
                stream.close()
            with self._lock:
                self._active = None

    @staticmethod
    def _stop(process):
        if process.poll() is None:
            try:
                process.kill()
            except ProcessLookupError:
                pass
            process.wait(timeout=5)

    def close(self):
        with self._lock:
            self._closed = True
            if self._active is not None:
                self._stop(self._active)
