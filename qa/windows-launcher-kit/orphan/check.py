"""Reproduce the Windows Shell compressed-folder handoff with synthetic files."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

src=Path(__file__).resolve().parent
kit=src.parent
cmd=Path(os.environ['SystemRoot'])/'System32/cmd.exe'
ps=cmd.parent/'WindowsPowerShell/v1.0/powershell.exe'
def call(args,**kw):
    return subprocess.run(list(map(str,args)),stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                          encoding='utf-8',errors='replace',timeout=40,**kw)
def launch(path,flag,env,cwd=None):
    command=[cmd,'/d','/c','call',path]
    if flag: command.append(flag)
    return call(command,cwd=cwd or cmd.parent,env=env,input='\n')
def mark(path):
    with open(str(path)+':Zone.Identifier','w',encoding='ascii') as f: f.write('[ZoneTransfer]\nZoneId=3\n')
def sha(body):
    return hashlib.sha256(body).hexdigest()

with tempfile.TemporaryDirectory(prefix='QA archivo comprimido ') as tmp:
    base=Path(tmp)
    downloads=base/'Perfil HISTTON simulado'/'Downloads'
    extraction=base/'Extraido completo con espacios'
    downloads.mkdir(parents=True)
    env=dict(os.environ,LOCALAPPDATA=str(base/'local de prueba'),APPDATA=str(base/'datos de prueba'),
             USERPROFILE=str(downloads.parent),PYTHONUTF8='1',OneDrive=str(base/'OneDrive'))
    components={'abrir_emergency.py':(kit/'abrir_emergency.py').read_bytes(),'REVISION.txt':(kit/'REVISION.txt').read_bytes()}
    candidates={}
    for version in ('v2','v3'):
        payload=dict(components,**{'ABRIR_EMERGENCY.cmd':(src/(version+'.cmd')).read_bytes()})
        archive=downloads/f'EMERGENCY_DOCUMENTO_VIVO_PR196_WINDOWS_{version}.zip'
        with zipfile.ZipFile(archive,'w') as f:
            for name,data in payload.items():f.writestr(name,data)
        mark(archive)
        candidates[version]=archive
    fingerprints={v:sha((src/(v+'.cmd')).read_bytes()) for v in candidates}
    assert fingerprints=={'v2':'d3867910bddb5edb9878544bb53346dfcce15d795f33cd1c9cdc9cc33e738483','v3':'3adf4c6da52db1384917ed090f7f5fc592ddc996ff1ed40a6c9c3502918f8a4c'},fingerprints
    print('Exact native CMD SHA256',json.dumps(fingerprints),flush=True)
    # This process is an observable canary for premature interpreter probes.
    trap=base/'entorno senuelo'/'Scripts';trap.mkdir(parents=True)
    marker=base/'consulta tanto Python como Git.txt'
    source=base/'Canary.cs'
    source.write_text('using System; using System.IO; class P { static int Main(string[] a) { File.AppendAllText(Environment.GetEnvironmentVariable("QA_CANARY"), "attempt"+Environment.NewLine); return 1; } }',encoding='ascii')
    csc=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    assert call([csc,'/nologo','/target:exe','/out:'+str(trap/'python.exe'),source]).returncode==0
    for name in ('py.exe','git.exe','node.exe','curl.exe'): shutil.copyfile(trap/'python.exe',trap/name)
    guard_env=dict(env,VIRTUAL_ENV=str(trap.parent),PATH=str(trap)+os.pathsep+env['PATH'],QA_CANARY=str(marker))
    check_root=Path(env['LOCALAPPDATA'])/'Emergency-Evaluaciones'
    for version in ('v2','v3'):
        part=base/'Temp'/(version+' contenido temporal de Explorer')
        part.mkdir(parents=True)
        with zipfile.ZipFile(candidates[version]) as archive:
            archive.extract('ABRIR_EMERGENCY.cmd',part)
        launch_file=part/'ABRIR_EMERGENCY.cmd';mark(launch_file)
        if version=='v2':
            run=launch(launch_file,'--check',dict(env,VIRTUAL_ENV=''))
            assert run.returncode!=0 and 'abrir_emergency.py' in run.stdout and 'KIT_INCOMPLETO' not in run.stdout,run.stdout
            print('BASELINE v2 isolated CMD reaches missing abrir_emergency.py',flush=True)
            continue
        def incomplete(label,flag,cwd=None):
            run=launch(launch_file,flag,guard_env,cwd)
            assert run.returncode==2 and 'KIT_INCOMPLETO' in run.stdout and 'Extraer todo' in run.stdout,(label,run.returncode,run.stdout)
            assert all(x in run.stdout for x in ('abrir_emergency.py','REVISION.txt'))
            assert not marker.exists() and not check_root.exists(),label
            print('PASS',label,'exit 2, instructions, zero Python/Git canary calls and no installer directory',flush=True)
        incomplete('orphan v3 from System32, complete neighboring v2/v3 ZIP fixtures','--check')
        incomplete('orphan v3 from System32 without arguments (stdin simulated on pause)','')
        # A complete-looking CWD must never supply a missing sibling.
        elsewhere=base/'otra carpeta completa';elsewhere.mkdir()
        for name,data in components.items():(elsewhere/name).write_bytes(data)
        incomplete('unrelated current directory with identically named files','--check',elsewhere)
        for missing,present in (('abrir_emergency.py','REVISION.txt'),('REVISION.txt','abrir_emergency.py')):
            (part/present).write_bytes(components[present])
            incomplete('partial extraction missing '+missing,'--solo-buscar-python')
            (part/present).unlink()
    step_env=dict(env,QA_ZIP=str(candidates['v3']),QA_DIR=str(extraction))
    extracted=call([ps,'-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory($env:QA_ZIP,$env:QA_DIR)"],env=step_env)
    assert extracted.returncode==0,extracted.stdout
    for n in ('ABRIR_EMERGENCY.cmd',*components): mark(extraction/n)
    assert sha((extraction/'ABRIR_EMERGENCY.cmd').read_bytes())==fingerprints['v3']
    opened=launch(extraction/'ABRIR_EMERGENCY.cmd','--solo-buscar-python',dict(env,VIRTUAL_ENV=''))
    assert opened.returncode==0 and 'Python 3.12 x64:' in opened.stdout and 'KIT_INCOMPLETO' not in opened.stdout,opened.stdout
    print('PASS native Windows .NET ZIP extraction into spaced folder, exact v3 CMD launches from System32 and selects valid CPython',flush=True)
