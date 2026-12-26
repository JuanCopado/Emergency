# Instrucciones de continuidad

## Regla transversal obligatoria: algoritmos y planes en TODAS las urgencias y emergencias

Aplicar íntegramente el **«CONTRATO CLÍNICO GLOBAL, VINCULANTE Y TRANSVERSAL · 09/12/2026»** de `../AGENTS.md`, además de los issues [#207](https://github.com/JuanCopado/Emergency/issues/207) y [#209](https://github.com/JuanCopado/Emergency/issues/209). Los 18 planes iniciales son solo el primer lote, **NO** la cobertura final. Cada cuadro/procedimiento clínico pertinente, actual o futuro, requiere algoritmo visible y detallado, opciones farmacológicas y no farmacológicas verificadas, alternativas/contraindicaciones, vigilancia, escalada, fuente y trazabilidad; separar consulta de referencia de validación de una acción individual. Nunca sustituir un algoritmo por selectores, campos obligatorios o documentos fuente íntegros. Inventariar faltantes; no inventar tratamientos ni declarar cobertura completada sin pruebas específicas.


La validación clínica del proyecto corresponde al Dr. Juan Copado Ceballos. Preparar la evidencia y presentar una pregunta SÍ/NO por decisión según `../AGENTS.md`. Farmacia es consultiva.

Aplicar primero `../AGENTS.md` y `../docs/INTERNATIONAL_SCOPE.md` (directriz del propietario, 16/11/2026). Emergency tiene alcance internacional y ampliable. Portugal/Azores/Horta son perfiles de aplicación; no valores por defecto del núcleo. Leer `references/international-context.md` cuando país, producto, centro o recursos afecten a la tarea.

Aplicar `references/international-guideline-policy.md`: núcleo clínico global coherente y mismo módulo/algoritmo canónico, sin hospital obligatorio. Elegir guías internacionales reconocidas por calidad, vigencia, consenso y población/indicación; contrastar fuentes primarias e incorporar solo excepciones materiales justificadas de clínica, seguridad, regulación/producto o recursos, con pauta íntegra, procedencia, revisión clínica y estado real. No inferir país de idioma/biografía ni universalizar NICE/AHA; el catálogo territorial no impone protocolos completos o prioridades geográficas.

1. Leer `CURRENT_STATE.md` y `MODULES.md`; consultar `PROJECT.md` si hace falta.
2. Abrir `SKILL.md`, índice, registro completo (`python scripts/changelog_fragments.py --render`) y registro de evidencia de la
   **competencia real**. Los archivos de este paquete documentan una instantánea.
3. Antes de trabajar un síndrome, cargar su módulo exacto y el preámbulo del bundle.
4. Leer `SOURCES.md`; para dosis, guías cambiantes y riesgos altos contrastar
   las fuentes primarias vigentes y los datos individuales del paciente.
5. No inventar evidencia, casos, disponibilidad farmacológica ni conformidad regulatoria o institucional. Verificar los organismos y productos aplicables a la jurisdicción seleccionada.
6. No duplicar módulos: consultar el índice y la cola de actualizaciones.
7. Al acabar, correr validadores pertinentes y actualizar índice, registro de
   evidencia y `CURRENT_STATE.md`, y crear un fragmento por PR `changelog.d/AAAAMMDD-<slug>.md` con una entrada cuya primera línea empieza por `dd/mm/aaaa · ` (la misma fecha que el nombre); `CHANGELOG.md` es histórico; documentar límites de validación.
8. Si el usuario pide un cambio de la competencia ejecutable, editar la carpeta
   real de la competencia y seguir sus reglas de sincronización; este ZIP por sí
   solo no instala ni modifica la competencia.
