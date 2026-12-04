"""Prepara una revisión aislada y abre el iniciador canónico de Emergency."""

import argparse
from contextlib import contextmanager, ExitStack
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import socket
import subprocess
import sys
import sysconfig
import tempfile


WINDOWS = sys.platform == 'win32'
REPOSITORY = 'https://github.com/JuanCopado/Emergency.git'
KIT = Path(__file__).resolve().parent
PY_LOCK = 'security/requirements-ci.txt'
NODE_LOCK = 'app/package-lock.json'
MITIGATION = 'app/scripts/picomatch-mitigation.mjs'


def run(command, cwd, env, *, capture=False, check=True):
    return subprocess.run(command, cwd=cwd, env=env, text=True, check=check,
                          stdout=subprocess.PIPE if capture else None).stdout


def managed_path(path):
    if path.is_symlink() or path.is_junction():
        raise ValueError(f'No se usará un enlace como directorio de evaluación: {path}')
    return path


@contextmanager
def exclusive_session(folder):
    with managed_path(folder / 'sesion.lock').open('a+b') as handle:
        if handle.tell() == 0:
            handle.write(b'1')
            handle.flush()
        handle.seek(0)
        try:
            if WINDOWS:
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            raise ValueError('Esta revisión ya está abierta. Cierre su consola antes de repetir.') from error
        yield


def clean_environment():
    env = os.environ.copy()
    for key in ('GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
                'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS',
                'PYTHONPATH', 'PYTHONHOME', '_PYTHON_HOST_PLATFORM', 'VIRTUAL_ENV', 'PIP_TARGET', 'PIP_PREFIX', 'PIP_USER', 'NODE_OPTIONS'):
        env.pop(key, None)
    env.update(PYTHONUTF8='1', PYTHONNOUSERSITE='1', PYTHONDONTWRITEBYTECODE='1')
    return env


def prepare_source(folder, revision, git, env, repository=REPOSITORY):
    source = managed_path(folder / 'copia')
    if not source.exists():
        with tempfile.TemporaryDirectory(prefix='.descarga-', dir=folder.parent) as temp:
            staging = Path(temp) / 'copia'
            run([git, 'init', '--quiet', '--template=', str(staging)], folder, env)
            run([git, 'remote', 'add', 'origin', repository], staging, env)
            run([git, 'config', '--local', 'core.autocrlf', 'false'], staging, env)
            if WINDOWS:
                run([git, 'config', '--local', 'core.longpaths', 'true'], staging, env)
            run([git, 'fetch', '--depth=1', '--no-tags', 'origin', revision], staging, env)
            actual = run([git, 'rev-parse', 'FETCH_HEAD^{commit}'], staging, env, capture=True).strip()
            if actual != revision:
                raise ValueError(f'Git devolvió {actual}; se esperaba {revision}.')
            run([git, '-c', 'core.hooksPath=.git/disabled-hooks', 'checkout', '--quiet', '--detach', revision], staging, env)
            staging.rename(source)
    if not managed_path(source / '.git').is_dir():
        raise ValueError(f'La carpeta no es una copia administrada por este lanzador: {source}')
    actual = run([git, 'rev-parse', 'HEAD'], source, env, capture=True).strip()
    remote = run([git, 'config', '--local', '--get', 'remote.origin.url'], source, env, capture=True).strip()
    branch = run([git, 'branch', '--show-current'], source, env, capture=True).strip()
    changes = run([git, 'status', '--porcelain', '--untracked-files=normal'], source, env, capture=True)
    if actual != revision or remote != repository or branch or changes:
        raise ValueError(f'La copia tiene otra revisión, una rama o cambios locales. Se ha conservado: {source}')
    return source


def command_prompt(*arguments):
    system = Path(os.environ.get('SystemRoot', r'C:\Windows')) / 'System32' / 'cmd.exe'
    return [str(system), '/d', '/c', *arguments]


