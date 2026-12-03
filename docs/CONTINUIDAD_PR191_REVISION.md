# Continuidad de Emergency en otro equipo

Esta rama de trabajo parte del paquete PR191, contador 16, con base Git d2f45fe11db5fdbc1c402aa5ef4bb253474c009b. No es una distribución firmada. Usar exclusivamente casos ficticios. Estado CLINICALLY_PENDING.

## Recuperar en una carpeta nueva

```powershell
git clone --branch fix/idioma-pr191 --single-branch https://github.com/JuanCopado/Emergency.git Emergency-revision
cd Emergency-revision
git status -sb
git rev-parse HEAD
```

Si ya existe una copia de la rama en otro equipo, guardar primero los cambios locales. Sin cambios pendientes, actualizar desde esa rama con git pull --ff-only. No cambiar main ni las líneas protegidas.

## Arranque con las 180 fichas

Preparar dependencias, entorno Python y modelo OCR según [la guía de revisión local](LOCAL_REVIEW.md). En Windows, desde la raíz del repositorio y con el modelo verificado en models/eng.traineddata, ejecutar en una consola PowerShell dedicada.

```powershell
$env:EMERGENCY_SCORE_REVIEW = '1'
.\.venv-local-review\Scripts\python.exe scripts/run_local_review.py --ui-port 5191 --ocr-model models/eng.traineddata
```

Abrir [Escalas](http://127.0.0.1:5191/scores?reviewLang=es), [Pediatría](http://127.0.0.1:5191/clinical?population=children&reviewLang=es) o [Consulta rápida](http://127.0.0.1:5191/fast?reviewLang=es). El perfil de revisión usa puertos locales 8775–8777. El perfil anterior muestra 13 formularios. Cerrar la consola de revisión al terminar.

## Alcance y pendientes

- [Guías, pediatría y bloqueos](EMERGENCY_PR191_QA_20261203_v6.md) y [escalas y fórmulas](EMERGENCY_PR191_QA_20261203_v7.md).
- La interfaz de revisión contiene cambios de farmacología, referencias ES/PT, perfusiones, insulina, ventilación, recorridos clínicos, consulta rápida, notas, pediatría y escalas. Los informes previos describen las limitaciones de cada entrega.
- Pendientes de revisión humana las traducciones, la evidencia por indicación y los casos límite. Las guías de consulta rápida aún no ofrecen planes completos para todas las patologías. Algunas escalas necesitan el instrumento oficial.
- Git incluye los catálogos derivados y los casos sintéticos. Las dependencias instaladas, fuentes externas descargadas, modelos OCR, sesiones, ajustes personales y aplicaciones firmadas se mantienen fuera de esta rama.

## Pruebas reproducibles

```powershell
.\.venv-local-review\Scripts\python.exe -B -m unittest clinical.tests.test_score_review clinical.tests.test_scores_api_v144 clinical.tests.test_calculator_review_20261120
npm run typecheck --prefix app
```

Ejecutar las pruebas en una consola sin el perfil de servidor activado. El ensayo de interfaz documentado en el informe v7 comprueba la aparición del resultado o instrumento oficial. La revisión médica sigue pendiente.
