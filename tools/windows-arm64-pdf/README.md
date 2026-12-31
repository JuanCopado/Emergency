# PDF de evaluación en Windows ARM64

Requiere PowerShell 7.4 o posterior, CPython 3.13 ARM64 estándar con venv y ensurepip, y el paquete privado Emergency-PDF-ARM64.zip. No requiere compiladores, permisos de administrador, conexión a internet ni cambios en Python global. No descarga dependencias.

Verifica el SHA-256 del ZIP contra el recibo independiente antes de extraerlo en una carpeta nueva. Ejecuta desde la raíz del proyecto y utiliza un destino que no exista. El directorio de ruedas debe contener únicamente los cinco archivos verificados.

~~~powershell
Get-FileHash -Algorithm SHA256 .\Emergency-PDF-ARM64.zip
Expand-Archive .\Emergency-PDF-ARM64.zip -DestinationPath .\pdf-input
.\tools\windows-arm64-pdf\install.ps1 -Wheelhouse .\pdf-input\wheels -Destination .\pdf-env -Python (py -3.13-arm64 -I -c "import sys;print(sys.executable)")
~~~

Continúa solo si finaliza con PDF runtime verified. El intérprete aislado es pdf-env\Scripts\python.exe. El script no modifica el intérprete predeterminado ni activa el producto. Ante fallo, conserva el diagnóstico y elige otro destino virgen para un nuevo ensayo.

Las versiones de clinical/requirements.txt se mantienen. El cierre de dependencias incluye charset-normalizer. Las dos ruedas con etiqueta de compilación 1emergency son compilaciones privadas de las fuentes originales de python-bidi 0.6.12 (Python y Rust) y uharfbuzz 0.57.0 (Cython y HarfBuzz incluido). No son ruedas publicadas por sus autores. Las otras tres proceden de PyPI. El paquete incluye la procedencia, las licencias de las ruedas y el código fuente de python-bidi. El instalador comprueba las cinco huellas antes de crear el destino y pip las comprueba de nuevo durante la instalación.

Solo evaluación local con datos ficticios. No acredita instalación del resto de Emergency, distribución clínica ni validación de traducciones.
CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false