def discover_tools(env):
    if not WINDOWS:
        git, node, npm = (shutil.which(name, path=env.get('PATH')) for name in ('git', 'node', 'npm'))
    else:
        local = Path(env['LOCALAPPDATA'])
        programs = [Path(env[name]) for name in ('ProgramW6432', 'ProgramFiles', 'ProgramFiles(x86)')
                    if env.get(name)]
        git_dirs = [local / 'Programs' / 'Git' / 'cmd', *(path / 'Git' / 'cmd' for path in programs)]
        node_dirs = [local / 'Programs' / 'nodejs', *(path / 'nodejs' for path in programs)]
        if env.get('NVM_SYMLINK'):
            node_dirs.append(Path(env['NVM_SYMLINK']))
        git = shutil.which('git.exe', path=env.get('PATH'))
        if not git:
            git = next((str(path / 'git.exe') for path in git_dirs if (path / 'git.exe').is_file()), None)
        path_node = shutil.which('node.exe', path=env.get('PATH'))
        if path_node:
            node_dirs.insert(0, Path(path_node).parent)
        node = npm = None
        for folder in dict.fromkeys(node_dirs):
            binary = folder / 'node.exe'
            companion = folder / 'npm.cmd'
            if binary.is_file() and companion.is_file() and node_supported(str(binary), env):
                node, npm = str(binary), str(companion)
                break
    problems = []
    if not git:
        problems.append('Git no está disponible. Instale Git para Windows desde https://git-scm.com/download/win y vuelva a abrir el kit.' if WINDOWS else 'Git no está disponible en PATH.')
    if not node or not npm or not node_supported(node, env):
        problems.append('Se requiere Node.js 22 LTS o posterior con npm. Instálelo desde https://nodejs.org/es/download y vuelva a abrir el kit.' if WINDOWS else 'Se requiere Node.js 22 o posterior con npm en PATH.')
    if problems:
        raise ValueError('\n'.join(problems))
    if WINDOWS:
        env['PATH'] = os.pathsep.join((str(Path(git).parent), str(Path(node).parent), env.get('PATH', '')))
    return git, node, npm


