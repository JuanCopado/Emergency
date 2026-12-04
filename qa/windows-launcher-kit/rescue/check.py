"""Reconstruct the shipped archive from verified upstream bytes, then exercise the shipped CMD."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import urllib.request
import zipfile
import zlib

src=Path(__file__).resolve().parent
W=Path(os.environ['SystemRoot'])/'System32'; cmd=W/'cmd.exe'
sha=lambda data:hashlib.sha256(data).hexdigest()
rev='e3ea4dc41d2f92d69fad0bad99c9460d948cc640'
exe='python-3.12.10-amd64.exe'
archive_hash='caab4ff3aada973c679f5dc717f34f71cade49fe1264bfa4ee4137458c1d01bf'
zone=b'[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=https://example.invalid/Emergency.zip\r\n'
with tempfile.TemporaryDirectory(prefix='QA rescate HISTTON ') as tmp:
    base=Path(tmp); downloads=base/'Descargas con espacios';downloads.mkdir()
    helper=downloads/'EXTRAER_Y_ABRIR_EMERGENCY.cmd';shutil.copyfile(src/'EXTRAER_Y_ABRIR_EMERGENCY.cmd',helper)
    assert sha(helper.read_bytes())=='01a3a07085e9cebb554069443599513b330ebc2d7d03c7cf975fcbc25f3457be'
    print('Exact rescue CMD SHA256',sha(helper.read_bytes()),flush=True)
    env=dict(os.environ,LOCALAPPDATA=str(base/'Aplicaciones locales'),USERPROFILE=str(base/'Perfil'))
    work=Path(env['LOCALAPPDATA'])/'Emergency-Evaluaciones'/'Kits'
    print('Windows PowerShell',subprocess.check_output([str(W/'WindowsPowerShell/v1.0/powershell.exe'),'-NoProfile','-Command','$PSVersionTable.PSVersion.ToString()'],text=True).strip(),flush=True)
    with urllib.request.urlopen('https://www.python.org/ftp/python/3.12.10/'+exe,timeout=90) as official:
        data=official.read()
    assert len(data)==26964224 and sha(data)=='67b5635e80ea51072b87941312d00ec8927c4db9ba18938f7ad2d27b328b95fb'
    compression=zlib.compressobj(8,zlib.DEFLATED,-15)
    packed=compression.compress(data)+compression.flush()
    payload=(src/'v2-prefix.bin').read_bytes()+packed+(src/'v2-suffix.bin').read_bytes()
    assert sha(payload)==archive_hash,('Windows produced a different compressed fixture',zlib.ZLIB_RUNTIME_VERSION,sha(payload))
    genuine=downloads/'EMERGENCY_DOCUMENTO_VIVO_PR196_WINDOWS_v2 (1).zip';genuine.write_bytes(payload)
    Path(str(genuine)+':Zone.Identifier').write_bytes(zone)
    with zipfile.ZipFile(genuine) as items:
        expected={n:sha(items.read(n)) for n in items.namelist() if not n.endswith('/')}
    assert len(expected)==19 and expected[exe]==sha(data)
    print('Reconstructed shipped ZIP',len(payload),'bytes',archive_hash,len(expected),'entries',flush=True)
    newer=downloads/'EMERGENCY_DOCUMENTO_VIVO_PR196_WINDOWS_v3.zip'
    altered=bytearray(payload);altered[55]^=1;newer.write_bytes(altered)
    future=time.time()+180;os.utime(newer,(future,future))
    def rescue(archive):
        # The empty argument deliberately occupies argument 1 before --solo-extraer.
        r=subprocess.run([str(cmd),'/d','/c','call',str(helper),str(archive),'--solo-extraer'],cwd=W,env=env,input='\n',
                         stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,errors='replace',timeout=50)
        print(r.stdout.strip(),flush=True)
        return r
    bad=rescue(newer)
    assert bad.returncode==1 and 'no coincide' in bad.stdout.lower(),(bad.returncode,bad.stdout)
    assert not work.exists() and not (Path(env['LOCALAPPDATA'])/'Emergency-Evaluaciones'/'Entornos').exists()
    print('PASS explicitly selected altered archive refused before extraction',flush=True)
    def success(arg):
        res=rescue(arg)
        assert res.returncode==0,res.stdout
        folder_line=next(line for line in res.stdout.splitlines() if line.startswith('Carpeta extraida: '))
        folder=Path(folder_line.split(': ',1)[1].strip())
        assert folder.is_dir() and folder.parent.resolve()==work.resolve()
        located=next(line.split(': ',1)[1] for line in res.stdout.splitlines() if line.startswith('ZIP verificado: '))
        assert Path(located).samefile(genuine), (located,genuine)
        files={f.relative_to(folder).as_posix():f for f in folder.rglob('*') if f.is_file()}
        assert {n:sha(f.read_bytes()) for n,f in files.items()}==expected
        assert (folder/'REVISION.txt').read_text().strip()==rev
        assert all(Path(str(f)+':Zone.Identifier').read_bytes()==zone for f in files.values())
        assert not (Path(env['LOCALAPPDATA'])/'Emergency-Evaluaciones'/'Entornos').exists()
        return folder
    first=success(genuine)
    print('PASS explicit original v2: all 19 SHA256, complete revision and byte-identical Zone.Identifier on all outputs',flush=True)
    second=success('')
    assert first!=second and first.exists()
    assert set(work.iterdir())=={first,second}
    print('PASS automatic discovery bypassed newer damaged ZIP, extracted valid (1) duplicate into a fresh folder and left original intact',flush=True)

    # Also exercise the second real whitelisted package from the release (same official EXE).
    v3=(src/'v3-prefix.bin').read_bytes()+packed+(src/'v3-suffix.bin').read_bytes()
    assert sha(v3)=='4517dcb258b3d2caa4530c38a503a37244c724852c08b1a79e88e22b73eb70d0'
    genuine=downloads/'EMERGENCY_DOCUMENTO_VIVO_PR196_WINDOWS_v3 (2).zip';genuine.write_bytes(v3)
    Path(str(genuine)+':Zone.Identifier').write_bytes(zone)
    with zipfile.ZipFile(genuine) as items:
        expected={n:sha(items.read(n)) for n in items.namelist() if not n.endswith('/')}
    assert len(expected)==19
    third=success(genuine)
    assert set(work.iterdir())=={first,second,third}
    print('PASS explicit original v3: all 19 SHA256 match shipped archive and byte-identical Zone.Identifier on all outputs',flush=True)
