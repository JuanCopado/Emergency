# HC-EXPORT-SERVER · Modelo de confianza

Estado: CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false. Este modelo se aplica **solo a la evaluación local con casos ficticios**. No describe un uso clínico.

## Alcance y adversarios

- Despliegue evaluado: backend local en loopback, lanzado con una credencial de sesión de 256 bits, y una interfaz en el mismo equipo; un solo evaluador.
- **Adversarios contemplados** (deben quedar bloqueados):
  - una página web u otro proceso local sin la credencial;
  - un estado obsoleto de la interfaz;
  - una llamada directa a la API que omite el flujo de revisión;
  - la reutilización de una atestación en otra sesión;
  - una adenda que reafirma un valor que la historia marca como no vigente.
- **Fuera de alcance:** quien posee la credencial de sesión (el propio evaluador) y falsea a propósito la historia que declara. Equivale a redactar un informe manual, que es legítimamente exportable.

## Cuatro capas, diferenciadas

| Capa | Qué acredita | Mecanismo | No acredita | Estado |
|---|---|---|---|---|
| 1. Autenticación de sesión | La petición viene de la sesión local lanzada con la credencial | Credencial hexadecimal de 256 bits en cabecera; par loopback; lista cerrada de Host y Origin | Quién es la persona | Implementada |
| 2. Integridad de la atestación | Lo atestado no ha cambiado y la atestación se emitió en este proceso | HMAC-SHA256 con clave aleatoria por proceso. Cubre el texto revisado normalizado, la versión/hash declarados y la adenda exacta | Que los campos declarados sean verdaderos | Implementada |
| 3. Revisión clínica | Se recorrió el paso de revisión, más las comprobaciones verificables desde el texto | La interfaz pide la atestación solo sin conciliación abierta ni adenda pendiente o en conflicto. El servidor exige que el informe empiece por el texto revisado, que una historia generada traiga su estado de revisión y que la adenda no repita valores marcados como no vigentes | Identidad del revisor, firma profesional, registro de auditoría persistente | Parcial; aceptada para evaluación ficticia |
| 4. Autenticidad del estado conciliado | — | Ninguno en el servidor: la historia, su conciliación y `reviewHash` se construyen en el navegador | Que la historia atestada sea la que el médico concilió (W2) | **No acreditada: bloqueo preclínico** |

## Evidencia (backend real, fae82e32, datos ficticios)

- Atestar o exportar sin credencial, o con la credencial de otra sesión → 401.
- Origen o Host ajenos → 403.
- Una atestación emitida en el proceso A no vale para exportar en el proceso B → 422.
- Atestar y exportar en la misma sesión → 200.
- W2: en la misma sesión con credencial, atestar y exportar una historia alterada con el mismo hash declarado → 200/200 (límite reproducido).
- Controles legítimos (informe manual sin historia, adenda neutra atestada) → 200.

Guion: `http_c5.py` del depósito `CLAUDE_superloop-c5-*` en la carpeta común.

## Corrección mínima: evaluación

No existe una corrección mínima que acredite la capa 4. Las opciones estudiadas:

- Fijar un único texto por versión/hash en el servidor. Daría STOP falsos: el mismo hash admite varios textos legítimos (idioma, fuentes). Además, quien envía primero fija el texto, así que tampoco prueba la verdad.
- Firmar en el cliente. La clave estaría bajo control del mismo cliente; no añade autenticidad.
- Ligar la atestación a la sesión. Ya está ligada, porque la clave es aleatoria por proceso.

Presentar cualquiera de ellas como verificación sería simular una validación inexistente.

## Bloqueo preclínico PRE-HC-AUTH-01

Antes de cualquier uso clínico, acreditar la capa 4 exige una arquitectura nueva, fuera del candidato actual:

1. el servidor construye la historia y su conciliación desde los documentos fuente, o recibe un estado firmado por un motor de servidor (contrato HC→PLAN; hoy es un borrador inactivo y no se activa);
2. autenticación profesional;
3. un registro de auditoría persistente de revisión y conciliación;
4. una gestión de claves con rotación.

Mientras falte, la exportación de la historia revisada solo es apta para la evaluación con casos ficticios.
