#!/usr/bin/env python3
"""Start the composed Emergency synthetic review on loopback only.

The three backends remain separate processes. In particular, the T06 loopback
audit hook must never be imported into the clinical-note process.
"""
import argparse
from datetime import datetime, timezone
import hashlib
from http.client import HTTPConnection, HTTPException
import json
import os
import secrets
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import webbrowser


ROOT = Path(__file__).resolve().parents[1]
MODEL_SHA256 = '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2'
BACKEND_PORTS = (8765, 8766, 8767)
SCORE_REVIEW_PORTS = (8775, 8776, 8777)
CLINICAL_HEALTH_PATH = '/api/clinical-note/health'
BROWSER_PATHS = {'home': '/', 'note': '/clinical-note'}


def port_number(value):
    port = int(value)
    if not 1024 <= port <= 65535:
        raise argparse.ArgumentTypeError('Choose a UI port from 1024 to 65535')
    return port


def check_python(interpreter, code):
    return json.loads(subprocess.check_output(
        [str(interpreter), '-c', code], text=True, stderr=subprocess.PIPE))


def check_ports(ports):
    for port in ports:
        with socket.socket() as probe:
            if os.name == 'nt':
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            else:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                probe.bind(('127.0.0.1', port))
            except OSError as error:
                raise RuntimeError(f'Cannot use 127.0.0.1:{port} ({error})') from error


def write_receipt(path, receipt):
    """Publish a complete receipt before its final name signals readiness."""
    serialized = json.dumps(receipt, indent=2) + '\n'
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf8', dir=path.parent,
                                         prefix=f'.{path.name}.', suffix='.tmp', delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(serialized)
            stream.flush()
            os.fsync(stream.fileno())
        # Close the temporary before replacement for Windows compatibility.
        # The same directory keeps publication on one filesystem.
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def loopback_get(port, path, ui_port, max_body=0):
    connection = HTTPConnection('127.0.0.1', port, timeout=1)
    try:
        connection.request('GET', path, headers={
            'Origin': f'http://127.0.0.1:{ui_port}',
            'X-Emergency-T06-Lab': 'synthetic-loopback'})
        with connection.getresponse() as response:
            return response.status, response.read(max_body)
    except (OSError, HTTPException):
        return None, b''
    finally:
        connection.close()


def service_ready(name, ui_port, backend_ports=BACKEND_PORTS):
    """Probe one fixed loopback service; redirects and ambient proxies are unused."""
    if type(ui_port) is not int or not 1024 <= ui_port <= 65535 or ui_port in backend_ports:
        raise ValueError('Invalid local UI port')
    clinical_port, lab_port, gas_port = backend_ports
    endpoints = {'clinical': (clinical_port, CLINICAL_HEALTH_PATH),
                 'blood-gas': (gas_port, '/api/blood-gas/session'),
                 't06': (lab_port, '/api/lab-status'), 'app': (ui_port, '/')}
    if name not in endpoints:
        raise ValueError('Unknown local service')
    port, path = endpoints[name]
    status, _ = loopback_get(port, path, ui_port)
    return status == 200


def clinical_proxy_version(ui_port):
    status, body = loopback_get(ui_port, CLINICAL_HEALTH_PATH, ui_port, 1024)
    if status != 200 or len(body) == 1024:
        return None
    try:
        result = json.loads(body)
    except (UnicodeDecodeError, ValueError):
        return None
    if not isinstance(result, dict) or result.get('status') != 'ok':
        return None
    version = result.get('api_version')
    if isinstance(version, str) and version and version.isascii() and version.isprintable():
        return version
    return None


def wait_for_services(processes, ui_port, backend_ports, evidence):
    pending = set(processes)
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        for name, process in processes.items():
            if process.poll() is not None:
                raise RuntimeError(f'{name} exited during startup; inspect {evidence / (name + ".log")}')
        pending = {name for name in pending if not service_ready(name, ui_port, backend_ports)}
        if not pending:
            api_version = clinical_proxy_version(ui_port)
            if api_version is not None:
                return api_version
        time.sleep(0.1)
    missing = ', '.join(sorted(pending)) if pending else 'clinical-proxy'
    raise RuntimeError(f'Local startup did not complete ({missing}); inspect {evidence}')


