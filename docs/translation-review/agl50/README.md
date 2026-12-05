# Comparador AG-L50 (documental, sin conexión)

Concilia `PARES.json`, las fichas y las dos tablas CSV del paquete de partida con las dos tablas cumplimentadas de Antigravity. Conserva por separado:

- **Valoración de Antigravity:** estado, impacto, fragmentos, motivo, observación de título y dictamen.
- **Comprobaciones de la herramienta:** integridad de paquetes/manifiestos, cruces de claves, diferencias literales de cifras/signos, originales repetidos, fragmentos no literales y versiones posteriores.

No modifica catálogos, traducciones ni textos clínicos. `CLINICALLY_PENDING` · `NO_GO_CLINICAL_RELEASE` · `runtime_allowed=false`. No contiene datos de pacientes.

## Uso en PowerShell

Desde la raíz del repositorio, con los ZIP ya descargados:

```powershell
python docs/translation-review/agl50/reconcile.py `
  C:\Users\juanc\CC-L50-RECON-20261205\input\EMERGENCY_AG_L50_REVISION_IDIOMAS_20261205.zip `
  C:\Users\juanc\CC-L50-RECON-20261205\input\ANTIGRAVITY_AG-L50-20261205_ENTREGA_FINAL.zip `
  --output C:\Users\juanc\CC-L50-RECON-20261205\output `
  --open
```

También acepta directorios ya descomprimidos. Las rutas con espacios se pasan entre comillas. `--open` abre `index.html` con el navegador predeterminado, sin servidor. Se puede omitir y abrir ese fichero manualmente. `--strict` devuelve código 3 si hay errores de integridad; los avisos quedan en el informe.

Salidas:

| Archivo | Contenido |
|---|---|
| `index.html` | Comparador autónomo: datos incorporados, sin `fetch`, CDN ni servidor. Filtros, títulos, incidencias y paginación. |
| `reconciliation.json` | Metadatos, resumen, módulos y los 681 bloques con original, borrador, propuesta, advertencia, repetidos, controles y versiones. |
| `reconciliation.csv` | Una fila por bloque, incluidos los no devueltos en una entrega parcial. Conserva Unicode y campos multilínea. |
| `proposals.csv` | Solo las filas `CORREGIR`, con posición de aplicación y controles. |
| `titles.csv` | Los 50 títulos originales y sus observaciones/dictámenes en sección independiente. |
| `receipt.md` | Comando, cifras observadas, entradas y huellas. |
| `manifest.json` / `SHA256SUMS.txt` | Manifiesto de entrega y verificación de archivos. |

La salida no contiene marcas de tiempo. Con las mismas entradas y el mismo commit del generador, dos ejecuciones producen los mismos bytes.

## Qué comprueba

1. Tamaño/SHA-256 de los ZIP oficiales cuando conservan su nombre, y tamaño/SHA de cada entrada de los manifiestos. El manifiesto de retorno admite el sufijo `(N bytes)`.
2. Correspondencia de encargo/base, módulos, idiomas, tareas y números de bloque entre `PARES.json`, las plantillas y el retorno. Las claves duplicadas o ajenas se señalan y no se contabilizan dos veces. También se contrastan las cifras resumen declaradas en el dictamen con las tablas.
3. Conservación de señales, advertencias, totales y huellas de módulo. Una entrega parcial mantiene todos los bloques de partida y declara cobertura real, sin convertir ausencias en conformidad.
4. Fragmentos de Antigravity: distingue coincidencia literal, abreviatura con puntos suspensivos y fragmento no literal que requiere revisión. Los fragmentos no se usan para reescribir el original.
5. Notas entre fuentes: recupera de las fichas su texto inglés, traducción y URL, y comprueba la nota contra `PARES.json`.
6. Controles literales entre **original y propuesta**:
   - grupos de dígitos (`\d+`) y signos (`>=`, `<=`, `<`, `>`, `±`, `%`, normalizando `≥`, `≤` y `->` como el generador existente);
   - cláusulas de origen/destino alrededor de los cambios;
   - unión de propuestas afectadas y desglose solapado: cifras, signos y ambas.
7. Originales repetidos en `workbench/source.json` (131 módulos). La repetición es una referencia de contexto: `apply_to` mantiene una única posición asignada y no propaga cambios.
8. Con `--catalog`, original/borrador actuales. Estados:
   - `YA_PRESENTE_EN_CATALOGO`: el borrador actual coincide con la propuesta; no aplicar dos veces.
   - `SIGUE_PROPUESTA`: el catálogo conserva el borrador del encargo.
   - `CATALOGO_DIVERGENTE`: el borrador actual difiere del encargo y de la propuesta.
   - además se señalan original/título/número de bloques cambiados y se muestran ambas versiones.

El catálogo posterior puede ser una carpeta workbench con `source.json` y `<idioma>.json`, una carpeta con `PARES.json`, un `source.json` suelto o un `reconciliation.json` anterior.

## Filtros del visor

- módulo, idioma, impacto y estado de Antigravity;
- cifras, signos, ambas, repetidos, advertencias, fragmentos, revisión humana;
- cambios ya presentes, todavía propuestos o divergentes;
- bloques ausentes, correcciones sin texto y búsqueda Unicode en original/borrador/propuesta/título.

La sección de títulos es independiente de los filtros de contenido y conserva los 50 textos originales. Las tablas se muestran literalmente con sus barras y los saltos de línea se conservan con `white-space: pre-wrap`; el árabe se presenta RTL. No se interpreta Markdown como HTML, para evitar alterar el texto clínico.

## Pruebas

```powershell
python -m unittest discover -s docs/translation-review/tests -p "test_agl50*.py" -v
```

Las pruebas sintéticas cubren bloque inicial/final, CSV multilínea, fila duplicada, fila ajena, corrección sin texto, retorno parcial y discrepancia con catálogo posterior. Las pruebas reales, si los ZIP están en la carpeta `input` del encargo, verifican:

- 50 módulos, 681 bloques, 23 conformes y 658 propuestas: 373 conducta, 244 comprensión y 41 estilo;
- 81 propuestas con diferencia literal: 78 con diferencia de cifras, 6 de signos y 3 en ambas categorías (75 solo cifras, 3 solo signos; categorías solapadas);
- 117 originales repetidos, 4 advertencias con URL y 50 observaciones de título;
- recorridos completos `airway-rsi`/`ja` y `pediatric-airway-rsi`/`hi`;
- advertencia vinculada a bloque/fuente y originales repetidos entre dos módulos;
- doble ejecución con salidas idénticas byte a byte.

Si los ZIP reales no existen fuera del puesto de preparación, solo se omiten esas pruebas de integración; las sintéticas usan biblioteca estándar.

## Límites

- Una diferencia literal puede ser convención lingüística legítima o cambio material: la herramienta no decide cuál. Tampoco detecta todos los errores de traducción, negación, dosis o sentido.
- El índice de repetidos predeterminado es el `workbench/source.json` del commit de trabajo. Si se ejecuta fuera del repositorio sin `--duplicates-from`, se usa un índice parcial limitado al encargo y se declara en los metadatos.
- Sin `--catalog` no se afirma que el catálogo actual siga igual; se conserva y muestra la versión del encargo.
- Las comprobaciones no validan clínica, no sustituyen lectura bilingüe y no certifican todos los glifos ni la impresión.
- Publicación, PR, Drive y navegación real en navegador corresponden al agente de publicación de este encargo.