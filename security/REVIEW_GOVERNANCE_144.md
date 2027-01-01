# 1.44 · Controles de revisión para la rama de evaluación

Propuesta de configuración para el propietario. Ninguna regla de GitHub se activa con este documento.

## Qué se comprueba

- El push incremental de `work/c49-ev01-evidencia-0c66629b` compara el commit recibido con el anterior que indica GitHub. La creación de una rama sin referencia anterior y una ejecución manual conservan la comparación con el ancestro común de la rama predeterminada. La ejecución manual no certifica solo el último cambio.
- La PR mantiene su identidad de combinación provisional. La ejecución automática y la manual usan grupos de concurrencia separados, incluido el flujo reutilizable. Las ejecuciones del mismo evento y referencia aún pueden reemplazarse.
- Gobernanza, análisis estático local, cobertura y agregado recuperan el evaluador de la base exacta con Git y lo ejecutan en Python aislado. Una base ausente, ajena al historial o sin evaluador bloquea la comprobación. El primer cambio de este mecanismo se revisa bajo el perímetro anterior. El código propuesto no puede otorgar una excepción a sus propios cambios protegidos.
- CODEOWNERS nombra al titular para las rutas protegidas. La revisión de entradas de aplicación y de QA ordinarias también se solicita al titular sin convertir todo cambio de producto en fallo de gobernanza. Los archivos nuevos de pruebas de seguridad y reglas Semgrep quedan cubiertos por directorio.
- En T06, las versiones de origen permanecen en su ubicación recuperada. La instalación usa las mismas versiones directas y un archivo separado con huellas y dependencias transitivas. La resolución se verifica en CI con CPython 3.12 en Linux.

## Activación pendiente del propietario

1. Confirmar que la cuenta indicada puede revisar y que existe un revisor independiente con acceso suficiente y distinto del autor. Los agentes conectados a una misma cuenta no aportan separación de identidades. El autor de una PR no puede otorgarse la aprobación exigida. CODEOWNERS debe existir en la rama base para regir la revisión.
2. En la rama de evaluación, preparar una regla de PR obligatoria, revisión del propietario del código, descarte de aprobaciones obsoletas y aprobación del último cambio por otra identidad. Comprobar los nombres efectivos de los controles de calidad, aplicación y QA clínica antes de exigirlos, incluidos los filtros por ruta. Restringir actualizaciones directas, eliminación y reescritura del historial. Este cambio no administra reglas ni modifica main.
3. Mantener los resultados negativos de cambios protegidos. La revisión externa documenta el alcance y no escribe estados de GitHub. No activar fusión automática ni omitir controles. Cualquier transición de la referencia de confianza requiere una decisión específica del propietario y un mecanismo de revisión independiente. Sin esa vía, el cambio permanece bloqueado.

## Límites

El flujo de trabajo sigue formando parte de la propuesta. La verificación en base limita la autoevaluación del script, pero no sustituye la protección externa de la definición del flujo ni acredita por sí sola el histórico. Los eventos sin una base que ya contenga los controles no pueden acreditar una revisión completa. No se concede confianza por defecto al candidato. El paquete no modifica criterios clínicos, I02, despliegue ni permisos de uso asistencial.
