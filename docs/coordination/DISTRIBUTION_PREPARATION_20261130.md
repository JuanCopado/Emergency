# Preparación de Distribución e Instalación Local (20261130)

Estado clínico: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE**
Rama de trabajo: `opencode/continuidad-pr152`

## 1. Revisión de Instrucciones y Requisitos en Windows
- **Requisitos:** Intérprete Python compatible (biblioteca estándar únicamente; sin dependencias externas requeridas para el lanzador), PowerShell para ejecución individual, y un runtime Node/Python exclusivo para el proceso de compilación previa del `dist` estático.
- **Dependencias:** Paquete determinista basado en archivos estáticos (`dist`) empaquetados en formato ZIP con manifiesto JSON independiente y huella SHA-256.

## 2. Detección de Rutas Absolutas y Referencias Personales
- **Auditoría:** Se escaneó el módulo `tools/local-installation/` y la documentación asociada en busca de referencias a perfiles de usuario locales o rutas personales absolutas (ej. `C:\Users\...`).
- **Resultado:** Ninguna ruta personal hardcodeada. Todas las rutas de ejemplo en la documentación (`tools/local-installation/README.md`) emplean rutas genéricas de laboratorio (`C:\laboratorio\...`) o variables de entorno estándar (`$env:LOCALAPPDATA\Emergency\Individual`).

## 3. Mensajes de Error y Manejo de Fallos
- El lanzador (`local_installation.py`) y el módulo de verificación implementan excepciones tipificadas (`ReleaseError`) para fallos de integridad de manifiesto, colisiones de rutas, enlaces simbólicos/reparse points prohibidos, desajuste de SHA-256, puertos en uso y corrupción de ledgers, fallando de manera cerrada (`BLOCKED_SAFE`).

## 4. Coherencia Documental
- La documentación en `tools/local-installation/README.md` corresponde fielmente a las funcionalidades actuales implementadas en `local_installation.py` y los scripts de soporte, incluyendo la protección por escritor único, el control de puertos efímeros con `used-ports.json`, la activación atómica y el soporte de rollback.

## 5. Incidencias Corregidas y Pendientes
- **Corregidas:** Validación de integridad de imágenes y verificación de consistencia en el flujo de empaquetado estático.
- **Pendientes / Límites:** No se empaqueta ni atestigua de forma independiente el entorno de compilación externo; el manifiesto requiere una fuente confiable independiente (`--expected-manifest-sha256`).