def stop_process(process):
    if process.poll() is not None:
        return
    if os.name == 'nt':
        process.send_signal(signal.CTRL_BREAK_EVENT)
    else:
        os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        if os.name == 'nt':
            subprocess.run(['taskkill', '/PID', str(process.pid), '/T', '/F'], check=False,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            os.killpg(process.pid, signal.SIGKILL)
        process.wait(timeout=5)


def parse_launch_options():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blood-python', type=Path, default=Path(sys.executable))
    parser.add_argument('--t06-python', type=Path, help='Isolated T06 interpreter for the full Linux review')
    parser.add_argument('--ocr-model', type=Path, help='Verified T05 model for the full Windows review')
    parser.add_argument('--notes-only', action='store_true', help='Start the app and clinical API without T05 and T06')
    parser.add_argument('--score-review', action='store_true', help='Enable the existing extended score review profile')
    parser.add_argument('--ui-port', type=port_number, default=5173)
    parser.add_argument('--clinical-port', type=port_number, help='Override the clinical API port in --notes-only mode')
    parser.add_argument('--open-browser', nargs='?', const='home', choices=BROWSER_PATHS,
                        help='Open the selected local page after the services are ready')
    parser.add_argument('--evidence-dir', type=Path)
    parser.add_argument('--check', action='store_true', help='Check prerequisites without starting servers')
    args = parser.parse_args()
    if sys.platform not in ('linux', 'win32'):
        parser.error('This launcher supports the verified Linux and Windows adapters only')
    score_review = args.score_review or os.environ.get('EMERGENCY_SCORE_REVIEW') == '1'
    backend_ports = SCORE_REVIEW_PORTS if score_review else BACKEND_PORTS
    if args.clinical_port is not None:
        if not args.notes_only:
            parser.error('--clinical-port requires --notes-only')
        backend_ports = (args.clinical_port, *backend_ports[1:])
    if args.ui_port in backend_ports:
        parser.error(f'The selected profile reserves {args.ui_port} for a backend. Choose another --ui-port.')
    if args.notes_only and (args.ocr_model or args.t06_python):
        parser.error('--ocr-model and --t06-python are used with the full review profile')
    return parser, args, score_review, backend_ports


def resolve_review_model(parser, args, native_extraction):
    model = args.ocr_model
    if not args.notes_only and model is None and os.environ.get('BG_OCR_MODEL'):
        model = Path(os.environ['BG_OCR_MODEL'])
    if native_extraction and model is None:
        model = next((path for path in (ROOT / 'tools/blood-gas-ocr/models/eng.traineddata',
                                       ROOT / 'models/eng.traineddata') if path.is_file()), None)
    model = model.resolve() if model else None
    if native_extraction and (model is None or model.name != 'eng.traineddata' or not model.is_file()):
        parser.error('Provide the verified eng.traineddata with --ocr-model or BG_OCR_MODEL')
    if model is not None and (not model.is_file() or hashlib.sha256(model.read_bytes()).hexdigest() != MODEL_SHA256):
        parser.error('The OCR model does not match the verified T05 delivery')
    return model


def checked_versions(parser, *, notes_only, blood_python, t06_python, native_extraction, node, ocr_modules):
    python_packages = ['Pillow', 'reportlab'] if notes_only else ['Pillow', 'pypdf', 'reportlab']
    try:
        python_version = check_python(blood_python,
            "import json,sys,importlib.metadata as m;print(json.dumps(dict(python=sys.version,"
            f"packages={{n:m.version(n) for n in {python_packages!r}}})))")
        if native_extraction:
            python_version['pdfium'] = check_python(blood_python,
                "import json,importlib.metadata as m;print(json.dumps(m.version('pypdfium2')))")
    except (OSError, ValueError, subprocess.CalledProcessError):
        parser.error(f'Check the Python interpreter and dependencies in docs/LOCAL_REVIEW.md: {blood_python}')
    app_runtime = json.loads(subprocess.check_output(
        [node, '--input-type=module', '-e',
         "import { readBuildIdentity } from './scripts/build-identity.mjs';"
         "console.log(JSON.stringify({node: process.version, source: readBuildIdentity('..')}))"],
        cwd=ROOT / 'app', text=True))
    versions = {
        'clinical' if notes_only else 'blood_gas': python_version,
        'node': app_runtime['node'],
        'app': json.loads((ROOT / 'app/package.json').read_text(encoding='utf-8'))['version'],
        'source': app_runtime['source'],
    }
    if t06_python is not None:
        versions['t06'] = check_python(t06_python,
            "import json,sys,importlib.metadata as m;print(json.dumps(dict(python=sys.version,"
            "packages={n:m.version(n) for n in ['h11','cryptography']})))")
        if versions['t06']['packages'] != {'h11': '0.16.0', 'cryptography': '50.0.1'}:
            parser.error('T06 requires its original h11 0.16.0 and cryptography 50.0.1 pins')
    try:
        subprocess.run([node, 'scripts/picomatch-mitigation.mjs', '--check'],
                       cwd=ROOT / 'app', check=True, stdout=subprocess.DEVNULL)
    except subprocess.CalledProcessError:
        parser.error('Prepare the dependencies and run npm run security:picomatch:apply --prefix app')
    if native_extraction:
        subprocess.run([node, '-e', "require('tesseract.js'); require('tesseract.js-core')"],
                       env={**os.environ, 'NODE_PATH': str(ocr_modules)}, check=True)
    return versions


def check_profile_ports(parser, ui_port, backend_ports, notes_only, native_t06):
    clinical_port, lab_port, gas_port = backend_ports
    active_ports = [clinical_port, ui_port]
    if not notes_only:
        active_ports.append(gas_port)
    if native_t06:
        active_ports.append(lab_port)
    try:
        check_ports(active_ports)
    except RuntimeError as error:
        alternate = ' or choose another --ui-port and --clinical-port' if notes_only else ''
        parser.error(f'{error}. Close the existing session in its own console{alternate}.')


def announce_ready(args, origin, versions, profile, health_url, native_extraction, native_t06):
    print(f'Emergency · revisión local con datos sintéticos: {origin}', flush=True)
    source = versions['source']
    revision = source['revision'][:12] or 'desconocida'
    dirty = ' (cambios locales)' if source['dirty'] else ''
    print(f"Versión {versions['app']} · revisión {revision}{dirty} · perfil {profile}", flush=True)
    print(f"API {versions['clinical_api']} verificada: {health_url}", flush=True)
    print(f'Nota clínica: {origin}/clinical-note', flush=True)
    if args.notes_only:
        print('Modo notas y escalas. T05 y T06 desactivados.', flush=True)
    else:
        print(f'Gasometría: {origin}/blood-gas · T06: {origin}/t06-lab', flush=True)
        print('Extracción T05: ' + ('Windows disponible' if native_extraction else 'requiere Windows; bloqueada en Linux'), flush=True)
        print('Transporte T06: ' + ('Linux disponible' if native_t06 else 'requiere Linux; no iniciado en Windows'), flush=True)
    print('CLINICALLY_PENDING. Ctrl+C detiene únicamente los procesos de esta sesión.', flush=True)
    if args.open_browser:
        url = origin + BROWSER_PATHS[args.open_browser]
        try:
            opened = webbrowser.open(url, new=2)
        except (OSError, webbrowser.Error):
            opened = False
        if not opened:
            print(f'Abra en el navegador: {url}', flush=True)


def main():
    if os.name == 'nt':
        signal.signal(signal.SIGBREAK, signal.default_int_handler)
    parser, args, score_review, backend_ports = parse_launch_options()
    clinical_port, lab_port, gas_port = backend_ports
    native_extraction = not args.notes_only and sys.platform == 'win32'
    native_t06 = not args.notes_only and sys.platform == 'linux'
    if native_t06 and args.t06_python is None:
        parser.error('Provide the isolated Linux T06 interpreter with --t06-python')
    model = resolve_review_model(parser, args, native_extraction)
    node = shutil.which('node')
    if node is None or not (ROOT / 'app/node_modules/vite/bin/vite.js').is_file():
        parser.error('Install Node and the app dependencies from the committed lock first')
    ocr_modules = ROOT / 'tools/blood-gas-ocr/node_modules'
    if native_extraction and not (ocr_modules / 'tesseract.js/package.json').is_file():
        parser.error('Install tools/blood-gas-ocr dependencies from its committed lock first')
    # Resolving a venv's executable symlink would select its base interpreter
    # and silently discard the isolated dependencies.
    blood_python = args.blood_python.absolute()
    t06_python = args.t06_python.absolute() if args.t06_python else None
    versions = checked_versions(
        parser, notes_only=args.notes_only, blood_python=blood_python,
        t06_python=t06_python if native_t06 else None, native_extraction=native_extraction,
        node=node, ocr_modules=ocr_modules)
    check_profile_ports(parser, args.ui_port, backend_ports, args.notes_only, native_t06)
    capabilities = {'t05_native_extraction': native_extraction, 't06_transport': native_t06}
    profile = 'score-review' if score_review else 'standard'
    mode = 'notes-only' if args.notes_only else 'integrated'
    if args.check:
        print(json.dumps({'status': 'PREREQUISITES_OK', 'versions': versions,
                          'profile': profile, 'mode': mode, 'capabilities': capabilities,
                          'ports': {'ui': args.ui_port, 'clinical': clinical_port}}, indent=2))
        return

    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')
    evidence = args.evidence_dir.resolve() if args.evidence_dir else ROOT / '.local-review' / stamp
    evidence.mkdir(parents=True, exist_ok=False)
    environment = {**os.environ, 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONUTF8': '1',
                   **({'BG_OCR_MODEL': str(model)} if model is not None else {}), 'NODE_PATH': str(ocr_modules),
                   'EMERGENCY_LOCAL_REVIEW': '1', 'EMERGENCY_LOCAL_REVIEW_PORT': str(args.ui_port),
                   'EMERGENCY_SCORE_REVIEW': '1' if score_review else '0',
                   'EMERGENCY_LOCAL_REVIEW_NOTES_ONLY': '1' if args.notes_only else '0',
                   'EMERGENCY_LOCAL_CLINICAL_PORT': str(clinical_port)}
    # Provision a fresh process credential for this launch; never log it or send it to T05/T06.
    clinical_token = secrets.token_hex(32)
    private_environment = {'EMERGENCY_LOCAL_API_TOKEN'}
    if args.notes_only:
        private_environment.update({'CLINICAL_VISION_PROVIDER_URL', 'CLINICAL_VISION_PROVIDER_TOKEN',
                                    'CLINICAL_VISION_TIMEOUT_SECONDS'})
    commands = {
        'clinical': [str(blood_python), '-B', 'clinical/scripts/clinical_note_api.py', '--port', str(clinical_port),
                     '--ui-port', str(args.ui_port)],
        'app': [node, 'node_modules/vite/bin/vite.js', '--host', '127.0.0.1',
                '--port', str(args.ui_port), '--strictPort'],
    }
    if not args.notes_only:
        commands['blood-gas'] = [str(blood_python), '-B', 'clinical/scripts/blood_gas_local.py', '--port', str(gas_port),
                                 '--ui-port', str(args.ui_port)]
    if native_t06:
        commands['t06'] = [str(t06_python), '-B', 'tools/t06-localhost-lab/run_local.py',
                           '--python', str(t06_python), '--port', str(lab_port), '--ui-port', str(args.ui_port),
                           '--evidence-dir', str(evidence / 't06')]
    processes, logs = {}, []
    origin = f'http://127.0.0.1:{args.ui_port}'
    started = datetime.now(timezone.utc).isoformat()
    try:
        for name, command in commands.items():
            child_environment = {key: value for key, value in environment.items()
                                 if key not in private_environment}
            if name in {'clinical', 'app'}:
                child_environment['EMERGENCY_LOCAL_API_TOKEN'] = clinical_token
            log = (evidence / f'{name}.log').open('wb')
            logs.append(log)
            group = {'creationflags': subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == 'nt' else {'start_new_session': True}
            processes[name] = subprocess.Popen(command, cwd=ROOT / 'app' if name == 'app' else ROOT,
                                                env=child_environment, stdout=log, stderr=subprocess.STDOUT, **group)
        api_version = wait_for_services(processes, args.ui_port, backend_ports, evidence)
        health_url = origin + CLINICAL_HEALTH_PATH
        versions['clinical_api'] = api_version
        write_receipt(evidence / 'LAUNCH.json', {
            'started_utc': started, 'origin': origin, 'state': 'CLINICALLY_PENDING',
            'synthetic_only': True, 'versions': versions, 'health_url': health_url,
            'profile': profile, 'mode': mode, 'capabilities': capabilities,
            'ports': {'ui': args.ui_port, 'clinical': clinical_port},
            **({'model_sha256': MODEL_SHA256} if not args.notes_only else {}),
            'processes': {name: process.pid for name, process in processes.items()},
        })
        announce_ready(args, origin, versions, profile, health_url, native_extraction, native_t06)
        while all(process.poll() is None for process in processes.values()):
            time.sleep(0.2)
        raise RuntimeError('A local service stopped; all services in this session will stop')
    except KeyboardInterrupt:
        pass
    finally:
        for process in reversed(list(processes.values())):
            stop_process(process)
        for log in logs:
            log.close()
        write_receipt(evidence / 'STOP.json', {
            'stopped_utc': datetime.now(timezone.utc).isoformat(),
            'exit_codes': {name: process.returncode for name, process in processes.items()},
        })


if __name__ == '__main__':
    main()
