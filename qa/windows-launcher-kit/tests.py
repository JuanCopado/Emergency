"""QA on a disposable native Windows host. Uses only synthetic host layouts."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import re
import time
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parent
REV = 'e3ea4dc41d2f92d69fad0bad99c9460d948cc640'
good = Path(os.environ['QA_PY312']).resolve()
bad = Path(os.environ['QA_PY311']).resolve()
ps = Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
cmd = Path(os.environ['SystemRoot']) / 'System32/cmd.exe'
assert os.name == 'nt'
assert sys.version_info[:2] == (3, 12)
def run(args, **kw):
    return subprocess.run([str(s) for s in args], text=True, errors='replace', **kw)
def probe(kit, env):
    return run([cmd,'/d','/c','call ABRIR_EMERGENCY.cmd --solo-buscar-python'],cwd=kit,env=env,stdin=subprocess.DEVNULL,
               stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=60)
def accepted(name, output, interp):
    line = next((line for line in output.stdout.splitlines() if line.startswith('Python 3.12 x64: ')), '')
    assert output.returncode == 0 and line, f'{name}: {output.stdout}'
    assert Path(line.split(': ',1)[1].strip().strip(chr(34))).samefile(interp), (name,line,interp)
    print('PASS', name, line, flush=True)
def rejected(name, output):
    assert output.returncode != 0 and 'No se encontro Python 3.12 x64' in output.stdout, (name,output.stdout)
    assert 'sin Windows PowerShell' in output.stdout or 'No se encontro Python 3.12 x64' in output.stdout
    print('PASS',name,'exit',output.returncode,output.stdout.strip(),flush=True)
def copy_runtime(target):
    shutil.copytree(good.parent,target, ignore=shutil.ignore_patterns('__pycache__','test','idlelib','tcl'))
    interpreter=target/'python.exe'
    run([interpreter,'-I','-c',"import ensurepip,venv,sysconfig;assert sysconfig.get_platform()=='win-amd64'"],check=True)
    return interpreter
with tempfile.TemporaryDirectory(prefix='Emergency QA con espacios ') as work:
    home=Path(work)
    kit=home/'Kit con espacios'
    kit.mkdir()
    kit_files=('ABRIR_EMERGENCY.cmd','abrir_emergency.py','REVISION.txt')
    for f in kit_files:
        shutil.copyfile(ROOT/f,kit/f)
    print('Exact file SHA256',json.dumps({f: hashlib.sha256((kit/f).read_bytes()).hexdigest() for f in kit_files}),flush=True)
    probe_kit=home/'Sonda de seleccion con espacios';probe_kit.mkdir()
    shutil.copyfile(kit/'ABRIR_EMERGENCY.cmd',probe_kit/'ABRIR_EMERGENCY.cmd')
    blank=home/'PATH sin Python';blank.mkdir()
    fake_win=home/'Windows simulado sin PowerShell';fake_win.mkdir()
    # Hide unrelated registry and global launchers on the hosted runner for the negative scenarios.
    # No registry writes. The full CMD acceptance uses the real SystemRoot, registry and environment.
    shutil.copyfile(Path(os.environ['SystemRoot'])/'System32/where.exe',blank/'where.exe')
    shutil.copyfile(blank/'where.exe',probe_kit/'reg.exe')
    filt=dict(os.environ,LOCALAPPDATA=str(home/'local'),APPDATA=str(home/'roaming'),OneDrive=str(home/'One Drive'),
              ProgramFiles=str(home/'programs'),ProgramW6432=str(home/'programs'),SystemDrive=str(home/'disk'),VIRTUAL_ENV='',
              SystemRoot=str(fake_win),COMSPEC=str(cmd),PATH=str(blank))
    bundled_case = os.environ.get('QA_CASE') == 'bundled-installer'
    installer_case = os.environ.get('QA_CASE') in ('official-installer','bundled-installer')
    if not installer_case:
        run([bad,'-I','-c','import sys; assert sys.version_info[:2]==(3,11)'],check=True)
        rejected('no-runtime-clear-diagnostic',probe(probe_kit,filt))
        rejected('wrong-3.11-rejected',probe(probe_kit,dict(filt,PATH=os.pathsep.join(map(str,[blank,bad.parent])))))
        accepted('no-py-valid-python-on-PATH',probe(probe_kit,dict(filt,PATH=os.pathsep.join(map(str,[blank,good.parent])))),good)
        # A local executable fixture reproduces the exit and diagnostic of an incompatible Windows launcher.
        broken=home/'launcher sin 3.12';broken.mkdir()
        csc=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
        src=home/'PyProbe.cs'
        src.write_text('using System; using System.IO; class P { static int Main(string[] a) { var p=Environment.GetEnvironmentVariable("QA_PY_LOG"); if(p!=null) File.AppendAllText(p, String.Join(" ",a)+Environment.NewLine); Console.Error.WriteLine("No suitable Python runtime found"); return 103; } }',encoding='ascii')
        run([csc,'/nologo','/target:exe','/out:'+str(broken/'py.exe'),str(src)],check=True)
        mark=home/'py-incompatible.log'
        outcome=run([broken/'py.exe','-3.12-64','-I','-c','import sys'],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        assert outcome.returncode==103 and 'No suitable Python runtime found' in outcome.stdout
        fall=probe(probe_kit,dict(filt,QA_PY_LOG=str(mark),PATH=os.pathsep.join(map(str,[broken,blank,good.parent]))))
        accepted('present-py-without-3.12-falls-through',fall,good)
        assert '-3.12' in mark.read_text(), 'the incompatible launcher was not exercised'
        private=Path(filt['LOCALAPPDATA'])/'Emergency-Evaluaciones/Entornos/CPython-3.12-x64'
        private_exe=copy_runtime(private)
        accepted('one-private-x64-candidate',probe(probe_kit,filt),private_exe)
        uv=Path(filt['APPDATA'])/'uv/python/cpython-3.12.10-windows-x86_64-none';uv.parent.mkdir(parents=True)
        shutil.move(str(private),str(uv))
        accepted('uv-layout-no-py',probe(probe_kit,filt),uv/'python.exe')
        accepted('uv-layout-even-when-py-incompatible',probe(probe_kit,dict(filt,PATH=os.pathsep.join(map(str,[broken,blank])))),uv/'python.exe')
    # Stage a clean detached copy of the exact target in the managed folder to avoid
    # sending repository credentials to a child process. The kit verifies/reuses it.
    app=Path(filt['LOCALAPPDATA'])/'Emergency-Evaluaciones'/REV/'copia'; app.parent.mkdir(parents=True)
    assert run(['git','cat-file','-t',REV],capture_output=True,check=True).stdout.strip()=='commit'
    run(['git','-c','core.autocrlf=false','clone','--quiet','--no-checkout','--no-hardlinks','.',app],check=True)
    run(['git','-C',app,'config','core.autocrlf','false'],check=True)
    run(['git','-C',app,'config','core.longpaths','true'],check=True)
    run(['git','-C',app,'checkout','--quiet','--detach',REV],check=True)
    run(['git','-C',app,'remote','set-url','origin','https://github.com/JuanCopado/Emergency.git'],check=True)
    # Apply an actual Internet Zone.Identifier ADS to the extracted fixture.
    for f in kit_files:
        with open(str(kit/f)+':Zone.Identifier','w',encoding='ascii') as marker:
            marker.write('[ZoneTransfer]\nZoneId=3\n')
    assert not run(['git','-C',app,'status','--porcelain'],check=True,capture_output=True).stdout, 'seed checkout must be clean'
    env=dict(os.environ,LOCALAPPDATA=filt['LOCALAPPDATA'],APPDATA=filt['APPDATA'],VIRTUAL_ENV='')
    if not installer_case: env['PATH']=str(broken)+os.pathsep+env['PATH']
    if installer_case:
        # Dedicated hosted VM; retain its authentic Windows and Program Files for MSI.
        # Only the CMD discovery probes get an empty search result for its pre-existing registry.
        shutil.copyfile(blank/'where.exe',kit/'reg.exe')
        system_root=Path(os.environ['SystemRoot'])
        system32=system_root/'System32'
        git_dir=Path(shutil.which('git.exe')).parent
        node_dir=Path(shutil.which('node.exe')).parent
        env.update(PATH=os.pathsep.join(map(str,[blank,git_dir,node_dir,system32])),COMSPEC=str(cmd))
        # Temporarily hide only the global py launcher if this disposable VM has one.
        # atexit restores it even on an assertion or exception; runner itself is discarded.
        import atexit
        global_py=system_root/'py.exe'
        if global_py.exists():
            backup=global_py.with_suffix('.pr196-qa-backup')
            assert not backup.exists()
            global_py.rename(backup)
            atexit.register(backup.rename,global_py)
        if bundled_case:
            filename='python-3.12.10-amd64.exe'
            package=kit/filename
            with urllib.request.urlopen('https://www.python.org/ftp/python/3.12.10/'+filename,timeout=120) as source, package.open('wb') as dest:
                shutil.copyfileobj(source,dest)
            fingerprint=hashlib.sha256(package.read_bytes()).hexdigest()
            assert package.stat().st_size==26964224 and fingerprint=='67b5635e80ea51072b87941312d00ec8927c4db9ba18938f7ad2d27b328b95fb'
            with open(str(package)+':Zone.Identifier','w',encoding='ascii') as marker:
                marker.write('[ZoneTransfer]\nZoneId=3\n')
            print('Adjacent official installer:',package.stat().st_size,'bytes',fingerprint,flush=True)
        # Independent check that no candidate exists before installation.
        no_python=probe(kit,env)
        rejected('no-visible-python-before-real-install',no_python)
        print('BEGIN real installer with empty private runtime and no visible interpreter',flush=True)
    full=run([cmd,'/d','/c','call ABRIR_EMERGENCY.cmd --check'],cwd=kit,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=900)
    print(full.stdout,flush=True)
    if full.returncode and installer_case:
        for log in (Path(filt['LOCALAPPDATA'])/'Emergency-Evaluaciones/Entornos').glob('instalacion-*/instalacion.log'):
            print('INSTALLER LOG',log.read_text(encoding='utf-8-sig',errors='replace')[-5500:],flush=True)
    assert full.returncode==0,full.returncode
    if installer_case:
        assert ('Descargando el instalador oficial' in full.stdout) is (not bundled_case)
        assert 'Preparando Python 3.12 x64' in full.stdout
        installed=list((Path(filt['LOCALAPPDATA'])/'Emergency-Evaluaciones/Entornos').glob('CPython-3.12-x64*/python.exe'))
        assert len(installed)==1,installed
        run([installed[0],'-I','-c',"import sys,sysconfig;print(sys.executable,sys.version,sysconfig.get_platform());assert sys.version_info[:3]==(3,12,10) and sysconfig.get_platform()=='win-amd64'"],check=True)
    else:
        assert str(uv/'python.exe').casefold() in full.stdout.casefold()
    assert REV in full.stdout and 'PREREQUISITES_OK' in full.stdout,full.stdout[-1200:]
    print('PASS actual-kit-cmd-check',os.environ.get('QA_CASE'),flush=True)

    if bundled_case and os.environ.get('QA_HTTP')=='1':
        # The launcher itself chooses the free port. Read its announced endpoint, never guess one.
        logfile=home/'arranque-normal.log'
        env['BROWSER']=str(blank/'where.exe')+' %s'
        with logfile.open('wb') as stdout:
            proc=subprocess.Popen([str(cmd),'/d','/c','call',str(kit/'ABRIR_EMERGENCY.cmd')],cwd=Path(os.environ['SystemRoot'])/'System32',env=env,stdin=subprocess.DEVNULL,
                                  stdout=stdout,stderr=subprocess.STDOUT)
        try:
            until=time.monotonic()+120
            note_url=None
            while time.monotonic()<until and proc.poll() is None:
                text=logfile.read_text(encoding='utf-8',errors='replace')
                link=re.search(r'http://127[.]0[.]0[.]1:[0-9]+/clinical-note(?:[?][^\s]*)?',text)
                if link: note_url=link.group(); break
                time.sleep(0.5)
            assert note_url,logfile.read_text(encoding='utf-8',errors='replace')[-2300:]
            origin=note_url.split('/clinical-note')[0]
            with urllib.request.urlopen(origin+'/clinical-note',timeout=15) as result:
                assert result.status==200 and b'<html' in result.read().lower()
                print('PASS native normal launcher',origin+'/clinical-note',result.status,flush=True)
            with urllib.request.urlopen(origin+'/api/clinical-note/health',timeout=15) as result:
                data=json.load(result)
                assert result.status==200 and data.get('api_version'),data
                print('PASS native normal launcher clinical health',result.status,data.get('api_version'),flush=True)
        finally:
            if proc.poll() is None:
                run([str(Path(os.environ['SystemRoot'])/'System32/taskkill.exe'),'/pid',str(proc.pid),'/t','/f'],capture_output=True,timeout=30)
                proc.wait(timeout=30)
