# Emergency PR191 · Auditoría de simulación v13 · 4 de diciembre de 2026

Rama fix/idioma-pr191, separada de la versión oficial. No se ha sustituido el paquete firmado PR191 contador 16.

## Inicio en este equipo

La receta de inicio directo de Vite de v10 queda sustituida. Vite solo carga la interfaz y deja sin servicio las escalas y los fármacos. En PowerShell, en la copia de trabajo, usar el lanzador compuesto del proyecto. No iniciar un segundo ejemplar si el servicio ya está abierto.

    cd "$HOME/E191Idioma"
    $env:EMERGENCY_SCORE_REVIEW='1'
    $env:BG_OCR_MODEL="$HOME/Emergency_PR191_PC_ACTUAL/models/eng.traineddata"
    & "$HOME/E191fuentes/ped/Scripts/python.exe" -X utf8 -u scripts/run_local_review.py --ui-port 5191

En otra terminal desde la misma raíz

    & "$HOME/E191fuentes/ped/Scripts/python.exe" -m http.server 5192 --bind 127.0.0.1 --directory docs/translation-review/workbench

En otro PC resolver las rutas de Python y del modelo OCR y comprobar las dependencias con --check. No trasladar sesiones de API ni datos clínicos.

## Circuitos para reevaluación técnica con casos ficticios

- http://127.0.0.1:5191/scores?reviewLang=es · se verificó la respuesta del catálogo de 135 escalas y 45 fórmulas. No se comprobó individualmente la validez clínica de cada operación.
- http://127.0.0.1:5191/fast?reviewLang=es · escribir ketamina dosis. Solo en la revisión se ofrece cálculo de una dosis IV ya prescrita para adultos. También se admite fentanilo, morfina y midazolam. El volumen exige la concentración final introducida y comprobada. No se reutiliza la preparación de perfusión. La referencia de ketamina es exclusiva de la inducción de anestesia general. No valida la idoneidad, la prescripción ni la velocidad.
- http://127.0.0.1:5191/calculator?reviewLang=es · comparar dosis única y perfusión, probar heparina, fibrinolíticos e isoprenalina y distinguir fichas de tratamiento y pautas de reversión. Solo referencias para los nuevos productos. El buscador de revisión también está disponible en portugués.
- http://127.0.0.1:5191/acute-medications?reviewLang=es · elegir crisis hiperglucémicas, fase y datos. Al cambiar de pauta se retiran los valores previos del formulario. El peso de episodio puede volver a aparecer identificado si existe en la nota. Comprobar el salto al primer dato pendiente. Sin cambios en las reglas de potasio ni en los contratos clínicos.
- http://127.0.0.1:5192/#es/sodium-emergencies · auditoría comparativa. Las dos columnas permiten localizar omisiones y traducciones incorrectas. Anotar la incidencia en el párrafo y exportar JSON. No introducir datos de pacientes. Los PDF de comparación son bilingües deliberadamente y están separados de la impresión asistencial. Los textos automáticos pueden contener errores graves. No sustituir con ellos la fuente médica. La aplicación principal conserva los dos módulos con texto completo de revisión de v11 y v12.

## Evidencia y límites

Referencias de producto españolas y europea consultadas para preparar las fichas, especialmente secciones 4.1–4.4. No se extrapola su disponibilidad a Portugal. Pendiente de decisión médica del Dr. Juan Copado Ceballos. No se solicita aceptación global.

- [Ketolar, AEMPS](https://cima.aemps.es/cima/dochtml/ft/47034/FichaTecnica_47034.html)
- [Aleudrina, AEMPS](https://cima.aemps.es/cima/dochtml/ft/91119/FT_91119.html)
- [Heparina sódica Rovi, AEMPS](https://cima.aemps.es/cima/dochtml/ft/58693/FT_58693.html)
- [Actilyse, AEMPS](https://cima.aemps.es/cima/dochtml/ft/59494/FT_59494.html)
- [Metalyse, EMA](https://www.ema.europa.eu/es/documents/product-information/metalyse-epar-product-information_es.pdf)

TypeScript y 68 pruebas focalizadas superadas. Se verificaron los catálogos mediante la interfaz. El servicio T06 no está habilitado por el lanzador Windows. Se mantienen pendientes la revisión terminológica y clínica por indicación de las traducciones y la integración de los textos aceptados en guías, controles auxiliares, desplegables y exportaciones finales.

## Continuidad de la revisión de urgencias

En el entorno de desarrollo ES/PT, Farmacología aguda incluye 131 módulos y 46 pautas de cálculo o decisión. Estas cifras no equivalen a 131 tratamientos completos. Se integran las pautas por módulo de origen y se agrupan siete recorridos con accesos relacionados. Sepsis y trauma adultos incluyen prioridades en paralelo. Se conserva la verificación individual. Los 90 kg del ejemplo AES son fijos y no corresponden al episodio. La ficha española de diazepam utiliza otro esquema.

Las 196 fichas de procedimientos incorporan navegación por fases y acceso a medicación. La técnica ampliada de seis pasos corresponde únicamente a PROC-AIR-011 en español. Falta revisar individualmente las demás técnicas, enlazar productos y pautas por indicación y traducirlas. No dar por válida una pauta por disponer de un enlace.

Fuentes de contraste para la revisión profesional
- [SSC 2026](https://www.sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026)
- [NICE NG39](https://www.nice.org.uk/guidance/ng39/chapter/recommendations)
- [DAS, intubación despierta](https://pmc.ncbi.nlm.nih.gov/articles/PMC7078877/)
- [AES 2024](https://aesnet.org/docs/default-source/pdfs-clinical/42981132_aes_summary_of_antiseizure_medications_available_in_the_united_states_4th_edition_april_2024.pdf#page=25)
- [AEMPS, Valium](https://cima.aemps.es/cima/dochtml/ft/39943/FT_39943.html)

## Pruebas y límites

Última ejecución focalizada con 277 pruebas superadas en 11 archivos. Edge ES/PT a 390 px para trauma, sepsis con noradrenalina y consulta de diazepam. En ES se verificaron el listado de 131 módulos, la reversión de heparina en trauma y los seis pasos y enlaces de PROC-AIR-011.

Banco de auditoría separado en http://127.0.0.1:5192/ con 131 módulos por 14 idiomas. 1834 PDF de revisión locales en C:/Users/HISTTON/E191fuentes/pdfbatch4, 7187 páginas y 25186 bloques. Sin errores técnicos detectados en los controles de impresión aplicados. Quedan 3780 alertas automáticas y hay errores semánticos graves en traducciones automáticas. No publicar estos borradores. Solo dos módulos tienen texto completo integrado en los 14 idiomas de la aplicación. Quedan 129 por revisar e integrar. Validación clínica humana pendiente.
