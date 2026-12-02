# Emergency · Órdenes de continuidad funcional y visual · 02/12/2026

Directiva del propietario: continuar implementando y ejecutar el plan sin repetir solicitudes de permiso para el trabajo ya autorizado. Referencia de esta entrega: PR183, rama `chatgpt/notes-import-ux-20261202`. El recibo adjunto al paquete identifica el commit exacto. Respetar los avances posteriores de Claude y mantener las protecciones clínicas existentes.

## Claude Code · recepción e integración del incremento

1. Leer el recibo y `F09_RESULTADO.md`. Comparar el SHA recibido con PR183 y con el HEAD vigente de PR182. Conservar cualquier avance posterior; no reponer un HEAD histórico.
2. Revisar el incremento sobre `f634d98`: Pruebas/Evolución con procedencia propia, snapshots completos de deshacer, transferencia terapéutica explícita y comparación antes/después.
3. Resolver hallazgos concretos de la CI y de la revisión independiente. Incorporar el incremento en el candidato de evaluación por el flujo de revisión vigente, sin modificar main ni promover estados clínicos.
4. Producir una evaluación instalable del candidato integrado con SHA/manifiesto identificables, usando el mecanismo existente. La evaluación anterior no acredita este código. Conservar el instalador histórico y las evidencias anteriores.
5. Depositar recepción, commit resultante y comprobaciones en la carpeta común. No crear otra matriz general de tareas.

## Work · experiencia real y acabado visual

1. Recibir la evaluación del commit indicado y probarla en el entorno JUAN-C autorizado. Usar exclusivamente el banco sintético; registrar versión, plataforma y backend disponible.
2. Ejecutar un recorrido completo: pegar/importar informe → revisar apartados y procedencia → corregir Pruebas/Evolución → comparar y aplicar → trasladar Plan a una sección elegida → revisar pauta → exportar y leer PDF/DOCX/JSON. Probar también deshacer después de una corrección y un borrado.
3. Recuperar las pantallas y recursos de diseño ya aprobados, incluidas las decisiones DEC-01 A, DEC-02 B y DEC-03 B según su definición documentada. Implementar primero el recorrido de nota clínica; conservar tokens y componentes existentes donde ya cumplan el diseño. No inventar el significado de esas decisiones ni rehacer pantallas aceptadas.
4. Entregar capturas del mismo recorrido antes/después en escritorio y ancho de 360 px, con claro/oscuro, español, un idioma de cadenas largas y árabe RTL. Comprobar teclado, foco, legibilidad, acciones táctiles y ausencia de desbordes. Describir los resultados medidos sin atribuir mejoras de tiempo no medidas.
5. Publicar las correcciones visuales en rama aislada sobre el candidato verificado. Entregar diff, capturas y hallazgos restantes; un conjunto de maquetas sin implementación no cierra esta tarea.

## Antigravity · auditoría focal independiente

Revisar el commit exacto del recibo y, si se integra después, el resultado de esa integración. Concentrar la auditoría en conservación de informes/eventos ajenos, undo de metadatos y correcciones posteriores, vínculo del traslado con su pauta, invalidación/revalidación y contenido de los archivos exportados. Comprobar que un cambio de destino exige resolver el traslado anterior. Reutilizar evidencias ya válidas y reproducir los riesgos nuevos, sin reabrir auditorías cerradas sin causa.

El dictamen debe distinguir código, interfaz real, dispositivo físico y aceptación clínica. No sustituir la inspección visual por pruebas de componentes ni atribuir las pruebas de backend a una navegación real.

## Entrega común

Depositar resultados en https://drive.google.com/drive/folders/16bzYgGHQ3n7qSXUZlScXwdsOIvdIyMWb con nombre de agente, tarea, fecha y versión, commit exacto y SHA-256. Verificar la transferencia y conservar versiones anteriores. Registrar recepción solo cuando se produzca.

Estado que se mantiene: **CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false**. La autorización de ejecución permite continuar el desarrollo y las pruebas; no convierte un resultado técnico en aprobación clínica.
