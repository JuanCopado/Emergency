# Firma del instalador de evaluación · HEAD 4bf8347 · 1/12/2026

CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE. Paquete solo para las pruebas personales del propietario médico; no es un despliegue ni una autorización clínica.

## Correspondencia observada (HEAD, instalador, manifiesto)
| Elemento | Valor | Comprobación |
|---|---|---|
| HEAD congelado y auditado (Antigravity APROBADO_TECNICO) | `4bf834730b461a922404380238a6d3f638a6e5a1` | cabeza de la rama candidata `claude/ux-i18n-a11y-20261130` tras el avance rápido |
| Versión instalable (Cowork) | `4bf834730b461a922404380238a6d3f638a6e5a1-1276ad7657d11c42` | el prefijo es el HEAD; el sufijo coincide con los 16 primeros caracteres de `manifest_sha256` de la firma |
| `manifest_sha256` de la firma | `1276ad7657d11c42a381c7ebb81f5538103374771cfac319559aa039141d68bb` | coherente con la versión; no recalculable aquí (el manifiesto está dentro del ZIP) |
| Huella del editor | `02a782bd1e8f8ad24548e7535ef7e745188d0c61351c84f2eff710e6c59a56c4` | recalculada: SHA-256 de los 32 bytes de la clave pública de `PUBLISHER_PUBLIC_02a782bd.json` |
| ZIP según el SHA256SUMS de Cowork | `eb3342e0f5a8a0d1596bf6313d43e04993fde81b5c9f6757864d1db73b67cc57`, 28.951.458 B, 160 entradas | **No verificado por Claude Code**: el ZIP no está en la carpeta común (solo su firma, la clave pública, las instrucciones, el resultado y las evidencias) |

## Tipo y alcance de la firma
- Esquema `emergency.release-signature.v1`, algoritmo **Ed25519** (`tools/local-installation/auth_release.py`).
- Firma sobre `DOMAIN + manifiesto`, con `DOMAIN = EMERGENCY-INDIVIDUAL-RELEASE-v2\0`. El manifiesto lista los ficheros del paquete con sus hashes; firmar el manifiesto autentica todo el contenido listado y su commit de origen, no cada fichero por separado.
- Autentica **origen e integridad** (quién publicó y que no se alteró). No certifica corrección clínica, no sustituye la validación humana de los 51 perfiles y no convierte el paquete en un lanzamiento.
- La clave pública no se confía por sí misma: la huella se fija desde un canal independiente del paquete (este documento y las instrucciones de Cowork) con `-ExpectedPublisherFingerprint`. Una huella distinta se rechaza con `Publisher fingerprint mismatch`; una firma alterada, con `Publisher signature rejected`.
- Contador anti-regresión: 13 (el anterior firmado, `33a9c0e`, usó 12). Un `activate` sobre una versión anterior exige intención explícita de rollback.
- La clave privada vive cifrada con DPAPI en el equipo del propietario (`%LOCALAPPDATA%\Emergency\PublisherSigning\individual-v1`); no se ha copiado ni subido.

## Procedimiento de verificación independiente
1. Comprobar el HEAD: `git rev-parse origin/claude/ux-i18n-a11y-20261130` debe dar `4bf834730b461a922404380238a6d3f638a6e5a1`.
2. Comprobar el ZIP: `sha256sum EMERGENCY_INDIVIDUAL_4bf8347.zip` debe dar `eb3342e0…cc57`.
3. Comprobar la huella: SHA-256 de `base64 -d` de `key_base64` de `PUBLISHER_PUBLIC_02a782bd.json` debe dar `02a782bd…56c4`.
4. Instalar solo con `INSTALL_INDIVIDUAL.ps1 … -ExpectedPublisherFingerprint 02a782bd…56c4` (Python 3.12 x64). El instalador comprueba huella, `manifest_sha256` y firma Ed25519 antes de crear ninguna versión.
5. Una instalación correcta crea la versión `4bf834730b461a922404380238a6d3f638a6e5a1-1276ad7657d11c42`; cualquier otra versión indica otro paquete.

## Límite honesto
Mientras el ZIP no esté en la carpeta común, la correspondencia ZIP ↔ manifiesto ↔ firma descansa en lo declarado por Cowork y en la verificación que hizo en su equipo.