def node_supported(node, env):
    try:
        version = run([node, '--version'], KIT, env, capture=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return False
    number = re.fullmatch(r'v(\d+)\.\d+\.\d+', version)
    return number is not None and int(number.group(1)) >= 22


def valid_venv(python, env):
    if not python.is_file():
        return False
    probe = ('import sys,sysconfig; '
             'sys.exit(int(sys.version_info[:2] != (3,12) or sys.prefix == sys.base_prefix '
             'or sysconfig.get_platform() != sys.argv[1]))')
    try:
        run([str(python), '-I', '-c', probe, sysconfig.get_platform()], KIT, env, capture=True)
    except (OSError, subprocess.CalledProcessError):
        return False
    return True


def prepare_dependencies(source, folder, env, node, npm):
    venv = managed_path(source / '.venv-local-review')
    modules = managed_path(source / 'app' / 'node_modules')
    venv_python = venv / ('Scripts/python.exe' if WINDOWS else 'bin/python')
    vite = modules / 'vite' / 'bin' / 'vite.js'
    stamp = folder / 'dependencias.json'
    node_version = run([node, '--version'], source, env, capture=True).strip()
    if not re.fullmatch(r'v\d+\.\d+\.\d+', node_version) or int(node_version.split('.')[0][1:]) < 22:
        raise ValueError(f'Se requiere Node.js 22 o posterior; encontrado: {node_version}.')
    inputs = {
        'python': platform.python_version(), 'plataforma': sysconfig.get_platform(), 'node': node_version,
        **{name: hashlib.sha256((source / name).read_bytes()).hexdigest()
           for name in (NODE_LOCK, PY_LOCK, MITIGATION)},
    }
    mitigation_check = [node, MITIGATION, '--check']
    cached = stamp.is_file() and not stamp.is_symlink() and stamp.read_text(encoding='utf-8') == json.dumps(inputs)
    usable_venv = valid_venv(venv_python, env)
    if cached and usable_venv and vite.is_file():
        try:
            run(mitigation_check, source, env)
            run([str(venv_python), '-m', 'pip', 'check'], source, env)
            print('Dependencias verificadas; se reutilizan.', flush=True)
            return venv_python
        except subprocess.CalledProcessError:
            print('La comprobación de dependencias falló; se prepararán de nuevo.', flush=True)
    stamp.unlink(missing_ok=True)
    if not usable_venv:
        if venv.is_dir():
            preserved = Path(tempfile.mkdtemp(prefix='venv-conservado-', dir=folder)) / 'entorno'
            venv.rename(preserved)
            print(f'El entorno anterior se ha conservado en {preserved}.', flush=True)
        elif venv.exists():
            raise ValueError(f'La ruta reservada para el entorno virtual ya contiene un archivo: {venv}')
        run([sys.executable, '-m', 'venv', str(venv)], source, env)
        if not valid_venv(venv_python, env):
            raise ValueError(f'El entorno recién creado no corresponde a Python 3.12 en {sysconfig.get_platform()}.')
    run([str(venv_python), '-m', 'pip', '--disable-pip-version-check', '--require-virtualenv', 'install',
         '--only-binary=:all:', '--require-hashes', '-r', PY_LOCK], source,
        {**env, 'PIP_REQUIRE_VIRTUALENV': '1'})
    run([str(venv_python), '-m', 'pip', 'check'], source, env)
    npm_ci = ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--global=false', '--prefix', 'app']
    run(command_prompt('npm.cmd', *npm_ci) if WINDOWS else [npm, *npm_ci], source, env)
    run([node, MITIGATION, '--apply'], source, env)
    run(mitigation_check, source, env)
    stamp.write_text(json.dumps(inputs), encoding='utf-8')
    return venv_python


def choose_ports():
    ports = []
    with ExitStack() as stack:
        while len(ports) < 2:
            probe = stack.enter_context(socket.socket(socket.AF_INET, socket.SOCK_STREAM))
            if WINDOWS:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            probe.bind(('127.0.0.1', 0))
            port = probe.getsockname()[1]
            if port not in (8776, 8777):
                ports.append(port)
    return tuple(ports)


def launch(source, venv_python, env, check=False):
    ui, clinical = choose_ports()
    args = ['--ui-port', str(ui), '--clinical-port', str(clinical)]
    if check:
        args.append('--check')
    if WINDOWS:
        command = command_prompt('call', 'OPEN_LOCAL_REVIEW.cmd', *args)
    else:
        command = [str(venv_python), 'scripts/run_local_review.py', '--notes-only', '--score-review',
                   '--open-browser', 'note', *args]
    print(f'Emergency · interfaz 127.0.0.1:{ui} · API local 127.0.0.1:{clinical}', flush=True)
    return subprocess.run(command, cwd=source, env={**env, 'VIRTUAL_ENV': str(venv_python.parent.parent)}).returncode


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Prepara y comprueba sin abrir el navegador.')
    args = parser.parse_args()
    if sys.version_info[:2] != (3, 12) or sys.platform not in ('win32', 'linux'):
        raise ValueError('Este lanzador requiere Python 3.12 en Windows o Linux.')
    if WINDOWS and sysconfig.get_platform() != 'win-amd64':
        raise ValueError('El lanzador de Windows requiere Python 3.12 x64.')
    revision = (KIT / 'REVISION.txt').read_text(encoding='ascii').strip().lower()
    if not re.fullmatch('[a-f0-9]{40}', revision):
        raise ValueError('REVISION.txt debe contener exclusivamente el SHA Git completo de 40 caracteres.')
    env = clean_environment()
    if WINDOWS and not env.get('LOCALAPPDATA'):
        raise ValueError('Windows no ha definido LOCALAPPDATA para esta cuenta.')
    git, node, npm = discover_tools(env)
    parent = Path(env.get('LOCALAPPDATA') or Path.home() / '.cache')
    if not parent.is_absolute():
        raise ValueError('La carpeta base de evaluación debe ser absoluta.')
    root = managed_path(parent / 'Emergency-Evaluaciones')
    folder = managed_path(root / revision)
    folder.mkdir(parents=True, exist_ok=True)
    print(f'Emergency · revisión {revision}\nEvaluación aislada: {folder}', flush=True)
    with exclusive_session(folder):
        source = prepare_source(folder, revision, git, env)
        venv_python = prepare_dependencies(source, folder, env, node, npm)
        return launch(source, venv_python, env, args.check)


if __name__ == '__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
    except subprocess.CalledProcessError as error:
        print(f'No se completó el paso {Path(error.cmd[0]).name} (código {error.returncode}). '
              'Consulte el detalle anterior. Para descargar desde GitHub, use la sesión de Git ya autorizada para el repositorio.', file=sys.stderr)
        sys.exit(1)
    except (OSError, ValueError) as error:
        print(f'No se pudo preparar la evaluación: {error}', file=sys.stderr)
        sys.exit(1)
